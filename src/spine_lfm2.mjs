import { DurableObject } from "cloudflare:workers";
import wasmMod from "./lfm2.wasm";
import manifest from "./lfm2_manifest.json";
import { BpeTokenizer } from "./tokenizers.mjs";
import { decodeLobe, applyLowRankDelta } from "./lobe_format.mjs";
import { StreamCritic, benchmarkCriticKernel } from "./critic.mjs";

const H = 2048, FF = 8192, N_HEADS = 32, N_KV = 8, HDIM = 64, EPS = 1e-5, MAX_CTX = 1024;
const FREQ_BASE = 1000000.0;
const R2_PREFIX = "swarm/lfm2";
const LOBE_PREFIX = "soma/lobes";

async function streamR2IntoWasm(bucket, key, mem, base, expectedBytes) {
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const obj = await bucket.get(key);
      if (!obj) throw new Error(`R2 missing ${key}`);
      const reader = obj.body.getReader();
      let off = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        new Uint8Array(mem.buffer, base + off, value.byteLength).set(value);
        off += value.byteLength;
      }
      if (off !== expectedBytes) throw new Error(`Short read ${key}: ${off} != ${expectedBytes}`);
      return off;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}

// Single-pass logit scan after sparse .lobe bias injection:
// returns exact top1, top2, argmaxLocal, sumExp, sumExpD.
function scanHeadLogitsWithMargin(lview, biasIds, biasVals) {
  const nB = biasIds ? biasIds.length : 0;
  for (let i = 0; i < nB; i++) {
    const idx = biasIds[i];
    if (idx < lview.length) lview[idx] += biasVals[i];
  }

  let maxVal = -Infinity;
  let secondMaxVal = -Infinity;
  let argmaxLocal = 0;
  for (let i = 0; i < lview.length; i++) {
    const v = lview[i];
    if (v > maxVal) {
      secondMaxVal = maxVal;
      maxVal = v;
      argmaxLocal = i;
    } else if (v > secondMaxVal) {
      secondMaxVal = v;
    }
  }

  let sumExp = 0;
  let sumExpD = 0;
  for (let i = 0; i < lview.length; i++) {
    const d = lview[i] - maxVal;
    if (d > -20) {
      const e = Math.exp(d);
      sumExp += e;
      sumExpD += e * d;
    }
  }
  return { maxVal, secondMaxVal, argmaxLocal, sumExp, sumExpD };
}

class LfmTrunkBase extends DurableObject {
  constructor(ctx, env, shardName) {
    super(ctx, env);
    this.env = env;
    this.shardName = shardName;
    this.ready = null;
  }

  async ensureLoaded() {
    if (this.ready) return this.ready;
    this.ready = (async () => {
      const t0 = performance.now();
      const meta = manifest.trunks[this.shardName];
      const inst = await WebAssembly.instantiate(wasmMod, {});
      this.e = (inst.instance || inst).exports;
      this.mem = this.e.memory;
      this.top = (this.e.__heap_base.value + 63) & ~63;

      const stateReserve = meta.kind === "attn" ? (MAX_CTX * N_KV * HDIM * 4 * 2) : (2 * H * 4);
      const reserve = meta.total_bytes + stateReserve + 512 * 1024;
      const need = this.top + reserve - this.mem.buffer.byteLength;
      if (need > 0) this.mem.grow(Math.ceil(need / 65536));

      this.base = this.alloc(meta.total_bytes);
      const off = await streamR2IntoWasm(this.env.SHARDS, `${R2_PREFIX}/${this.shardName}.bin`, this.mem, this.base, meta.total_bytes);

      this.meta = meta;
      if (meta.kind === "attn") {
        this.kvK = this.alloc(MAX_CTX * N_KV * HDIM * 4);
        this.kvV = this.alloc(MAX_CTX * N_KV * HDIM * 4);
        this.q = this.alloc(N_HEADS * HDIM * 4);
        this.k = this.alloc(N_KV * HDIM * 4);
        this.v = this.alloc(N_KV * HDIM * 4);
        this.attnOut = this.alloc(N_HEADS * HDIM * 4);
        this.scores = this.alloc(MAX_CTX * 4);
      } else {
        this.convState = this.alloc(2 * H * 4);
        this.bcx = this.alloc(3 * H * 4);
        this.convGated = this.alloc(H * 4);
      }
      this.x = this.alloc(H * 4);
      this.xn = this.alloc(H * 4);
      this.opOut = this.alloc(H * 4);
      this.gate = this.alloc(FF * 4);
      this.up = this.alloc(FF * 4);
      this.ffnAct = this.alloc(FF * 4);
      this.ffnOut = this.alloc(H * 4);

      this.wasmMib = this.mem.buffer.byteLength / 1048576;
      this.loadMs = performance.now() - t0;
      this.r2Bytes = off;
      return { shard: this.shardName, kind: meta.kind, wasmMib: this.wasmMib, loadMs: this.loadMs, r2Bytes: off };
    })();
    return this.ready;
  }

  alloc(n) {
    const p = this.top;
    this.top = (this.top + n + 63) & ~63;
    const need = this.top - this.mem.buffer.byteLength;
    if (need > 0) this.mem.grow(Math.ceil(need / 65536));
    return p;
  }

  f32(p, n) { return new Float32Array(this.mem.buffer, p, n); }

  async wake() {
    const wasLoaded = this.ready !== null;
    const info = await this.ensureLoaded();
    return { ...info, wasCold: !wasLoaded };
  }

  async reset() {
    await this.ensureLoaded();
    if (this.meta.kind === "shortconv") this.f32(this.convState, 2 * H).fill(0);
    return { ok: true, wasmMib: this.wasmMib };
  }

  async forward(xBuf, pos) {
    await this.ensureLoaded();
    const t0 = performance.now();
    const e = this.e;
    this.f32(this.x, H).set(new Float32Array(xBuf));

    const tc0 = performance.now();
    const T = this.meta.tensors;
    const ptr = (nm) => this.base + T[nm].off;
    const typ = (nm) => T[nm].type;

    e.rmsnorm(this.x, ptr("attn_norm.weight"), this.xn, H, EPS);
    if (this.meta.kind === "shortconv") {
      e.matmul_dispatch(typ("shortconv.in_proj.weight"), ptr("shortconv.in_proj.weight"), this.xn, this.bcx, 3 * H, H);
      e.shortconv_step(this.bcx, ptr("shortconv.conv.weight"), this.convState, this.convGated, H);
      e.matmul_dispatch(typ("shortconv.out_proj.weight"), ptr("shortconv.out_proj.weight"), this.convGated, this.opOut, H, H);
    } else {
      e.matmul_dispatch(typ("attn_q.weight"), ptr("attn_q.weight"), this.xn, this.q, N_HEADS * HDIM, H);
      e.matmul_dispatch(typ("attn_k.weight"), ptr("attn_k.weight"), this.xn, this.k, N_KV * HDIM, H);
      e.matmul_dispatch(typ("attn_v.weight"), ptr("attn_v.weight"), this.xn, this.v, N_KV * HDIM, H);
      for (let h = 0; h < N_HEADS; h++) e.rmsnorm(this.q + h * HDIM * 4, ptr("attn_q_norm.weight"), this.q + h * HDIM * 4, HDIM, EPS);
      for (let h = 0; h < N_KV; h++) e.rmsnorm(this.k + h * HDIM * 4, ptr("attn_k_norm.weight"), this.k + h * HDIM * 4, HDIM, EPS);
      e.rope_neox(this.q, N_HEADS, HDIM, pos, FREQ_BASE);
      e.rope_neox(this.k, N_KV, HDIM, pos, FREQ_BASE);
      const kvOff = pos * N_KV * HDIM * 4;
      this.f32(this.kvK + kvOff, N_KV * HDIM).set(this.f32(this.k, N_KV * HDIM));
      this.f32(this.kvV + kvOff, N_KV * HDIM).set(this.f32(this.v, N_KV * HDIM));
      e.attn_gqa_step(this.q, this.kvK, this.kvV, this.attnOut, pos, N_HEADS, N_KV, HDIM, 1.0 / Math.sqrt(HDIM), this.scores);
      e.matmul_dispatch(typ("attn_output.weight"), ptr("attn_output.weight"), this.attnOut, this.opOut, H, N_HEADS * HDIM);
    }
    e.vec_add(this.x, this.opOut, H);
    e.rmsnorm(this.x, ptr("ffn_norm.weight"), this.xn, H, EPS);
    e.matmul_dispatch(typ("ffn_gate.weight"), ptr("ffn_gate.weight"), this.xn, this.gate, FF, H);
    e.matmul_dispatch(typ("ffn_up.weight"), ptr("ffn_up.weight"), this.xn, this.up, FF, H);
    e.swiglu(this.gate, this.up, this.ffnAct, FF);
    e.matmul_dispatch(typ("ffn_down.weight"), ptr("ffn_down.weight"), this.ffnAct, this.ffnOut, H, FF);
    e.vec_add(this.x, this.ffnOut, H);
    if (this.meta.has_output_norm) {
      e.rmsnorm(this.x, this.base + this.meta.output_norm.off, this.x, H, EPS);
    }
    const computeMs = performance.now() - tc0;
    const outArr = new Float32Array(H);
    outArr.set(this.f32(this.x, H));
    return { x: outArr.buffer, computeMs, totalMs: performance.now() - t0, wasmMib: this.wasmMib };
  }
}

class LfmHeadBase extends DurableObject {
  constructor(ctx, env, shardName) {
    super(ctx, env);
    this.env = env;
    this.shardName = shardName;
    this.ready = null;
    this.lobeBiasCache = new Map();
    this.activeLobeName = "base";
    this.activeBiasIds = null;
    this.activeBiasVals = null;
  }

  async ensureLoaded() {
    if (this.ready) return this.ready;
    this.ready = (async () => {
      const t0 = performance.now();
      const meta = manifest.heads[this.shardName];
      const inst = await WebAssembly.instantiate(wasmMod, {});
      this.e = (inst.instance || inst).exports;
      this.mem = this.e.memory;
      this.top = (this.e.__heap_base.value + 63) & ~63;

      const reserve = meta.total_bytes + meta.rows * 4 + 131072;
      const need = this.top + reserve - this.mem.buffer.byteLength;
      if (need > 0) this.mem.grow(Math.ceil(need / 65536));

      this.base = this.alloc(meta.total_bytes);
      const off = await streamR2IntoWasm(this.env.SHARDS, `${R2_PREFIX}/${this.shardName}.bin`, this.mem, this.base, meta.total_bytes);

      this.meta = meta;
      this.x = this.alloc(H * 4);
      this.logits = this.alloc(meta.rows * 4);
      this.summary = this.alloc(16);
      this.wasmMib = this.mem.buffer.byteLength / 1048576;
      this.loadMs = performance.now() - t0;
      this.r2Bytes = off;
      return { shard: this.shardName, wasmMib: this.wasmMib, loadMs: this.loadMs, r2Bytes: off };
    })();
    return this.ready;
  }

  alloc(n) {
    const p = this.top;
    this.top = (this.top + n + 63) & ~63;
    const need = this.top - this.mem.buffer.byteLength;
    if (need > 0) this.mem.grow(Math.ceil(need / 65536));
    return p;
  }

  f32(p, n) { return new Float32Array(this.mem.buffer, p, n); }

  async wake() {
    const wasLoaded = this.ready !== null;
    const info = await this.ensureLoaded();
    return { ...info, wasCold: !wasLoaded };
  }

  // Hot-swap sparse logit bias table inside the head DO without touching frozen weights.
  async setLobeBiases(lobeName, localIdsBuf, valuesBuf) {
    await this.ensureLoaded();
    if (!lobeName || lobeName === "base") {
      this.activeLobeName = "base";
      this.activeBiasIds = null;
      this.activeBiasVals = null;
      return { ok: true, lobe: "base", nBiases: 0, cached: true };
    }
    if (localIdsBuf && valuesBuf) {
      const ids = new Uint32Array(localIdsBuf);
      const vals = new Float32Array(valuesBuf);
      this.lobeBiasCache.set(lobeName, { ids, vals });
      this.activeLobeName = lobeName;
      this.activeBiasIds = ids;
      this.activeBiasVals = vals;
      return { ok: true, lobe: lobeName, nBiases: ids.length, cached: false };
    }
    const hit = this.lobeBiasCache.get(lobeName);
    if (hit) {
      this.activeLobeName = lobeName;
      this.activeBiasIds = hit.ids;
      this.activeBiasVals = hit.vals;
      return { ok: true, lobe: lobeName, nBiases: hit.ids.length, cached: true };
    }
    return { ok: false, error: `lobe ${lobeName} not cached in ${this.shardName}` };
  }

  async embed(tokenId) {
    await this.ensureLoaded();
    const local = tokenId - this.meta.row_start;
    this.e.dequant_row_q6_k(this.base, local, H, this.x);
    const out = new Float32Array(H);
    out.set(this.f32(this.x, H));
    return { x: out.buffer, wasmMib: this.wasmMib };
  }

  async project(xBuf) {
    await this.ensureLoaded();
    const t0 = performance.now();
    this.f32(this.x, H).set(new Float32Array(xBuf));
    const tc0 = performance.now();
    this.e.head_logits_summary_q6k(this.base, this.x, this.meta.rows, H, this.logits, this.summary);
    const computeMs = performance.now() - tc0;
    const lview = this.f32(this.logits, this.meta.rows);
    const scan = scanHeadLogitsWithMargin(lview, this.activeBiasIds, this.activeBiasVals);
    return {
      maxVal: scan.maxVal,
      secondMaxVal: scan.secondMaxVal,
      argmaxId: this.meta.row_start + scan.argmaxLocal,
      sumExp: scan.sumExp,
      sumExpD: scan.sumExpD,
      computeMs,
      totalMs: performance.now() - t0,
      wasmMib: this.wasmMib,
      activeLobe: this.activeLobeName,
    };
  }
}

export class LfmTrunk0DO extends LfmTrunkBase { constructor(c, e) { super(c, e, "trunk-0"); } }
export class LfmTrunk1DO extends LfmTrunkBase { constructor(c, e) { super(c, e, "trunk-1"); } }
export class LfmTrunk2DO extends LfmTrunkBase { constructor(c, e) { super(c, e, "trunk-2"); } }
export class LfmTrunk3DO extends LfmTrunkBase { constructor(c, e) { super(c, e, "trunk-3"); } }
export class LfmTrunk4DO extends LfmTrunkBase { constructor(c, e) { super(c, e, "trunk-4"); } }
export class LfmTrunk5DO extends LfmTrunkBase { constructor(c, e) { super(c, e, "trunk-5"); } }
export class LfmTrunk6DO extends LfmTrunkBase { constructor(c, e) { super(c, e, "trunk-6"); } }
export class LfmTrunk7DO extends LfmTrunkBase { constructor(c, e) { super(c, e, "trunk-7"); } }
export class LfmTrunk8DO extends LfmTrunkBase { constructor(c, e) { super(c, e, "trunk-8"); } }
export class LfmTrunk9DO extends LfmTrunkBase { constructor(c, e) { super(c, e, "trunk-9"); } }
export class LfmTrunk10DO extends LfmTrunkBase { constructor(c, e) { super(c, e, "trunk-10"); } }
export class LfmTrunk11DO extends LfmTrunkBase { constructor(c, e) { super(c, e, "trunk-11"); } }
export class LfmTrunk12DO extends LfmTrunkBase { constructor(c, e) { super(c, e, "trunk-12"); } }
export class LfmTrunk13DO extends LfmTrunkBase { constructor(c, e) { super(c, e, "trunk-13"); } }
export class LfmTrunk14DO extends LfmTrunkBase { constructor(c, e) { super(c, e, "trunk-14"); } }
export class LfmTrunk15DO extends LfmTrunkBase { constructor(c, e) { super(c, e, "trunk-15"); } }
export class LfmHead0DO extends LfmHeadBase { constructor(c, e) { super(c, e, "head-0"); } }
export class LfmHead1DO extends LfmHeadBase { constructor(c, e) { super(c, e, "head-1"); } }

function formatLfm2WithSystem(systemPrompt, userPrompt) {
  if (systemPrompt && systemPrompt.trim()) {
    return `<|im_start|>system\n${systemPrompt.trim()}<|im_end|>\n<|im_start|>user\n${userPrompt}<|im_end|>\n<|im_start|>assistant\n`;
  }
  return `<|im_start|>user\n${userPrompt}<|im_end|>\n<|im_start|>assistant\n`;
}

export class LfmCoordDO extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.env = env;
    this.tok = null;
    this.queue = Promise.resolve();
    this.lobeCache = new Map();
    this.activeLobeName = "base";
    this.activeLobe = null;
    this.deltaScratch = new Float32Array(16);
  }

  getStubs() {
    const trunks = [];
    for (let i = 0; i < 16; i++) {
      const ns = this.env[`LFM_TRUNK_${i}`];
      trunks.push(ns.get(ns.idFromName(`trunk-${i}`)));
    }
    const heads = [
      this.env.LFM_HEAD_0.get(this.env.LFM_HEAD_0.idFromName("head-0")),
      this.env.LFM_HEAD_1.get(this.env.LFM_HEAD_1.idFromName("head-1")),
    ];
    return { trunks, heads };
  }

  async ensureTok() {
    if (this.tok) return this.tok;
    const obj = await this.env.SHARDS.get(`${R2_PREFIX}/tokenizer.json`);
    if (!obj) throw new Error(`R2 missing ${R2_PREFIX}/tokenizer.json`);
    const data = await obj.json();
    this.tok = new BpeTokenizer(data);
    return this.tok;
  }

  async wakeAll() {
    const t0 = performance.now();
    const S = this.getStubs();
    const [res] = await Promise.all([
      Promise.all([...S.trunks.map(t => t.wake()), ...S.heads.map(h => h.wake())]),
      this.ensureTok(),
    ]);
    return {
      spine: "lfm2-1.2b-frozen",
      dosTotal: 19,
      wasCold: res.some(r => r.wasCold),
      wakeMs: Math.round(performance.now() - t0),
      maxWasmMib: +Math.max(...res.map(r => r.wasmMib)).toFixed(2),
      activeLobe: this.activeLobeName,
      cachedLobes: [...this.lobeCache.keys()],
    };
  }

  async benchCritic(iterations = 10000) {
    const it = Math.max(1000, Math.min(Number(iterations) || 10000, 100000));
    return benchmarkCriticKernel(it, H);
  }

  // Hot-swap a .lobe cartridge onto the frozen 19-DO spine without waking any other DO pool.
  async swapLobe(lobeName = "base", opts = {}) {
    const t0 = performance.now();
    const target = lobeName || "base";
    const forceReload = Boolean(opts.forceReload);
    const S = this.getStubs();

    if (target === "base") {
      if (this.activeLobeName === "base" && !forceReload) {
        return {
          lobe: "base",
          source: "already_active",
          swapMs: +(performance.now() - t0).toFixed(2),
          bytes: 0,
          dosTouched: 0,
        };
      }
      await Promise.all(S.heads.map(h => h.setLobeBiases("base", null, null)));
      this.activeLobeName = "base";
      this.activeLobe = null;
      return {
        lobe: "base",
        source: "reset_to_base",
        swapMs: +(performance.now() - t0).toFixed(2),
        bytes: 0,
        dosTouched: 2,
      };
    }

    if (!forceReload && this.activeLobeName === target && this.activeLobe) {
      return {
        lobe: target,
        source: "already_active",
        swapMs: +(performance.now() - t0).toFixed(2),
        bytes: this.activeLobe.bytes,
        crc32: this.activeLobe.crc32,
        rank: this.activeLobe.rank,
        nBiases: this.activeLobe.nBiases,
        dosTouched: 0,
      };
    }

    let lobe = !forceReload ? this.lobeCache.get(target) : null;
    let source = "do_cache_hit";
    let r2Ms = 0;

    if (!lobe) {
      source = "r2_cold";
      const tr0 = performance.now();
      const obj = await this.env.SHARDS.get(`${LOBE_PREFIX}/${target}.lobe`);
      if (!obj) throw new Error(`R2 missing ${LOBE_PREFIX}/${target}.lobe`);
      const buf = await obj.arrayBuffer();
      r2Ms = +(performance.now() - tr0).toFixed(2);
      lobe = decodeLobe(buf);
      this.lobeCache.set(target, lobe);
      await Promise.all([
        S.heads[0].setLobeBiases(target, lobe.headBiases[0].localIds.buffer.slice(0), lobe.headBiases[0].values.buffer.slice(0)),
        S.heads[1].setLobeBiases(target, lobe.headBiases[1].localIds.buffer.slice(0), lobe.headBiases[1].values.buffer.slice(0)),
      ]);
    } else {
      // Warm swap: heads already have the cached bias slot (fallback pushes if head evicted)
      const headRes = await Promise.all(S.heads.map(h => h.setLobeBiases(target, null, null)));
      if (headRes.some(r => !r.ok)) {
        await Promise.all([
          S.heads[0].setLobeBiases(target, lobe.headBiases[0].localIds.buffer.slice(0), lobe.headBiases[0].values.buffer.slice(0)),
          S.heads[1].setLobeBiases(target, lobe.headBiases[1].localIds.buffer.slice(0), lobe.headBiases[1].values.buffer.slice(0)),
        ]);
      }
    }

    this.activeLobeName = target;
    this.activeLobe = lobe;
    return {
      lobe: target,
      domain: lobe.domain,
      source,
      swapMs: +(performance.now() - t0).toFixed(2),
      r2Ms,
      bytes: lobe.bytes,
      crc32: lobe.crc32,
      rank: lobe.rank,
      nBiases: lobe.nBiases,
      dosTouched: 2,
    };
  }

  async stepToken(S, tokenId, pos, needLogits) {
    const embIdx = tokenId < 32768 ? 0 : 1;
    const embRes = await S.heads[embIdx].embed(tokenId);
    let xBuf = embRes.x;
    let maxWasm = embRes.wasmMib;
    for (const t of S.trunks) {
      const r = await t.forward(xBuf, pos);
      xBuf = r.x;
      if (r.wasmMib > maxWasm) maxWasm = r.wasmMib;
    }
    if (!needLogits) return { maxWasmMib: maxWasm };

    // Apply .lobe low-rank hidden-state adapter before LM head projection.
    let xView = new Float32Array(xBuf);
    let adapterMs = 0;
    if (this.activeLobe && this.activeLobe.rank > 0) {
      const ta0 = performance.now();
      applyLowRankDelta(xView, this.activeLobe, this.deltaScratch);
      adapterMs = performance.now() - ta0;
      xBuf = xView.buffer;
    }

    const hres = await Promise.all(S.heads.map(h => h.project(xBuf)));
    let best = hres[0];
    let globalSecond = -Infinity;
    for (const h of hres) {
      if (h.maxVal > best.maxVal) {
        globalSecond = Math.max(globalSecond, best.maxVal, h.secondMaxVal);
        best = h;
      } else {
        globalSecond = Math.max(globalSecond, h.maxVal);
      }
    }
    if (hres[0] === best) {
      globalSecond = Math.max(best.secondMaxVal, hres[1].maxVal);
    }

    const M = best.maxVal;
    const margin = M - globalSecond;
    let Z = 0, sumD = 0;
    for (const h of hres) {
      const w = Math.exp(h.maxVal - M);
      Z += w * h.sumExp;
      sumD += w * (h.sumExpD + (h.maxVal - M) * h.sumExp);
      if (h.wasmMib > maxWasm) maxWasm = h.wasmMib;
    }
    const logZ = Math.log(Z);
    const top1Logprob = -logZ;
    const top1Prob = Math.exp(top1Logprob);
    const surprise = logZ;
    const entropy = Math.max(0, logZ - sumD / Z);
    return {
      top1Id: best.argmaxId,
      top1Logprob,
      top1Prob,
      surprise,
      entropy,
      margin,
      xView,
      adapterMs,
      maxWasmMib: maxWasm,
    };
  }

  async generate(prompt, opts = {}) {
    const run = async () => {
      const t0 = performance.now();
      const maxTokens = Math.max(4, Math.min(Number(opts.maxTokens ?? 36), 128));
      const requestedLobe = opts.lobe ?? "base";
      const forceReloadLobe = Boolean(opts.forceReloadLobe);
      const criticEnabled = opts.critic !== false;
      const criticOverrides = opts.criticConfig || {};

      const [tok, S] = [await this.ensureTok(), this.getStubs()];
      const warmRes = await Promise.all([...S.trunks.map(t => t.wake()), ...S.heads.map(h => h.wake())]);
      const wasCold = warmRes.some(r => r.wasCold);

      // Hot-swap requested .lobe cartridge onto the frozen spine
      const swapInfo = await this.swapLobe(requestedLobe, { forceReload: forceReloadLobe });
      await Promise.all(S.trunks.map(t => t.reset()));

      const sysPrompt = this.activeLobe ? this.activeLobe.systemPrompt : "";
      const formatted = formatLfm2WithSystem(sysPrompt, prompt);
      const ids = tok.encode(formatted, true).slice(0, MAX_CTX - maxTokens - 2);
      const stopIds = new Set([7, 2, ...(this.activeLobe?.stopIds || [])]);

      const criticCfg = {
        ...(this.activeLobe?.criticConfig || {}),
        ...criticOverrides,
        enabled: criticEnabled,
      };
      const critic = new StreamCritic(criticCfg, this.activeLobe?.jepaCentroid || null, this.activeLobe?.jepaDim || 64);

      let last = null;
      let maxWasm = 0;
      for (let i = 0; i < ids.length; i++) {
        last = await this.stepToken(S, ids[i], i, i === ids.length - 1);
        if (last.maxWasmMib > maxWasm) maxWasm = last.maxWasmMib;
      }
      const ttftMs = Math.round(performance.now() - t0);

      const genIds = [];
      const logprobs = [];
      const entropies = [];
      const margins = [];
      const stepTimes = [];
      const criticTimes = [];

      let nextId = last.top1Id;
      let nextLp = last.top1Logprob;
      let nextProb = last.top1Prob;
      let nextEnt = last.entropy;
      let nextSurp = last.surprise;
      let nextMargin = last.margin;
      let nextX = last.xView;

      let abortedEarly = false;
      let abortStep = null;
      let abortReason = null;

      for (let step = 0; step < maxTokens; step++) {
        if (stopIds.has(nextId)) break;

        // Run <1 ms mid-stream critic BEFORE accepting/continuing decode
        const evalRes = critic.evaluate({
          step,
          tokenId: nextId,
          entropy: nextEnt,
          surprise: nextSurp,
          margin: nextMargin,
          top1Prob: nextProb,
          xArr: nextX,
          recordTrace: true,
        });
        criticTimes.push(evalRes.metrics.criticMs);

        genIds.push(nextId);
        logprobs.push(nextLp);
        entropies.push(nextEnt);
        margins.push(nextMargin);

        if (evalRes.abort) {
          abortedEarly = true;
          abortStep = step;
          abortReason = evalRes.reason;
          break;
        }
        if (genIds.length >= maxTokens) break;

        const ts0 = performance.now();
        const r = await this.stepToken(S, nextId, ids.length + step, true);
        stepTimes.push(performance.now() - ts0);
        if (r.maxWasmMib > maxWasm) maxWasm = r.maxWasmMib;
        nextId = r.top1Id;
        nextLp = r.top1Logprob;
        nextProb = r.top1Prob;
        nextEnt = r.entropy;
        nextSurp = r.surprise;
        nextMargin = r.margin;
        nextX = r.xView;
      }

      const latencyMs = Math.round(performance.now() - t0);
      const text = tok.decode(genIds).trim();
      const avgLogprob = logprobs.length ? +(logprobs.reduce((a, b) => a + b, 0) / logprobs.length).toFixed(4) : 0;
      const meanEntropy = entropies.length ? +(entropies.reduce((a, b) => a + b, 0) / entropies.length).toFixed(4) : 0;
      const maxEntropy = entropies.length ? +Math.max(...entropies).toFixed(4) : 0;
      const minMargin = margins.length ? +Math.min(...margins).toFixed(4) : 0;
      const top1ProbMean = logprobs.length ? +(logprobs.reduce((a, b) => a + Math.exp(b), 0) / logprobs.length).toFixed(4) : 0;
      const decodeMsPerTok = stepTimes.length ? +(stepTimes.reduce((a, b) => a + b, 0) / stepTimes.length).toFixed(1) : 0;
      const meanCriticMs = criticTimes.length ? +(criticTimes.reduce((a, b) => a + b, 0) / criticTimes.length).toFixed(4) : 0;

      return {
        model: "lfm2-1.2b-frozen-spine",
        lobe: swapInfo.lobe,
        lobeSwap: swapInfo,
        status: abortedEarly ? "aborted_early" : "ok",
        abortedEarly,
        abortStep,
        abortReason,
        text,
        tokens: genIds.length,
        maxTokens,
        promptTokens: ids.length,
        latencyMs,
        ttftMs,
        decodeMsPerTok,
        meanCriticMsPerTok: meanCriticMs,
        avgLogprob,
        meanEntropy,
        maxEntropy,
        minMargin,
        top1ProbMean,
        dosUsed: 19,
        wasCold,
        maxWasmMib: +maxWasm.toFixed(2),
        criticTrace: critic.trace,
      };
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => {});
    return p;
  }
}
