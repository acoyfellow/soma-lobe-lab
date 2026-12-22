# soma-lobe-lab

**Soma × Spore #1: Frozen 19-DO Spine + Hot-Swappable `.lobe` Cartridges + `<1 ms` Logit-Surprise / JEPA Critic**

- **Live Demo & API:** https://soma-lobe-lab.customer0.dev
- **Public Spore:** https://spore.customer0.dev/acoyfellow/soma-lobe-lab (`git clone https://spore.customer0.dev/acoyfellow/soma-lobe-lab.git`)
- **GitHub Repo:** https://github.com/acoyfellow/soma-lobe-lab

Instead of fanning out across 4 separate Cloudflare Durable Object model pools (`1,532 DOs` total in `swarm-prototype`), `soma-lobe-lab` keeps **ONE frozen `LFM2-1.2B` Wasm-SIMD spine warm (`19 DOs`)**, hot-swaps **33 KiB binary `.lobe` cartridges** on demand from R2 (`customer0-models/soma/lobes/*.lobe`), and runs a **sub-millisecond (`1.367 µs/tok`)** mid-stream Logit-Surprise / JEPA critic inside the decode loop to abort drifting trajectories early and escalate cleanly.

## Architecture

1. **Frozen 19-DO Spine (`src/spine_lfm2.mjs`)**: 16× `LfmTrunkDO` + 2× `LfmHeadDO` + 1× `LfmCoordDO` running real Q4_K_M / Q6_K Wasm-SIMD `LFM2-1.2B` (`53.81 MiB` max Wasm/DO). Zero GPUs, zero containers.
2. **Binary `.lobe` Cartridges (`src/lobe_format.mjs`, `scripts/build_lobes.mjs`)**: Self-describing CRC32-verified `LOBE` v1 binaries (~33.3–33.4 KiB) containing rank-2 hidden-state residual adapters `x' = x + (α/r)B(Ax)`, sparse head logit biases, 64-dim JEPA latent anchors, and domain critic thresholds (`code-regex.lobe`, `math-json.lobe`, `factual-concise.lobe`).
3. **Sub-millisecond Mid-Stream Critic (`src/critic.mjs`)**: Zero-allocation per-token gate computing exact 65,536-vocab Shannon entropy, top-1/top-2 logit margin, surprisal, JEPA latent cosine energy, and 1–4-gram repetition loops.

## Verified E2E Benchmarks vs `swarm-prototype`

Receipts: [`receipts/soma_e2e_receipts.json`](receipts/soma_e2e_receipts.json) (`sha256: a66a2d38ec1813188e1125e5c1b0a6915f39691080496baa75147702acba3a7f`).

| Benchmark | Baseline (`swarm-lab.customer0.dev`) | Soma (`soma-lobe-lab.customer0.dev`) | Verified Delta |
|---|---|---|---|
| **E2E-1 Factual** (`Capital of France`) | 1,532 DOs · `13,117 ms` · `$0.00010584` · verified | **19 DOs** · **`9,710 ms`** · **`$0.00001130`** · `factual-concise.lobe` · **PASS** | **80.6× fewer DOs · 26.0% faster · 9.37× cheaper** |
| **E2E-2 Code/Regex** (`US 5-digit ZIP`) | 1,532 DOs · `19,274 ms` · `$0.00016683` · only 1,489-DO 30B passed | **19 DOs** · `21,597 ms` · **`$0.00002611`** · `code-regex.lobe` (`swap=13 ms`) · `/^\d{5}$/` **5/5 PASS** | **80.6× fewer DOs · 6.39× cheaper · solved on 19 DOs** |
| **E2E-3 Arithmetic** (`17 * 23`) | 1,532 DOs · `9,126 ms` · `$0.00009865` · verified | **19 DOs** · **`8,963 ms`** · **`$0.00000974`** · `math-json.lobe` (`swap=20 ms`) · `391` **PASS** | **80.6× fewer DOs · 1.8% faster · 10.13× cheaper** |
| **3-Prompt Suite Total** | **1,532 DOs** · `41,517 ms` · `$0.00037132` | **19 DOs** · **`40,270 ms`** · **`$0.00004715`** (3/3 verified) | **80.6× fewer DOs · 3.0% faster · 7.88× cheaper** |
| **Early-Abort Savings (E2E-2b base)** | Critic OFF: `15,095 ms` · 10 toks · `$0.00001754` (failed) | Critic ON: **`12,752 ms`** · 1 tok · **`$0.00001403`** · `entropy_spike(H=2.72, m=0.77)` @ step 0 | **`-2,343 ms` (`-15.5%`) · `-20.0%` cost** |
| **Live DO Critic Overhead** | Budget: `< 1.000 ms/tok` | **`0.001367 ms/tok`** (`1.367 µs/tok`) live DO · `0.000685 ms/tok` Node V8 | **731× under budget** |
| **`.lobe` Hot-Swap Latency** | Pool wake: `953–2,180 ms` | Warm in-DO: **`13–45 ms`** (median `38 ms`) · Cold R2: `197–340 ms` | Touches only 2 head DOs, 0 trunk DOs |

## Live API Endpoints

- `GET /` — Interactive demo workbench
- `GET /health` — JSON health & spine metadata
- `POST /v1/warm` — Wake frozen 19-DO `LFM2-1.2B` spine
- `POST /v1/lobe/swap` — Hot-swap `.lobe` cartridge (`{ "lobe": "code-regex", "forceReload": false }`)
- `POST /v1/bench/critic` — Run live in-DO critic microbenchmark
- `POST /v1/infer` — Run inference with `.lobe` cartridge, `<1 ms` critic, optional early-abort escalation, and deterministic verifier
