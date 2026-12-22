// Binary .lobe cartridge format (v1) for Soma x Spore Frozen DO Spine.
// Layout (little-endian, 4-byte aligned):
//   [0..4)   magic "LOBE" (0x45424F4C)
//   [4..6)   version (u16 = 1)
//   [6..8)   flags (u16)
//   [8..10)  hiddenDim (u16, e.g. 2048)
//   [10..12) rank (u16, e.g. 2 or 4)
//   [12..14) jepaDim (u16, e.g. 64)
//   [14..16) nBiases (u16)
//   [16..20) alpha (f32)
//   [20..24) metaJsonLen (u32)
//   [24..28) crc32 (u32 over bytes [28..end))
//   [28..28+metaPadded) UTF-8 JSON metadata (name, domain, systemPrompt, criticConfig, stopIds)
//   [...]    A: Float32Array[rank * hiddenDim]
//   [...]    B: Float32Array[hiddenDim * rank]
//   [...]    jepaCentroid: Float32Array[jepaDim]
//   [...]    biasTokenIds: Uint32Array[nBiases]
//   [...]    biasValues: Float32Array[nBiases]

const LOBE_MAGIC = 0x45424f4c; // "LOBE"
const LOBE_VERSION = 1;
const HEADER_BYTES = 28;
const TE = new TextEncoder();
const TD = new TextDecoder("utf-8");

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c ^= bytes[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function encodeLobe({
  name,
  domain,
  systemPrompt = "",
  hiddenDim = 2048,
  rank = 2,
  alpha = 0.05,
  jepaDim = 64,
  A,
  B,
  jepaCentroid,
  biases = [],
  criticConfig = {},
  stopIds = [],
}) {
  const metaObj = { name, domain, systemPrompt, criticConfig, stopIds };
  const metaBytes = TE.encode(JSON.stringify(metaObj));
  const metaPadded = (metaBytes.byteLength + 3) & ~3;

  const aLen = rank * hiddenDim;
  const bLen = hiddenDim * rank;
  const nBiases = biases.length;

  const totalBytes =
    HEADER_BYTES +
    metaPadded +
    aLen * 4 +
    bLen * 4 +
    jepaDim * 4 +
    nBiases * 4 +
    nBiases * 4;

  const buf = new ArrayBuffer(totalBytes);
  const dv = new DataView(buf);
  const u8 = new Uint8Array(buf);

  dv.setUint32(0, LOBE_MAGIC, true);
  dv.setUint16(4, LOBE_VERSION, true);
  dv.setUint16(6, 0, true);
  dv.setUint16(8, hiddenDim, true);
  dv.setUint16(10, rank, true);
  dv.setUint16(12, jepaDim, true);
  dv.setUint16(14, nBiases, true);
  dv.setFloat32(16, alpha, true);
  dv.setUint32(20, metaBytes.byteLength, true);

  let off = HEADER_BYTES;
  u8.set(metaBytes, off);
  off += metaPadded;

  const aView = new Float32Array(buf, off, aLen);
  if (A) aView.set(A);
  off += aLen * 4;

  const bView = new Float32Array(buf, off, bLen);
  if (B) bView.set(B);
  off += bLen * 4;

  const jView = new Float32Array(buf, off, jepaDim);
  if (jepaCentroid) jView.set(jepaCentroid);
  off += jepaDim * 4;

  const idView = new Uint32Array(buf, off, nBiases);
  off += nBiases * 4;
  const valView = new Float32Array(buf, off, nBiases);
  for (let i = 0; i < nBiases; i++) {
    idView[i] = biases[i].tokenId >>> 0;
    valView[i] = biases[i].bias;
  }

  const checksum = crc32(new Uint8Array(buf, HEADER_BYTES));
  dv.setUint32(24, checksum, true);
  return buf;
}

export function decodeLobe(buf) {
  const ab = buf instanceof ArrayBuffer ? buf : buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  if (ab.byteLength < HEADER_BYTES) throw new Error("Lobe buffer too small");
  const dv = new DataView(ab);
  const magic = dv.getUint32(0, true);
  if (magic !== LOBE_MAGIC) throw new Error(`Invalid .lobe magic: 0x${magic.toString(16)}`);
  const version = dv.getUint16(4, true);
  if (version !== LOBE_VERSION) throw new Error(`Unsupported .lobe version: ${version}`);

  const hiddenDim = dv.getUint16(8, true);
  const rank = dv.getUint16(10, true);
  const jepaDim = dv.getUint16(12, true);
  const nBiases = dv.getUint16(14, true);
  const alpha = dv.getFloat32(16, true);
  const metaLen = dv.getUint32(20, true);
  const storedCrc = dv.getUint32(24, true);
  const calcCrc = crc32(new Uint8Array(ab, HEADER_BYTES));
  if (storedCrc !== calcCrc) {
    throw new Error(`Lobe CRC32 mismatch: stored=0x${storedCrc.toString(16)} calc=0x${calcCrc.toString(16)}`);
  }

  let off = HEADER_BYTES;
  const meta = JSON.parse(TD.decode(new Uint8Array(ab, off, metaLen)));
  off += (metaLen + 3) & ~3;

  const aLen = rank * hiddenDim;
  const bLen = hiddenDim * rank;
  const A = new Float32Array(ab, off, aLen);
  off += aLen * 4;
  const B = new Float32Array(ab, off, bLen);
  off += bLen * 4;
  const jepaCentroid = new Float32Array(ab, off, jepaDim);
  off += jepaDim * 4;
  const biasTokenIds = new Uint32Array(ab, off, nBiases);
  off += nBiases * 4;
  const biasValues = new Float32Array(ab, off, nBiases);

  // Partition biases by head shard (LFM2 head-0: [0..32767], head-1: [32768..65535])
  const head0Ids = [], head0Vals = [];
  const head1Ids = [], head1Vals = [];
  for (let i = 0; i < nBiases; i++) {
    const tid = biasTokenIds[i];
    if (tid < 32768) {
      head0Ids.push(tid);
      head0Vals.push(biasValues[i]);
    } else {
      head1Ids.push(tid - 32768);
      head1Vals.push(biasValues[i]);
    }
  }

  return {
    version,
    bytes: ab.byteLength,
    crc32: storedCrc.toString(16).padStart(8, "0"),
    name: meta.name,
    domain: meta.domain,
    systemPrompt: meta.systemPrompt || "",
    criticConfig: meta.criticConfig || {},
    stopIds: meta.stopIds || [],
    hiddenDim,
    rank,
    jepaDim,
    alpha,
    A,
    B,
    jepaCentroid,
    nBiases,
    headBiases: [
      { localIds: new Uint32Array(head0Ids), values: new Float32Array(head0Vals) },
      { localIds: new Uint32Array(head1Ids), values: new Float32Array(head1Vals) },
    ],
  };
}

// Low-rank residual adapter: x' = x + (alpha / rank) * B @ (A @ x)
// Runs in O(2 * rank * H) (~8k FMAs for rank=2, H=2048 -> <0.02 ms).
export function applyLowRankDelta(xArr, lobe, scratchTmp) {
  if (!lobe || !lobe.rank || lobe.alpha === 0) return;
  const H = lobe.hiddenDim;
  const R = lobe.rank;
  const scale = lobe.alpha / R;
  const A = lobe.A;
  const B = lobe.B;
  const z = scratchTmp || new Float32Array(R);
  for (let r = 0; r < R; r++) {
    let acc = 0;
    const rowOff = r * H;
    for (let i = 0; i < H; i++) acc += A[rowOff + i] * xArr[i];
    z[r] = acc * scale;
  }
  for (let i = 0; i < H; i++) {
    let acc = 0;
    const rowOff = i * R;
    for (let r = 0; r < R; r++) acc += B[rowOff + r] * z[r];
    xArr[i] += acc;
  }
}
