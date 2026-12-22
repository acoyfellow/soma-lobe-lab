import fs from "node:fs";
import crypto from "node:crypto";

const BASE = "https://soma-lobe-lab.customer0.dev";

async function post(path, body) {
  const t0 = performance.now();
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const txt = await res.text();
  const clientMs = +(performance.now() - t0).toFixed(2);
  if (!res.ok) throw new Error(`${path} HTTP ${res.status}: ${txt.slice(0, 300)}`);
  return { clientMs, data: JSON.parse(txt) };
}

function median(arr) {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

async function main() {
  const receipts = {
    timestamp: new Date().toISOString(),
    endpoint: BASE,
    baseline: {
      service: "https://swarm-lab.customer0.dev/v1/swarm",
      dosTotal: 1532,
      e2e1_factual: { wallMs: 13117, costUsd: 0.00010584, dosUsed: 1532, winner: "nemotron-30b-a3b" },
      e2e2_code_regex: { wallMs: 19274, costUsd: 0.00016683, dosUsed: 1532, winner: "nemotron-30b-a3b", lfm2BaseMs: 13807, lfm2BaseMaxEnt: 2.7188 },
      e2e3_math: { wallMs: 9126, costUsd: 0.00009865, dosUsed: 1532, winner: "bitnet-2b4t" },
    },
  };

  console.log("=== 1. WARM FROZEN 19-DO SPINE ===");
  const warm = await post("/v1/warm", {});
  receipts.warm = warm;
  console.log(`Warm: dos=${warm.data.dosTotal} wasCold=${warm.data.wasCold} wakeMs=${warm.data.wakeMs}ms maxWasmMib=${warm.data.maxWasmMib}`);

  console.log("\n=== 2. LIVE DO CRITIC OVERHEAD (ms/tok) ===");
  // Differential timing across 5 pairs: N=100,000 vs N=1,000 inside live Cloudflare DO
  const diffMsPerTok = [];
  for (let i = 0; i < 5; i++) {
    const low = await post("/v1/bench/critic", { iterations: 1000 });
    const high = await post("/v1/bench/critic", { iterations: 100000 });
    const deltaMs = Math.max(0, high.clientMs - low.clientMs);
    diffMsPerTok.push(+(deltaMs / 99000).toFixed(6));
  }
  const liveDoCriticMsPerTok = +median(diffMsPerTok).toFixed(6);
  receipts.criticBench = {
    method: "live Cloudflare DO differential (100k - 1k iters, 5 runs median)",
    samplesMsPerTok: diffMsPerTok,
    medianMsPerTok: liveDoCriticMsPerTok,
    medianUsPerTok: +(liveDoCriticMsPerTok * 1000).toFixed(3),
    under1msBudget: liveDoCriticMsPerTok < 1.0,
  };
  console.log(`Live DO Critic: median=${liveDoCriticMsPerTok} ms/tok (${receipts.criticBench.medianUsPerTok} us/tok) | <1ms: ${receipts.criticBench.under1msBudget}`);

  console.log("\n=== 3. .LOBE CARTRIDGE HOT-SWAP LATENCY (R2 COLD vs IN-DO WARM) ===");
  const coldSwaps = [];
  for (const lobe of ["code-regex", "math-json", "factual-concise"]) {
    const r = await post("/v1/lobe/swap", { lobe, forceReload: true });
    coldSwaps.push({ lobe, swapMs: r.data.swapMs, r2Ms: r.data.r2Ms, clientMs: r.clientMs, bytes: r.data.bytes, crc32: r.data.crc32, source: r.data.source });
    console.log(`  [COLD R2] ${lobe}.lobe (${r.data.bytes}B, crc=${r.data.crc32}): swapMs=${r.data.swapMs}ms r2Ms=${r.data.r2Ms}ms clientMs=${r.clientMs}ms`);
  }
  const warmSwaps = [];
  const seq = ["code-regex", "math-json", "factual-concise", "code-regex", "math-json"];
  for (const lobe of seq) {
    const r = await post("/v1/lobe/swap", { lobe, forceReload: false });
    warmSwaps.push({ lobe, swapMs: r.data.swapMs, clientMs: r.clientMs, source: r.data.source, dosTouched: r.data.dosTouched });
    console.log(`  [WARM DO] ${lobe}.lobe (${r.data.source}): swapMs=${r.data.swapMs}ms clientMs=${r.clientMs}ms dosTouched=${r.data.dosTouched}`);
  }
  receipts.lobeSwapBench = {
    coldSwaps,
    warmSwaps,
    coldMedianSwapMs: +median(coldSwaps.map(s => s.swapMs)).toFixed(2),
    warmMedianSwapMs: +median(warmSwaps.map(s => s.swapMs)).toFixed(2),
  };

  console.log("\n=== 4. E2E-1 FACTUAL (Frozen Spine + factual-concise.lobe + Critic) ===");
  const e2e1 = await post("/v1/infer", {
    prompt: "What is the capital of France? Answer in one short sentence.",
    lobe: "factual-concise",
    max_tokens: 24,
    critic: true,
    verifier: { type: "regex", pattern: "\\bParis\\b" },
  });
  receipts.e2e1_factual = e2e1;
  console.log(`  wallMs=${e2e1.data.wallMs}ms (vs swarm 13117ms) | dos=${e2e1.data.totalDosUsed} (vs 1532) | cost=$${e2e1.data.totalCostUsd} (vs $0.00010584) | verified=${e2e1.data.verified} | text=${JSON.stringify(e2e1.data.finalText)}`);

  console.log("\n=== 5. E2E-2a CODE-REGEX DRIFT CONTROL (base, critic OFF) ===");
  const e2e2_noCritic = await post("/v1/infer", {
    prompt: "Write only a JavaScript regular expression (no explanation) that matches valid US 5-digit ZIP codes like 90210.",
    lobe: "base",
    max_tokens: 24,
    critic: false,
    verifier: {
      type: "regex_test",
      cases: [
        { input: "90210", match: true },
        { input: "10001", match: true },
        { input: "9021", match: false },
        { input: "902101", match: false },
        { input: "abcde", match: false },
      ],
    },
  });
  receipts.e2e2a_base_no_critic = e2e2_noCritic;
  console.log(`  wallMs=${e2e2_noCritic.data.wallMs}ms | toks=${e2e2_noCritic.data.primary.tokens} | maxEnt=${e2e2_noCritic.data.primary.maxEntropy} | cost=$${e2e2_noCritic.data.totalCostUsd} | verified=${e2e2_noCritic.data.verified} | text=${JSON.stringify(e2e2_noCritic.data.finalText)}`);

  console.log("\n=== 6. E2E-2b CODE-REGEX EARLY ABORT (base, critic ON) ===");
  const e2e2_criticAbort = await post("/v1/infer", {
    prompt: "Write only a JavaScript regular expression (no explanation) that matches valid US 5-digit ZIP codes like 90210.",
    lobe: "base",
    max_tokens: 24,
    critic: true,
    escalate_on_abort: false,
  });
  receipts.e2e2b_base_critic_abort = e2e2_criticAbort;
  console.log(`  wallMs=${e2e2_criticAbort.data.wallMs}ms | abortedEarly=${e2e2_criticAbort.data.abortedEarly} step=${e2e2_criticAbort.data.abortStep} reason=${e2e2_criticAbort.data.abortReason} | toks=${e2e2_criticAbort.data.primary.tokens} | cost=$${e2e2_criticAbort.data.totalCostUsd} | text=${JSON.stringify(e2e2_criticAbort.data.finalText)}`);

  console.log("\n=== 7. E2E-2c CODE-REGEX WITH code-regex.lobe (Frozen 19-DO Spine) ===");
  const e2e2_lobe = await post("/v1/infer", {
    prompt: "Write only a JavaScript regular expression (no explanation) that matches valid US 5-digit ZIP codes like 90210.",
    lobe: "code-regex",
    max_tokens: 24,
    critic: true,
    verifier: {
      type: "regex_test",
      cases: [
        { input: "90210", match: true },
        { input: "10001", match: true },
        { input: "9021", match: false },
        { input: "902101", match: false },
        { input: "abcde", match: false },
      ],
    },
  });
  receipts.e2e2c_code_regex_lobe = e2e2_lobe;
  console.log(`  wallMs=${e2e2_lobe.data.wallMs}ms (vs swarm 19274ms) | dos=${e2e2_lobe.data.totalDosUsed} (vs 1532) | swapMs=${e2e2_lobe.data.primary.lobeSwap.swapMs}ms (${e2e2_lobe.data.primary.lobeSwap.source}) | cost=$${e2e2_lobe.data.totalCostUsd} (vs $0.00016683) | verified=${e2e2_lobe.data.verified} (${e2e2_lobe.data.verifier.detail}) | text=${JSON.stringify(e2e2_lobe.data.finalText)}`);

  console.log("\n=== 8. E2E-3 MATH (Hot-Swap to math-json.lobe on SAME 19 DOs) ===");
  const e2e3_math = await post("/v1/infer", {
    prompt: "What is 17 * 23? Reply with only the number.",
    lobe: "math-json",
    max_tokens: 16,
    critic: true,
    verifier: { type: "math", expected: "391" },
  });
  receipts.e2e3_math_lobe = e2e3_math;
  console.log(`  wallMs=${e2e3_math.data.wallMs}ms (vs swarm 9126ms) | dos=${e2e3_math.data.totalDosUsed} (vs 1532) | swapMs=${e2e3_math.data.primary.lobeSwap.swapMs}ms (${e2e3_math.data.primary.lobeSwap.source}) | cost=$${e2e3_math.data.totalCostUsd} (vs $0.00009865) | verified=${e2e3_math.data.verified} | text=${JSON.stringify(e2e3_math.data.finalText)}`);

  console.log("\n=== 9. E2E-4 EARLY-ABORT + CLEAN ESCALATION (base -> abort -> lobe_swap) ===");
  const e2e4_escalate = await post("/v1/infer", {
    prompt: "Write only a JavaScript regular expression (no explanation) that matches valid US 5-digit ZIP codes like 90210.",
    lobe: "base",
    max_tokens: 24,
    critic: true,
    escalate_on_abort: true,
    escalate_strategy: "lobe_swap",
    verifier: {
      type: "regex_test",
      cases: [
        { input: "90210", match: true },
        { input: "10001", match: true },
        { input: "9021", match: false },
        { input: "902101", match: false },
        { input: "abcde", match: false },
      ],
    },
  });
  receipts.e2e4_abort_and_escalate = e2e4_escalate;
  console.log(`  wallMs=${e2e4_escalate.data.wallMs}ms | abortedEarly=${e2e4_escalate.data.abortedEarly} (${e2e4_escalate.data.abortReason}) | escalated=${e2e4_escalate.data.escalated} (${e2e4_escalate.data.escalation?.strategy}->${e2e4_escalate.data.escalation?.targetLobe}) | dos=${e2e4_escalate.data.totalDosUsed} | verified=${e2e4_escalate.data.verified} | text=${JSON.stringify(e2e4_escalate.data.finalText)}`);

  const outPath = "/home/user/soma-lobe-lab/soma_e2e_receipts.json";
  const json = JSON.stringify(receipts, null, 2);
  fs.writeFileSync(outPath, json);
  const sha = crypto.createHash("sha256").update(json).digest("hex");
  console.log(`\nSaved ${outPath} (sha256=${sha})`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
