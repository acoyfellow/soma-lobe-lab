// Real BPE (LFM2, BitNet) and SentencePiece Unigram (Gemma-3) tokenizers for Cloudflare DOs.

// Fallback regex without inline (?i:...) flag for JS engines
const BPE_PRE_JS = /'[sStTmMdD]|'[rR][eE]|'[vV][eE]|'[lL][lL]|[^\r\n\p{L}\p{N}]?\p{L}+|\p{N}{1,3}| ?[^\s\p{L}\p{N}]+[\r\n]*|\s*[\r\n]+|\s+(?!\S)|\s+/gu;

const B2U = [];
const U2B = new Map();
{
  let n = 0;
  for (let b = 0; b < 256; b++) {
    const ok = (b >= 33 && b <= 126) || (b >= 161 && b <= 172) || b >= 174;
    const ch = ok ? String.fromCharCode(b) : String.fromCharCode(256 + n++);
    B2U[b] = ch;
    U2B.set(ch, b);
  }
}

const TE = new TextEncoder();
const TD = new TextDecoder("utf-8", { fatal: false });

export class BpeTokenizer {
  constructor(data) {
    this.vocab = data.tokens;
    this.bosId = data.bos_id;
    this.eosId = data.eos_id;
    this.ids = new Map();
    for (let i = 0; i < this.vocab.length; i++) {
      const s = this.vocab[i];
      if (s != null && !this.ids.has(s)) this.ids.set(s, i);
    }
    this.ranks = new Map();
    if (data.merges) {
      for (let i = 0; i < data.merges.length; i++) {
        this.ranks.set(data.merges[i], i);
      }
    }
    this.specialMap = new Map();
    this.specialIds = new Set();
    const specList = [];
    for (const sp of (data.special || [])) {
      if (sp && sp.content && sp.content.length >= 3) {
        this.specialMap.set(sp.content, sp.id);
        this.specialIds.add(sp.id);
        specList.push(sp.content);
      }
    }
    const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    this.specRe = specList.length > 0
      ? new RegExp("(" + specList.sort((a, b) => b.length - a.length).map(esc).join("|") + ")")
      : null;
    this.cache = new Map();
  }

  bpe(word) {
    if (this.ids.has(word)) return [this.ids.get(word)];
    const hit = this.cache.get(word);
    if (hit) return hit;
    let parts = [...word];
    while (parts.length > 1) {
      let best = -1, bestRank = Infinity;
      for (let i = 0; i < parts.length - 1; i++) {
        const r = this.ranks.get(parts[i] + " " + parts[i + 1]);
        if (r !== undefined && r < bestRank) {
          bestRank = r;
          best = i;
        }
      }
      if (best < 0) break;
      parts.splice(best, 2, parts[best] + parts[best + 1]);
    }
    const out = parts.map((p) => this.ids.get(p) ?? 0);
    if (this.cache.size < 10000) this.cache.set(word, out);
    return out;
  }

  encode(text, addBos = true) {
    const out = addBos && this.bosId != null ? [this.bosId] : [];
    const segs = this.specRe ? text.split(this.specRe) : [text];
    for (const seg of segs) {
      if (!seg) continue;
      if (this.specialMap.has(seg)) {
        out.push(this.specialMap.get(seg));
        continue;
      }
      for (const m of seg.matchAll(BPE_PRE_JS)) {
        const bytes = TE.encode(m[0]);
        let w = "";
        for (let i = 0; i < bytes.length; i++) w += B2U[bytes[i]];
        const toks = this.bpe(w);
        for (let i = 0; i < toks.length; i++) out.push(toks[i]);
      }
    }
    return out;
  }

  decode(ids) {
    const bytes = [];
    for (const id of ids) {
      if (this.specialIds.has(id)) continue;
      const s = this.vocab[id] ?? "";
      for (const c of s) {
        const b = U2B.get(c);
        if (b !== undefined) bytes.push(b);
      }
    }
    return TD.decode(new Uint8Array(bytes));
  }
}

export class SpmTokenizer {
  constructor(data) {
    this.vocab = data.tokens;
    this.scores = data.scores || [];
    this.bosId = data.bos_id ?? 2;
    this.eosId = data.eos_id ?? 106;
    this.ids = new Map();
    this.byteIds = new Int32Array(256).fill(3);
    this.maxPieceLen = 1;
    for (let i = 0; i < this.vocab.length; i++) {
      const s = this.vocab[i];
      if (!s) continue;
      if (s.length === 6 && s.startsWith("<0x") && s.endsWith(">")) {
        const b = parseInt(s.slice(3, 5), 16);
        if (!Number.isNaN(b) && b >= 0 && b < 256) this.byteIds[b] = i;
      }
      if (!this.ids.has(s)) this.ids.set(s, i);
      if (s.length <= 32 && s.length > this.maxPieceLen) this.maxPieceLen = s.length;
    }
    this.specialMap = new Map();
    this.specialIds = new Set([this.bosId, this.eosId, 1, 0]);
    const specList = [];
    for (const sp of (data.special || [])) {
      if (sp && sp.content && sp.content.startsWith("<") && sp.content.endsWith(">") && sp.content.length >= 4 && !sp.content.startsWith("<0x")) {
        this.specialMap.set(sp.content, sp.id);
        this.specialIds.add(sp.id);
        specList.push(sp.content);
      }
    }
    const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    this.specRe = specList.length > 0
      ? new RegExp("(" + specList.sort((a, b) => b.length - a.length).map(esc).join("|") + ")")
      : null;
  }

  encodeSegment(seg) {
    const norm = seg.replace(/ /g, "\u2581");
    if (!norm.length) return [];
    // SentencePiece BPE: iteratively merge adjacent pair with highest vocab score
    const parts = [...norm];
    while (parts.length > 1) {
      let bestIdx = -1, bestScore = -Infinity;
      for (let i = 0; i < parts.length - 1; i++) {
        const merged = parts[i] + parts[i + 1];
        const id = this.ids.get(merged);
        if (id !== undefined) {
          const sc = this.scores[id] ?? -1e9;
          if (sc > bestScore) { bestScore = sc; bestIdx = i; }
        }
      }
      if (bestIdx < 0) break;
      parts.splice(bestIdx, 2, parts[bestIdx] + parts[bestIdx + 1]);
    }
    const out = [];
    for (const piece of parts) {
      const id = this.ids.get(piece);
      if (id !== undefined) {
        out.push(id);
      } else {
        const bytes = TE.encode(piece);
        for (let k = 0; k < bytes.length; k++) out.push(this.byteIds[bytes[k]]);
      }
    }
    return out;
  }

  encode(text, addBos = true) {
    const out = addBos ? [this.bosId] : [];
    const segs = this.specRe ? text.split(this.specRe) : [text];
    for (const seg of segs) {
      if (!seg) continue;
      if (this.specialMap.has(seg)) {
        out.push(this.specialMap.get(seg));
        continue;
      }
      const toks = this.encodeSegment(seg);
      for (let i = 0; i < toks.length; i++) out.push(toks[i]);
    }
    return out;
  }

  decode(ids) {
    let s = "";
    for (const id of ids) {
      if (this.specialIds.has(id)) continue;
      let piece = this.vocab[id] ?? "";
      if (piece.length === 6 && piece.startsWith("<0x") && piece.endsWith(">")) {
        const b = parseInt(piece.slice(3, 5), 16);
        if (!Number.isNaN(b)) piece = String.fromCharCode(b);
      } else {
        piece = piece.replace(/\u2581/g, " ");
      }
      s += piece;
    }
    return s;
  }
}

export function formatPrompt(modelId, prompt) {
  if (modelId === "gemma-3-270m") {
    return `<start_of_turn>user\n${prompt}<end_of_turn>\n<start_of_turn>model\n`;
  }
  if (modelId === "lfm2-1.2b") {
    return `<|im_start|>user\n${prompt}<|im_end|>\n<|im_start|>assistant\n`;
  }
  if (modelId === "bitnet-2b4t") {
    return `User: ${prompt}<|eot_id|>Assistant: `;
  }
  return prompt;
}
