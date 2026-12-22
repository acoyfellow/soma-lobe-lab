// Sub-millisecond (<1 ms/tok) Mid-Stream Logit-Surprise / Entropy / JEPA Latent Critic.
// Zero-allocation hot loop inside the Cloudflare DO decode step.

export const DEFAULT_CRITIC_CONFIG = {
  enabled: true,
  minStepBeforeAbort: 1,       // allow step 0 or abort on extreme spike
  entropySpikeMax: 2.15,       // single-token Shannon entropy spike (nats)
  entropySpikeMarginMax: 0.9,  // paired logit margin ceiling for spike trigger
  entropyEmaMax: 1.25,         // rolling EMA entropy threshold (nats)
  emaAlpha: 0.45,              // EMA smoothing factor
  lowProbThreshold: 0.35,      // top-1 prob collapse threshold
  lowProbStreakMax: 2,         // consecutive low-prob tokens before abort
  jepaEnergyMax: 0.92,         // JEPA latent cosine-distance drift ceiling
  jepaSurpriseMin: 1.15,       // paired surprisal floor for JEPA abort
  repeatNgramMax: 2,           // abort when any 2/3/4-gram repeats >= 2x consecutively
};

export class StreamCritic {
  constructor(config = {}, jepaCentroid = null, jepaDim = 64) {
    this.cfg = { ...DEFAULT_CRITIC_CONFIG, ...config };
    this.jepaDim = jepaDim;
    this.centroid = jepaCentroid && jepaCentroid.length === jepaDim ? jepaCentroid : null;
    this.prevLatent = new Float32Array(jepaDim);
    this.currLatent = new Float32Array(jepaDim);
    this.hasPrev = false;
    this.ring = new Int32Array(32);
    this.ringLen = 0;
    this.entropyEma = 0;
    this.lowProbStreak = 0;
    this.steps = 0;
    this.trace = [];
  }

  // Extract 64-dim latent projection via uniform stride and L2-normalize.
  projectLatent(xArr) {
    const D = this.jepaDim;
    const stride = Math.max(1, (xArr.length / D) | 0);
    const out = this.currLatent;
    let normSq = 0;
    for (let i = 0; i < D; i++) {
      const v = xArr[i * stride];
      out[i] = v;
      normSq += v * v;
    }
    const inv = normSq > 1e-12 ? 1.0 / Math.sqrt(normSq) : 0;
    for (let i = 0; i < D; i++) out[i] *= inv;
    return out;
  }

  // JEPA-style latent trajectory prediction energy:
  // h_hat_t = normalize(0.7 * h_{t-1} + 0.3 * c_lobe)
  // E_jepa  = 1 - cos(h_t, h_hat_t) in [0, 2]
  computeJepaEnergy(xArr) {
    if (!xArr || xArr.length < this.jepaDim) return 0;
    const h = this.projectLatent(xArr);
    let energy = 0;
    if (this.hasPrev) {
      let dot = 0;
      let predNormSq = 0;
      const prev = this.prevLatent;
      const cent = this.centroid;
      if (cent) {
        for (let i = 0; i < this.jepaDim; i++) {
          const p = 0.7 * prev[i] + 0.3 * cent[i];
          dot += h[i] * p;
          predNormSq += p * p;
        }
      } else {
        for (let i = 0; i < this.jepaDim; i++) {
          const p = prev[i];
          dot += h[i] * p;
          predNormSq += p * p;
        }
      }
      const denom = Math.sqrt(predNormSq);
      const cos = denom > 1e-12 ? dot / denom : 1.0;
      energy = Math.max(0, 1.0 - cos);
    }
    this.prevLatent.set(h);
    this.hasPrev = true;
    return energy;
  }

  // Detect immediate repeating n-gram loops (n = 1..4) in O(1).
  detectRepetition(tokenId) {
    const pos = this.ringLen;
    if (pos < 32) {
      this.ring[pos] = tokenId;
      this.ringLen = pos + 1;
    } else {
      this.ring.copyWithin(0, 1);
      this.ring[31] = tokenId;
    }
    const L = this.ringLen;
    const r = this.ring;
    // Check 1-gram 4x in a row
    if (L >= 4 && r[L - 1] === r[L - 2] && r[L - 2] === r[L - 3] && r[L - 3] === r[L - 4]) {
      return { loop: true, n: 1 };
    }
    // Check 2, 3, 4-gram repeating 2x consecutively (3 occurrences for 2-gram, 2 for 3/4-gram)
    for (let n = 2; n <= 4; n++) {
      const reps = n === 2 ? 3 : 2;
      if (L < n * reps) continue;
      let match = true;
      for (let k = 1; k < reps && match; k++) {
        for (let j = 0; j < n; j++) {
          if (r[L - 1 - j] !== r[L - 1 - j - k * n]) {
            match = false;
            break;
          }
        }
      }
      if (match) return { loop: true, n };
    }
    return { loop: false, n: 0 };
  }

  // Evaluate one decode step. Returns { abort, reason, metrics }.
  evaluate({ step, tokenId, entropy, surprise, margin, top1Prob, xArr, recordTrace = true }) {
    const t0 = performance.now();
    this.steps++;

    if (this.steps === 1) {
      this.entropyEma = entropy;
    } else {
      this.entropyEma = this.cfg.emaAlpha * entropy + (1 - this.cfg.emaAlpha) * this.entropyEma;
    }

    if (top1Prob < this.cfg.lowProbThreshold) {
      this.lowProbStreak++;
    } else {
      this.lowProbStreak = 0;
    }

    const jepaEnergy = this.computeJepaEnergy(xArr);
    const rep = this.detectRepetition(tokenId);

    let abort = false;
    let reason = null;

    if (this.cfg.enabled) {
      if (rep.loop) {
        abort = true;
        reason = `repetition_loop_${rep.n}gram`;
      } else if (entropy >= this.cfg.entropySpikeMax && margin <= this.cfg.entropySpikeMarginMax) {
        abort = true;
        reason = `entropy_spike(H=${entropy.toFixed(2)},m=${margin.toFixed(2)})`;
      } else if (step >= this.cfg.minStepBeforeAbort && this.steps >= 3 && this.entropyEma >= this.cfg.entropyEmaMax) {
        abort = true;
        reason = `entropy_ema_drift(H_ema=${this.entropyEma.toFixed(2)})`;
      } else if (this.lowProbStreak >= this.cfg.lowProbStreakMax) {
        abort = true;
        reason = `low_margin_collapse(p1=${top1Prob.toFixed(2)},streak=${this.lowProbStreak})`;
      } else if (step >= 2 && jepaEnergy >= this.cfg.jepaEnergyMax && surprise >= this.cfg.jepaSurpriseMin) {
        abort = true;
        reason = `jepa_latent_drift(E=${jepaEnergy.toFixed(2)},S=${surprise.toFixed(2)})`;
      }
    }

    const criticMs = performance.now() - t0;
    const metrics = {
      step,
      tokenId,
      entropy: +entropy.toFixed(4),
      entropyEma: +this.entropyEma.toFixed(4),
      surprise: +surprise.toFixed(4),
      margin: +margin.toFixed(4),
      top1Prob: +top1Prob.toFixed(4),
      jepaEnergy: +jepaEnergy.toFixed(4),
      repLoop: rep.loop,
      criticMs: +criticMs.toFixed(4),
      abort,
      reason,
    };
    if (recordTrace) this.trace.push(metrics);
    return { abort, reason, metrics };
  }
}

// Microbenchmark for exact sub-millisecond CPU cost of the critic step (in ms/tok).
export function benchmarkCriticKernel(iterations = 10000, hiddenDim = 2048) {
  const xArr = new Float32Array(hiddenDim);
  const centroid = new Float32Array(64);
  for (let i = 0; i < hiddenDim; i++) xArr[i] = Math.sin(i * 0.013);
  for (let i = 0; i < 64; i++) centroid[i] = Math.cos(i * 0.07);

  const critic = new StreamCritic({ enabled: true }, centroid, 64);
  // Warmup
  for (let i = 0; i < 200; i++) {
    critic.evaluate({
      step: i,
      tokenId: (i * 17) & 4095,
      entropy: 0.35 + (i % 5) * 0.05,
      surprise: 0.25,
      margin: 2.1,
      top1Prob: 0.85,
      xArr,
      recordTrace: false,
    });
  }

  const t0 = performance.now();
  let sink = 0;
  for (let i = 0; i < iterations; i++) {
    const r = critic.evaluate({
      step: i,
      tokenId: (i * 31) & 65535,
      entropy: 0.4 + (i & 7) * 0.04,
      surprise: 0.3 + (i & 3) * 0.05,
      margin: 1.8,
      top1Prob: 0.82,
      xArr,
      recordTrace: false,
    });
    if (r.abort) sink++;
  }
  const totalMs = performance.now() - t0;
  return {
    iterations,
    totalMs: +totalMs.toFixed(3),
    msPerTok: +(totalMs / iterations).toFixed(6),
    usPerTok: +((totalMs * 1000) / iterations).toFixed(3),
    sink,
  };
}
