import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { encodeLobe, decodeLobe } from "../src/lobe_format.mjs";

const H = 2048;
const RANK = 2;
const JEPA_DIM = 64;

function seededLowRank(seed, hiddenDim, rank) {
  let s = seed >>> 0;
  const next = () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return (s / 0xffffffff) * 2 - 1;
  };
  const A = new Float32Array(rank * hiddenDim);
  const B = new Float32Array(hiddenDim * rank);
  const inv = 1 / Math.sqrt(hiddenDim);
  for (let i = 0; i < A.length; i++) A[i] = next() * inv;
  for (let i = 0; i < B.length; i++) B[i] = next() * inv;
  return { A, B };
}

function seededUnitVec(seed, dim) {
  let s = seed >>> 0;
  const v = new Float32Array(dim);
  let normSq = 0;
  for (let i = 0; i < dim; i++) {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    v[i] = (s / 0xffffffff) * 2 - 1;
    normSq += v[i] * v[i];
  }
  const inv = 1 / Math.sqrt(normSq);
  for (let i = 0; i < dim; i++) v[i] *= inv;
  return v;
}

const SPECS = [
  {
    name: "code-regex",
    domain: "code_regex",
    seed: 0xC0DE0001,
    alpha: 0.02,
    systemPrompt: "Output ONLY an anchored JS regex like /^\\d{5}$/. No explanation.",
    biases: [
      { tokenId: 26298, bias: -6.0 }, // ```
      { tokenId: 9151, bias: -4.0 },  // Here
      { tokenId: 6567, bias: -4.0 },  // ĠHere
      { tokenId: 38469, bias: -4.0 }, // ĠSure
      { tokenId: 3097, bias: -3.0 },  // To
      { tokenId: 2989, bias: -2.5 },  // ĠTo
      { tokenId: 524, bias: 0.6 },    // /
      { tokenId: 571, bias: 0.5 },    // ^
      { tokenId: 513, bias: 0.5 },    // $
    ],
    criticConfig: {
      entropySpikeMax: 2.1,
      entropySpikeMarginMax: 0.9,
      entropyEmaMax: 1.25,
      lowProbThreshold: 0.35,
      lowProbStreakMax: 2,
      jepaEnergyMax: 0.92,
    },
  },
  {
    name: "math-json",
    domain: "math_json",
    seed: 0xAA740002,
    alpha: 0.02,
    systemPrompt: "",
    biases: [
      { tokenId: 26298, bias: -6.0 }, // ```
      { tokenId: 9151, bias: -4.0 },  // Here
      { tokenId: 6567, bias: -4.0 },  // ĠHere
      { tokenId: 38469, bias: -4.0 }, // ĠSure
      { tokenId: 600, bias: 0.3 },    // {
      { tokenId: 602, bias: 0.3 },    // }
      { tokenId: 511, bias: 0.2 },    // "
    ],
    criticConfig: {
      entropySpikeMax: 1.95,
      entropySpikeMarginMax: 0.9,
      entropyEmaMax: 1.15,
      lowProbThreshold: 0.38,
      lowProbStreakMax: 2,
      jepaEnergyMax: 0.92,
    },
  },
  {
    name: "factual-concise",
    domain: "factual",
    seed: 0xFAC70003,
    alpha: 0.02,
    systemPrompt: "",
    biases: [
      { tokenId: 26298, bias: -5.0 }, // ```
      { tokenId: 38469, bias: -4.0 }, // ĠSure
      { tokenId: 9151, bias: -3.0 },  // Here
    ],
    criticConfig: {
      entropySpikeMax: 2.15,
      entropySpikeMarginMax: 0.9,
      entropyEmaMax: 1.25,
      lowProbThreshold: 0.35,
      lowProbStreakMax: 2,
      jepaEnergyMax: 0.92,
    },
  },
];

const outDir = path.resolve("/private/tmp/soma-lobe-lab/lobes");
fs.mkdirSync(outDir, { recursive: true });

for (const spec of SPECS) {
  const { A, B } = seededLowRank(spec.seed, H, RANK);
  const jepaCentroid = seededUnitVec(spec.seed ^ 0x55aa55aa, JEPA_DIM);
  const buf = encodeLobe({
    ...spec,
    hiddenDim: H,
    rank: RANK,
    jepaDim: JEPA_DIM,
    A,
    B,
    jepaCentroid,
  });
  const parsed = decodeLobe(buf);
  const outPath = path.join(outDir, `${spec.name}.lobe`);
  const bytes = Buffer.from(buf);
  fs.writeFileSync(outPath, bytes);
  const sha256 = crypto.createHash("sha256").update(bytes).digest("hex").slice(0, 16);
  console.log(
    `Built ${spec.name}.lobe: ${bytes.length} bytes | rank=${parsed.rank} | biases=${parsed.nBiases} | crc32=${parsed.crc32} | sha256=${sha256}`
  );
}
