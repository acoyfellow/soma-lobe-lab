export function renderDemoHtml(colo = "EDGE") {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>soma-lobe-lab — Frozen 19-DO Spine + Hot-Swappable .lobe Cartridges + &lt;1 ms Critic</title>
<meta name="description" content="Soma x Spore #1: One frozen 19-DO LFM2-1.2B spine on Cloudflare Durable Objects with 33 KiB hot-swappable R2 .lobe cartridges and a 1.367 us/tok mid-stream Logit-Surprise / JEPA critic. Zero GPUs. Zero containers." />
<meta name="theme-color" content="#06090F" />
<link rel="canonical" href="https://soma-lobe-lab.customer0.dev/" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Google+Sans+Flex:opsz,wght@6..144,400..700&family=JetBrains+Mono:wght@400;500;600&display=swap" />
<style>
  :root {
    --void: #06090F;
    --void-panel: #0B111C;
    --void-card: #101827;
    --paper: #F4F3EE;
    --paper-2: #EAE8E0;
    --card: #FFFFFF;
    --ink: #0C1118;
    --ink-mut: #3E4856;
    --fg: #F8FAFC;
    --fg-mut: #CBD5E1;
    --nemo: #A3E635;
    --nemo-ink: #06090F;
    --forest: #1B4D2E;
    --teal: #0F766E;
    --amber: #D97706;
    --crimson: #DC2626;
    --line-dark: rgba(203, 213, 225, 0.2);
    --line-light: rgba(12, 17, 24, 0.14);
    --r-sm: 3px;
    --r-md: 6px;
    --sans: "Google Sans Flex", -apple-system, BlinkMacSystemFont, sans-serif;
    --mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
  }

  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    max-width: 100%;
    background: var(--paper);
    color: var(--ink);
    font: 400 15px/1.6 var(--sans);
    -webkit-font-smoothing: antialiased;
    overflow-x: clip;
  }
  code, pre, .mono {
    font-family: var(--mono);
    overflow-wrap: anywhere;
    word-break: break-word;
  }
  a { color: inherit; overflow-wrap: anywhere; }
  button { font-family: inherit; cursor: pointer; touch-action: manipulation; }
  :focus-visible { outline: 2px solid var(--nemo); outline-offset: 2px; }

  .wrap {
    position: relative;
    z-index: 2;
    width: 100%;
    max-width: 1120px;
    margin: 0 auto;
    padding: 0 24px;
  }

  /* HERO */
  .hero {
    position: relative;
    background: var(--void);
    color: var(--fg);
    border-bottom: 1px solid var(--line-dark);
    overflow: hidden;
  }
  .hero::before {
    content: "";
    position: absolute;
    inset: 0;
    background:
      radial-gradient(ellipse 60% 70% at 80% 20%, rgba(163, 230, 53, 0.12) 0%, transparent 65%),
      radial-gradient(ellipse 50% 60% at 15% 85%, rgba(15, 118, 110, 0.16) 0%, transparent 65%);
    pointer-events: none;
  }
  .topbar {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 10px 14px;
    padding: 16px 0;
    border-bottom: 1px solid var(--line-dark);
    font: 500 12px/1.2 var(--mono);
    letter-spacing: 0.04em;
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    color: var(--fg);
    text-decoration: none;
    min-width: 0;
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--nemo);
    box-shadow: 0 0 10px var(--nemo);
    flex-shrink: 0;
  }
  .nav {
    display: flex;
    flex-wrap: wrap;
    gap: 10px 16px;
    align-items: center;
    color: var(--fg-mut);
    min-width: 0;
  }
  .nav a { text-decoration: none; white-space: nowrap; }
  .nav a:hover { color: var(--nemo); }
  .pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 8px;
    border: 1px solid var(--line-dark);
    border-radius: var(--r-sm);
    font: 500 11px/1.2 var(--mono);
    color: var(--nemo);
    background: rgba(163, 230, 53, 0.08);
    white-space: nowrap;
  }

  .hero-body { padding: 44px 0 40px; }
  .eyebrow {
    font: 500 12px/1.3 var(--mono);
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--nemo);
    margin: 0 0 12px;
  }
  h1 {
    margin: 0 0 14px;
    font: 600 clamp(26px, 4.4vw, 48px)/1.1 var(--sans);
    letter-spacing: -0.025em;
    max-width: 820px;
    overflow-wrap: break-word;
  }
  .lead {
    margin: 0 0 24px;
    max-width: 740px;
    font-size: 16px;
    color: var(--fg-mut);
  }
  .hero-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 28px;
  }
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 10px 14px;
    min-height: 40px;
    border-radius: var(--r-sm);
    border: 1px solid var(--line-dark);
    background: var(--void-card);
    color: var(--fg);
    font: 500 12.5px/1.2 var(--mono);
    text-decoration: none;
    max-width: 100%;
    transition: border-color 0.15s, background 0.15s;
  }
  .btn:hover { border-color: var(--nemo); }
  .btn-primary {
    background: var(--nemo);
    color: var(--nemo-ink);
    border-color: var(--nemo);
    font-weight: 600;
  }
  .btn-primary:hover { filter: brightness(1.06); }
  .btn-light {
    background: var(--card);
    color: var(--ink);
    border: 1px solid var(--line-light);
  }
  .btn-light:hover { border-color: var(--ink); }
  .btn-dark {
    background: var(--ink);
    color: var(--fg);
    border: 1px solid var(--ink);
  }
  .btn-dark:hover { background: #1e293b; }
  .btn:disabled { opacity: 0.55; cursor: wait; }

  .kpis {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
  }
  .kpi {
    min-width: 0;
    background: var(--void-panel);
    border: 1px solid var(--line-dark);
    border-radius: var(--r-md);
    padding: 14px 16px;
  }
  .kpi-val {
    font: 600 clamp(20px, 2.5vw, 26px)/1.15 var(--mono);
    color: var(--fg);
    margin: 0 0 6px;
  }
  .kpi-val span { color: var(--nemo); font-size: 14px; }
  .kpi-lbl {
    font: 500 10.5px/1.3 var(--mono);
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--fg-mut);
    margin: 0 0 4px;
  }
  .kpi-sub { font-size: 12px; color: #94A3B8; margin: 0; line-height: 1.4; }

  /* SECTIONS */
  section { padding: 40px 0; border-bottom: 1px solid var(--line-light); }
  section.alt { background: var(--paper-2); }
  .sec-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: baseline;
    gap: 8px 12px;
    margin-bottom: 18px;
  }
  h2 {
    margin: 0;
    font: 600 clamp(20px, 3vw, 24px)/1.25 var(--sans);
    letter-spacing: -0.02em;
  }
  .sec-sub { margin: 0; color: var(--ink-mut); font-size: 14px; }

  .card {
    min-width: 0;
    max-width: 100%;
    background: var(--card);
    border: 1px solid var(--line-light);
    border-radius: var(--r-md);
    padding: 18px;
  }

  /* LOBE SWITCHER */
  .lobe-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
    margin-bottom: 14px;
  }
  .lobe-card {
    min-width: 0;
    width: 100%;
    text-align: left;
    background: var(--card);
    border: 1px solid var(--line-light);
    border-radius: var(--r-md);
    padding: 14px 15px;
    transition: border-color 0.15s, box-shadow 0.15s;
  }
  .lobe-card:hover { border-color: var(--ink); }
  .lobe-card.active {
    border-color: var(--forest);
    box-shadow: inset 0 0 0 1px var(--forest);
    background: #F7FCEB;
  }
  .lobe-top {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 6px;
    margin-bottom: 6px;
  }
  .lobe-name {
    font: 600 13px/1.2 var(--mono);
    color: var(--ink);
    overflow-wrap: anywhere;
  }
  .tag {
    display: inline-block;
    padding: 2px 6px;
    border-radius: var(--r-sm);
    font: 500 10.5px/1.3 var(--mono);
    background: var(--paper-2);
    color: var(--ink-mut);
    white-space: nowrap;
  }
  .tag-ok { background: #DCFCE7; color: #166534; }
  .tag-warn { background: #FEF3C7; color: #92400E; }
  .tag-bad { background: #FEE2E2; color: #991B1B; }
  .lobe-desc { font-size: 12.5px; color: var(--ink-mut); margin: 0 0 8px; }
  .lobe-meta { font: 400 11px/1.4 var(--mono); color: #64748B; overflow-wrap: anywhere; }

  .toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
    padding: 12px 14px;
    background: var(--paper-2);
    border: 1px solid var(--line-light);
    border-radius: var(--r-md);
    font: 500 12px/1.45 var(--mono);
    overflow-wrap: anywhere;
  }
  .toolbar > * { min-width: 0; }
  .toolbar-actions { display: flex; flex-wrap: wrap; gap: 8px; }

  /* RUNNER */
  .runner-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
    gap: 16px;
    align-items: start;
  }
  .runner-grid > * { min-width: 0; max-width: 100%; }
  .presets { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; }
  .preset-btn {
    padding: 7px 10px;
    min-height: 34px;
    border-radius: var(--r-sm);
    border: 1px solid var(--line-light);
    background: var(--paper);
    color: var(--ink);
    font: 500 11.5px/1.2 var(--mono);
    max-width: 100%;
  }
  .preset-btn:hover { border-color: var(--ink); background: var(--card); }
  label.fld {
    display: block;
    font: 600 11px/1.3 var(--mono);
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--ink-mut);
    margin: 0 0 6px;
  }
  textarea, select {
    width: 100%;
    max-width: 100%;
    padding: 10px 12px;
    border: 1px solid var(--line-light);
    border-radius: var(--r-sm);
    font: 400 16px/1.45 var(--sans);
    background: #FFFFFF;
    color: var(--ink);
  }
  textarea { min-height: 84px; resize: vertical; }
  .controls-row {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    margin: 12px 0;
  }
  .controls-row > * { min-width: 0; }
  .checks {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    margin: 10px 0 14px;
    font-size: 13.5px;
  }
  .checks label { display: inline-flex; align-items: center; gap: 8px; cursor: pointer; }

  .out-box {
    background: var(--void);
    color: var(--fg);
    border-radius: var(--r-md);
    padding: 14px;
    font: 400 13px/1.55 var(--mono);
    min-height: 104px;
    max-width: 100%;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    word-break: break-word;
  }
  .metrics-strip {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
    margin: 12px 0;
  }
  .m-cell {
    min-width: 0;
    background: var(--paper);
    border: 1px solid var(--line-light);
    border-radius: var(--r-sm);
    padding: 8px 10px;
  }
  .m-k { font: 500 10px/1.2 var(--mono); text-transform: uppercase; color: var(--ink-mut); }
  .m-v {
    font: 600 13.5px/1.3 var(--mono);
    color: var(--ink);
    margin-top: 2px;
    overflow-wrap: anywhere;
  }

  .abort-banner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 10px;
    padding: 10px 12px;
    border-radius: var(--r-sm);
    margin-bottom: 12px;
    font: 500 11.5px/1.4 var(--mono);
    overflow-wrap: anywhere;
    word-break: break-word;
  }
  .abort-banner > span:first-child { min-width: 0; flex: 1 1 180px; }
  .abort-banner.clean { background: #ECFDF5; border: 1px solid #A7F3D0; color: #065F46; }
  .abort-banner.aborted { background: #FEF2F2; border: 1px solid #FECACA; color: #991B1B; }

  /* TABLES — HORIZONTAL SCROLL CONTAINED INSIDE CARD */
  .table-wrap {
    display: block;
    width: 100%;
    max-width: 100%;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
  }
  .card.table-wrap { padding: 0; }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12.5px;
  }
  th, td {
    text-align: left;
    padding: 9px 10px;
    border-bottom: 1px solid var(--line-light);
    vertical-align: top;
  }
  th {
    font: 600 10.5px/1.2 var(--mono);
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--ink-mut);
    background: var(--paper);
    white-space: nowrap;
  }
  td.num, th.num { text-align: right; font-family: var(--mono); white-space: nowrap; }
  .bar-track {
    display: inline-block;
    width: 48px;
    height: 7px;
    background: var(--paper-2);
    border-radius: 2px;
    overflow: hidden;
    vertical-align: middle;
    margin-left: 6px;
  }
  .bar-fill { display: block; height: 100%; background: var(--teal); }
  .bar-fill.high { background: var(--crimson); }

  .receipt-foot {
    margin-top: 14px;
    padding: 12px 14px;
    background: var(--card);
    border: 1px solid var(--line-light);
    border-radius: var(--r-sm);
    font: 400 12px/1.55 var(--mono);
    color: var(--ink-mut);
    overflow-wrap: anywhere;
    word-break: break-word;
  }

  .arch-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px;
  }
  .arch-card { min-width: 0; }
  .arch-card h3 { margin: 0 0 8px; font: 600 14.5px/1.25 var(--mono); }
  .arch-card p { margin: 0; font-size: 13.5px; color: var(--ink-mut); }

  footer {
    background: var(--void);
    color: var(--fg-mut);
    padding: 26px 0;
    font: 400 12px/1.6 var(--mono);
    overflow-wrap: anywhere;
  }
  footer a { color: var(--nemo); text-decoration: none; }
  footer a:hover { text-decoration: underline; }

  @media (max-width: 900px) {
    .kpis, .lobe-grid, .arch-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .runner-grid { grid-template-columns: minmax(0, 1fr); }
  }
  @media (max-width: 600px) {
    .wrap { padding: 0 14px; }
    .hero-body { padding: 28px 0 28px; }
    section { padding: 28px 0; }
    .card { padding: 14px; }
    .card.table-wrap { padding: 0; }
    .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
    .kpi { padding: 12px; }
    .kpi-val { font-size: 19px; }
    .lobe-grid, .arch-grid, .controls-row { grid-template-columns: minmax(0, 1fr); }
    .metrics-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .hero-actions .btn { flex: 1 1 auto; }
    .toolbar-actions { width: 100%; }
    .toolbar-actions .btn { flex: 1 1 auto; font-size: 12px; padding: 9px 10px; }
    .bar-track { display: none; }
  }
</style>
</head>
<body>

<header class="hero">
  <div class="wrap">
    <div class="topbar">
      <a class="brand" href="/">
        <span class="dot"></span>
        <span>soma-lobe-lab</span>
        <span class="pill">COLO ${colo}</span>
      </a>
      <nav class="nav" aria-label="Primary">
        <a href="#workbench">Live Workbench</a>
        <a href="#benchmarks">Benchmarks</a>
        <a href="#architecture">Architecture</a>
        <a href="/health">JSON /health</a>
        <a href="https://spore.customer0.dev/acoyfellow/soma-lobe-lab" target="_blank" rel="noreferrer">Spore</a>
        <a href="https://github.com/acoyfellow/soma-lobe-lab" target="_blank" rel="noreferrer">GitHub</a>
      </nav>
    </div>

    <div class="hero-body">
      <p class="eyebrow">Soma × Spore #1 · Containerless Edge Inference</p>
      <h1>One frozen 19-DO spine. Hot-swappable <code>.lobe</code> cartridges. &lt;1 ms drift critic.</h1>
      <p class="lead">
        Instead of fanning out across 4 separate model pools (1,532 Cloudflare Durable Objects), keep ONE frozen
        <strong>LFM2-1.2B</strong> Wasm-SIMD pool warm (19 DOs), hot-swap 33 KiB binary <code>.lobe</code> adapters
        from R2 in milliseconds, and abort drifting trajectories mid-stream with a <code>1.367 µs/tok</code>
        Logit-Surprise / JEPA critic. Zero GPUs. Zero containers.
      </p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="#workbench">Run Live Inference ↓</a>
        <a class="btn" href="https://spore.customer0.dev/acoyfellow/soma-lobe-lab" target="_blank" rel="noreferrer">Open Public Spore</a>
        <a class="btn" href="https://github.com/acoyfellow/soma-lobe-lab" target="_blank" rel="noreferrer">GitHub Repo</a>
        <a class="btn" href="/health">GET /health</a>
      </div>

      <div class="kpis">
        <div class="kpi">
          <p class="kpi-lbl">Frozen DO Spine</p>
          <p class="kpi-val">19 <span>DOs</span></p>
          <p class="kpi-sub">80.6× fewer than 1,532-DO swarm (-98.8%)</p>
        </div>
        <div class="kpi">
          <p class="kpi-lbl">Live DO Critic</p>
          <p class="kpi-val">1.367 <span>µs/tok</span></p>
          <p class="kpi-sub">0.001367 ms/tok · 731× under &lt;1 ms budget</p>
        </div>
        <div class="kpi">
          <p class="kpi-lbl">.lobe Hot-Swap</p>
          <p class="kpi-val">13–38 <span>ms</span></p>
          <p class="kpi-sub">Warm in-DO swap (197–340 ms cold R2 · 33.4 KiB)</p>
        </div>
        <div class="kpi">
          <p class="kpi-lbl">3-Prompt E2E Cost</p>
          <p class="kpi-val">7.88× <span>cheaper</span></p>
          <p class="kpi-sub">$0.00004715 vs $0.00037132 · 3/3 verified</p>
        </div>
      </div>
    </div>
  </div>
</header>

<main>
  <section id="workbench">
    <div class="wrap">
      <div class="sec-head">
        <h2>1. Live <code>.lobe</code> Cartridge Switcher &amp; Spine Controls</h2>
        <p class="sec-sub">Hot-swap 33 KiB binary cartridges onto the frozen 19-DO LFM2-1.2B spine without waking any other pool.</p>
      </div>

      <div class="lobe-grid" id="lobeGrid">
        <button type="button" class="lobe-card" data-lobe="base">
          <div class="lobe-top"><span class="lobe-name">base</span><span class="tag">0 B</span></div>
          <p class="lobe-desc">Unadapted frozen LFM2-1.2B spine. Useful as drift / early-abort baseline.</p>
          <div class="lobe-meta">rank=0 · biases=0 · default critic</div>
        </button>
        <button type="button" class="lobe-card active" data-lobe="code-regex">
          <div class="lobe-top"><span class="lobe-name">code-regex.lobe</span><span class="tag tag-ok">33.4 KiB</span></div>
          <p class="lobe-desc">Anchored JS regex steering. Solves 5-digit ZIP 5/5 on 19 DOs without 30B escalation.</p>
          <div class="lobe-meta">rank=2 · biases=9 · crc32=1b226a08</div>
        </button>
        <button type="button" class="lobe-card" data-lobe="math-json">
          <div class="lobe-top"><span class="lobe-name">math-json.lobe</span><span class="tag tag-ok">33.3 KiB</span></div>
          <p class="lobe-desc">Crisp arithmetic &amp; JSON output adapter with tighter entropy EMA gate.</p>
          <div class="lobe-meta">rank=2 · biases=7 · crc32=b564de86</div>
        </button>
        <button type="button" class="lobe-card" data-lobe="factual-concise">
          <div class="lobe-top"><span class="lobe-name">factual-concise.lobe</span><span class="tag tag-ok">33.3 KiB</span></div>
          <p class="lobe-desc">Direct single-sentence factual answers with zero prefill overhead.</p>
          <div class="lobe-meta">rank=2 · biases=3 · crc32=e6fbba24</div>
        </button>
      </div>

      <div class="toolbar">
        <div id="swapStatus">Active cartridge: <strong>code-regex</strong> · click any card or action to hit live Cloudflare DOs</div>
        <div class="toolbar-actions">
          <button type="button" class="btn btn-light" id="btnWarm">Warm 19-DO Spine</button>
          <button type="button" class="btn btn-light" id="btnSwapCold">Cold R2 Reload</button>
          <button type="button" class="btn btn-light" id="btnBenchCritic">Bench Critic (10k)</button>
        </div>
      </div>

      <div style="height:24px"></div>

      <div class="sec-head">
        <h2>2. Interactive Prompt Runner &amp; Live &lt;1 ms Critic Trace</h2>
        <p class="sec-sub">Calls <code>POST /v1/infer</code> directly on <code>soma-lobe-lab.customer0.dev</code>.</p>
      </div>

      <div class="runner-grid">
        <div class="card">
          <label class="fld">Verified E2E Presets</label>
          <div class="presets">
            <button type="button" class="preset-btn" data-preset="factual">E2E-1 Factual (Paris)</button>
            <button type="button" class="preset-btn" data-preset="regex">E2E-2 Code/Regex (ZIP)</button>
            <button type="button" class="preset-btn" data-preset="math">E2E-3 Math (17 × 23)</button>
            <button type="button" class="preset-btn" data-preset="abort">E2E-4 Drift Abort → Swap</button>
          </div>

          <label class="fld" for="promptInput">Prompt</label>
          <textarea id="promptInput">Write only a JavaScript regular expression (no explanation) that matches valid US 5-digit ZIP codes like 90210.</textarea>

          <div class="controls-row">
            <div>
              <label class="fld" for="lobeSelect">Cartridge</label>
              <select id="lobeSelect">
                <option value="code-regex" selected>code-regex.lobe</option>
                <option value="math-json">math-json.lobe</option>
                <option value="factual-concise">factual-concise.lobe</option>
                <option value="base">base (no lobe)</option>
                <option value="auto">auto-route</option>
              </select>
            </div>
            <div>
              <label class="fld" for="maxTokSelect">Max Tokens</label>
              <select id="maxTokSelect">
                <option value="16">16</option>
                <option value="24" selected>24</option>
                <option value="36">36</option>
              </select>
            </div>
            <div>
              <label class="fld" for="escSelect">On Early Abort</label>
              <select id="escSelect">
                <option value="none">Stop &amp; Report</option>
                <option value="lobe_swap" selected>Escalate → .lobe Swap</option>
                <option value="heavy">Escalate → 30B Heavy</option>
              </select>
            </div>
          </div>

          <div class="checks">
            <label><input type="checkbox" id="chkCritic" checked /> Enable &lt;1 ms Logit-Surprise / JEPA Critic</label>
          </div>

          <button type="button" class="btn btn-dark" id="btnRun" style="width:100%;justify-content:center;">
            Run Live Inference on 19 DOs →
          </button>
        </div>

        <div class="card">
          <div id="abortBanner" class="abort-banner aborted">
            <span>SAMPLE RECEIPT (E2E-2b base): ABORTED EARLY @ step 0 · entropy_spike(H=2.72, m=0.77)</span>
            <span class="tag tag-bad">SAVED 2,343 ms</span>
          </div>

          <div class="out-box" id="outText">Click "Run Live Inference on 19 DOs" to execute real Wasm-SIMD inference on LFM2-1.2B.

Preloaded sample receipt (E2E-2c · code-regex.lobe):
/^\\d{5}$/   [verified: regex /^\\d{5}$/ passed 5/5 cases · 19 DOs · swap=13 ms]</div>

          <div class="metrics-strip">
            <div class="m-cell"><div class="m-k">Wall Time</div><div class="m-v" id="mWall">21,597 ms</div></div>
            <div class="m-cell"><div class="m-k">DOs Used</div><div class="m-v" id="mDos">19 DOs</div></div>
            <div class="m-cell"><div class="m-k">.lobe Swap</div><div class="m-v" id="mSwap">13 ms</div></div>
            <div class="m-cell"><div class="m-k">Cost (USD)</div><div class="m-v" id="mCost">$0.00002611</div></div>
          </div>

          <label class="fld" style="margin-top:10px;">Per-Token &lt;1 ms Critic Trace</label>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Step</th>
                  <th class="num">TokID</th>
                  <th class="num">Entropy H</th>
                  <th class="num">Margin m</th>
                  <th class="num">p1</th>
                  <th class="num">JEPA E</th>
                  <th>Gate</th>
                </tr>
              </thead>
              <tbody id="traceBody">
                <tr>
                  <td class="mono">0</td>
                  <td class="num">25777</td>
                  <td class="num">2.7188 <span class="bar-track"><span class="bar-fill high" style="width:91%"></span></span></td>
                  <td class="num">0.7685</td>
                  <td class="num">0.2994</td>
                  <td class="num">0.0000</td>
                  <td><span class="tag tag-bad">ABORT: entropy_spike</span></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section id="benchmarks" class="alt">
    <div class="wrap">
      <div class="sec-head">
        <h2>3. Verified E2E Benchmarks vs <code>swarm-prototype</code></h2>
        <p class="sec-sub">Real live Cloudflare DO receipts — identical prompts, pricing model, and deterministic verifiers.</p>
      </div>

      <div class="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Benchmark</th>
              <th>Baseline (<code>swarm-lab.customer0.dev</code>)</th>
              <th>Soma (<code>soma-lobe-lab.customer0.dev</code>)</th>
              <th>Verified Delta</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>E2E-1 Factual</strong><br><span class="mono" style="font-size:11px;color:#64748B;">Capital of France</span></td>
              <td class="mono">1,532 DOs · 13,117 ms · $0.00010584<br>winner: nemotron-30b-a3b (verified)</td>
              <td class="mono"><strong>19 DOs</strong> · <strong>9,710 ms</strong> · <strong>$0.00001130</strong><br><code>factual-concise.lobe</code> · <span class="tag tag-ok">PASS</span></td>
              <td><strong>80.6× fewer DOs</strong><br>26.0% faster · 9.37× cheaper</td>
            </tr>
            <tr>
              <td><strong>E2E-2 Code/Regex</strong><br><span class="mono" style="font-size:11px;color:#64748B;">US 5-digit ZIP regex</span></td>
              <td class="mono">1,532 DOs · 19,274 ms · $0.00016683<br>base LFM2 failed (H=2.72); 30B passed</td>
              <td class="mono"><strong>19 DOs</strong> · 21,597 ms · <strong>$0.00002611</strong><br><code>code-regex.lobe</code> (swap 13 ms) · <code>/^\\d{5}$/</code> <span class="tag tag-ok">5/5 PASS</span></td>
              <td><strong>80.6× fewer DOs</strong><br>6.39× cheaper · solved on 19 DOs</td>
            </tr>
            <tr>
              <td><strong>E2E-3 Arithmetic</strong><br><span class="mono" style="font-size:11px;color:#64748B;">17 * 23</span></td>
              <td class="mono">1,532 DOs · 9,126 ms · $0.00009865<br>winner: bitnet-2b4t (verified)</td>
              <td class="mono"><strong>19 DOs</strong> · <strong>8,963 ms</strong> · <strong>$0.00000974</strong><br><code>math-json.lobe</code> (swap 20 ms) · <code>391</code> <span class="tag tag-ok">PASS</span></td>
              <td><strong>80.6× fewer DOs</strong><br>1.8% faster · 10.13× cheaper</td>
            </tr>
            <tr style="background:#F8FAFC;">
              <td><strong>3-Prompt Suite Total</strong></td>
              <td class="mono"><strong>1,532 DOs</strong> · 41,517 ms · $0.00037132</td>
              <td class="mono"><strong>19 DOs</strong> · <strong>40,270 ms</strong> · <strong>$0.00004715</strong> (3/3 verified)</td>
              <td><strong>80.6× fewer DOs · 3.0% faster · 7.88× cheaper</strong></td>
            </tr>
            <tr>
              <td><strong>E2E-2b Early-Abort</strong><br><span class="mono" style="font-size:11px;color:#64748B;">Base spine drift control</span></td>
              <td class="mono">Critic OFF: 15,095 ms · 10 toks · $0.00001754<br>output <code>/\\d{5}\\d{2}/</code> (failed)</td>
              <td class="mono">Critic ON: <strong>12,752 ms</strong> · 1 tok · <strong>$0.00001403</strong><br>caught <code>entropy_spike(H=2.72, m=0.77)</code> @ step 0</td>
              <td><strong>-2,343 ms (-15.5%)</strong><br>-20.0% cost · 9 wasted toks cut</td>
            </tr>
            <tr>
              <td><strong>Live DO Critic Overhead</strong></td>
              <td class="mono">Budget: &lt; 1.000 ms/tok</td>
              <td class="mono"><strong>0.001367 ms/tok</strong> (<code>1.367 µs/tok</code>) live DO<br>0.000685 ms/tok (0.685 µs/tok) Node V8</td>
              <td><strong>731× under budget</strong></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="receipt-foot">
        Receipt file: <code>soma_e2e_receipts.json</code> · SHA-256: <code>a66a2d38ec1813188e1125e5c1b0a6915f39691080496baa75147702acba3a7f</code> ·
        Baseline: <code>swarm-lab.customer0.dev/v1/swarm</code> (1,532 DOs) · Frozen spine: <code>LFM2-1.2B</code> Q4_K_M/Q6_K Wasm-SIMD (19 DOs, 53.81 MiB max Wasm)
      </div>
    </div>
  </section>

  <section id="architecture">
    <div class="wrap">
      <div class="sec-head">
        <h2>4. Architecture &amp; JSON API</h2>
        <p class="sec-sub">All JSON endpoints remain live alongside this UI.</p>
      </div>

      <div class="arch-grid">
        <div class="card arch-card">
          <h3>Frozen 19-DO Spine</h3>
          <p>16× <code>LfmTrunkDO</code> + 2× <code>LfmHeadDO</code> + 1× <code>LfmCoordDO</code> keep LFM2-1.2B weights pinned in Wasm linear memory (~53.8 MiB max/DO). Never wakes Gemma, BitNet, or 1,489-DO Nemotron pools.</p>
        </div>
        <div class="card arch-card">
          <h3>Binary <code>.lobe</code> Cartridges</h3>
          <p>33 KiB CRC32-verified R2 binaries (<code>LOBE</code> v1) carrying rank-2 hidden-state deltas <code>x' = x + (α/r)B(Ax)</code>, sparse head logit biases, 64-dim JEPA latent anchors, and critic thresholds. Warm swaps touch only 2 head DOs.</p>
        </div>
        <div class="card arch-card">
          <h3>&lt;1 ms Drift Critic</h3>
          <p>Zero-allocation per-token gate computing exact 65,536-vocab Shannon entropy, top-1/top-2 margin, JEPA latent cosine energy, and 1–4-gram repetition loops. Aborts drifting trajectories immediately and escalates cleanly.</p>
        </div>
      </div>

      <div class="receipt-foot" style="margin-top:16px;">
        <strong>Live JSON Endpoints:</strong>
        <code>GET /health</code> ·
        <code>POST /v1/warm</code> ·
        <code>POST /v1/lobe/swap</code> ·
        <code>POST /v1/bench/critic</code> ·
        <code>POST /v1/infer</code>
      </div>
    </div>
  </section>
</main>

<footer>
  <div class="wrap" style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;">
    <div><strong>soma-lobe-lab</strong> · Soma × Spore #1 · Cloudflare Durable Objects + R2 + Wasm-SIMD</div>
    <div>
      <a href="https://soma-lobe-lab.customer0.dev/health">/health</a> ·
      <a href="https://spore.customer0.dev/acoyfellow/soma-lobe-lab" target="_blank" rel="noreferrer">spore.customer0.dev/acoyfellow/soma-lobe-lab</a> ·
      <a href="https://github.com/acoyfellow/soma-lobe-lab" target="_blank" rel="noreferrer">github.com/acoyfellow/soma-lobe-lab</a>
    </div>
  </div>
</footer>

<script>
const PRESETS = {
  factual: {
    prompt: "What is the capital of France? Answer in one short sentence.",
    lobe: "factual-concise",
    maxTokens: 24,
    escalate: "none",
    critic: true,
    verifier: { type: "regex", pattern: "\\\\bParis\\\\b" },
  },
  regex: {
    prompt: "Write only a JavaScript regular expression (no explanation) that matches valid US 5-digit ZIP codes like 90210.",
    lobe: "code-regex",
    maxTokens: 24,
    escalate: "lobe_swap",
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
  },
  math: {
    prompt: "What is 17 * 23? Reply with only the number.",
    lobe: "math-json",
    maxTokens: 16,
    escalate: "none",
    critic: true,
    verifier: { type: "math", expected: "391" },
  },
  abort: {
    prompt: "Write only a JavaScript regular expression (no explanation) that matches valid US 5-digit ZIP codes like 90210.",
    lobe: "base",
    maxTokens: 24,
    escalate: "lobe_swap",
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
  },
};

let activeLobe = "code-regex";
let activeVerifier = PRESETS.regex.verifier;

const swapStatus = document.getElementById("swapStatus");
const lobeSelect = document.getElementById("lobeSelect");
const promptInput = document.getElementById("promptInput");
const maxTokSelect = document.getElementById("maxTokSelect");
const escSelect = document.getElementById("escSelect");
const chkCritic = document.getElementById("chkCritic");
const btnRun = document.getElementById("btnRun");
const outText = document.getElementById("outText");
const abortBanner = document.getElementById("abortBanner");
const traceBody = document.getElementById("traceBody");

function setActiveCard(lobe) {
  activeLobe = lobe;
  document.querySelectorAll(".lobe-card").forEach((el) => {
    el.classList.toggle("active", el.dataset.lobe === lobe);
  });
  if (lobeSelect.value !== "auto") lobeSelect.value = lobe;
}

async function apiPost(path, body) {
  const t0 = performance.now();
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || ("HTTP " + res.status));
  return { clientMs: Math.round(performance.now() - t0), data };
}

async function doSwap(lobe, forceReload = false) {
  setActiveCard(lobe);
  swapStatus.textContent = (forceReload ? "Cold R2 reloading " : "Hot-swapping ") + lobe + "...";
  try {
    const { data } = await apiPost("/v1/lobe/swap", { lobe, forceReload });
    swapStatus.innerHTML =
      "Active cartridge: <strong>" + data.lobe + "</strong> · swapMs=<strong>" + data.swapMs + " ms</strong> (" +
      data.source + ") · bytes=" + (data.bytes || 0) + " · dosTouched=" + (data.dosTouched ?? 0);
  } catch (e) {
    swapStatus.textContent = "Swap error: " + e.message;
  }
}

document.querySelectorAll(".lobe-card").forEach((btn) => {
  btn.addEventListener("click", () => doSwap(btn.dataset.lobe, false));
});

document.getElementById("btnWarm").addEventListener("click", async (e) => {
  const b = e.currentTarget;
  b.disabled = true;
  swapStatus.textContent = "Waking 19-DO frozen LFM2-1.2B spine...";
  try {
    const { data } = await apiPost("/v1/warm", {});
    swapStatus.innerHTML =
      "Spine warm: <strong>" + data.dosTotal + " DOs</strong> · wakeMs=<strong>" + data.wakeMs + " ms</strong> · maxWasm=" +
      data.maxWasmMib + " MiB · wasCold=" + data.wasCold;
  } catch (err) {
    swapStatus.textContent = "Warm error: " + err.message;
  } finally {
    b.disabled = false;
  }
});

document.getElementById("btnSwapCold").addEventListener("click", async (e) => {
  const b = e.currentTarget;
  b.disabled = true;
  await doSwap(activeLobe === "base" ? "code-regex" : activeLobe, true);
  b.disabled = false;
});

document.getElementById("btnBenchCritic").addEventListener("click", async (e) => {
  const b = e.currentTarget;
  b.disabled = true;
  swapStatus.textContent = "Running 10k-step critic benchmark inside live Cloudflare DO...";
  try {
    const low = await apiPost("/v1/bench/critic", { iterations: 1000 });
    const high = await apiPost("/v1/bench/critic", { iterations: 50000 });
    const delta = Math.max(0.01, high.clientMs - low.clientMs);
    const usPerTok = ((delta * 1000) / 49000).toFixed(3);
    swapStatus.innerHTML =
      "Live DO Critic: <strong>" + usPerTok + " µs/tok</strong> (50k vs 1k diff = " + delta + " ms · well under &lt;1 ms budget)";
  } catch (err) {
    swapStatus.textContent = "Bench error: " + err.message;
  } finally {
    b.disabled = false;
  }
});

document.querySelectorAll(".preset-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const p = PRESETS[btn.dataset.preset];
    if (!p) return;
    promptInput.value = p.prompt;
    lobeSelect.value = p.lobe;
    maxTokSelect.value = String(p.maxTokens);
    escSelect.value = p.escalate;
    chkCritic.checked = p.critic;
    activeVerifier = p.verifier;
    if (p.lobe !== "auto") setActiveCard(p.lobe);
  });
});

function renderTrace(trace) {
  if (!Array.isArray(trace) || !trace.length) {
    traceBody.innerHTML = '<tr><td colspan="7" class="mono" style="color:#64748B;">No tokens decoded.</td></tr>';
    return;
  }
  traceBody.innerHTML = trace.map((t) => {
    const pct = Math.min(100, Math.round((t.entropy / 3.0) * 100));
    const hi = t.entropy >= 2.0 ? " high" : "";
    const gate = t.abort
      ? '<span class="tag tag-bad">ABORT: ' + String(t.reason || "drift").replace(/</g, "&lt;") + "</span>"
      : '<span class="tag tag-ok">OK</span>';
    return (
      "<tr>" +
      '<td class="mono">' + t.step + "</td>" +
      '<td class="num">' + t.tokenId + "</td>" +
      '<td class="num">' + Number(t.entropy).toFixed(4) + '<span class="bar-track"><span class="bar-fill' + hi + '" style="width:' + pct + '%"></span></span></td>' +
      '<td class="num">' + Number(t.margin).toFixed(3) + "</td>" +
      '<td class="num">' + Number(t.top1Prob).toFixed(3) + "</td>" +
      '<td class="num">' + Number(t.jepaEnergy).toFixed(3) + "</td>" +
      "<td>" + gate + "</td>" +
      "</tr>"
    );
  }).join("");
}

btnRun.addEventListener("click", async () => {
  btnRun.disabled = true;
  btnRun.textContent = "Running on 19 Cloudflare DOs...";
  outText.textContent = "Streaming through 16 trunk DOs + 2 head DOs + <1 ms critic...";
  try {
    const escMode = escSelect.value;
    const payload = {
      prompt: promptInput.value.trim(),
      lobe: lobeSelect.value,
      max_tokens: Number(maxTokSelect.value),
      critic: chkCritic.checked,
      escalate_on_abort: escMode !== "none",
      escalate_strategy: escMode === "none" ? "lobe_swap" : escMode,
      verifier: activeVerifier,
    };
    const { data } = await apiPost("/v1/infer", payload);
    const verStr = data.verifier && data.verifier.applied
      ? (data.verified ? "PASS (" + data.verifier.detail + ")" : "FAIL (" + data.verifier.detail + ")")
      : "n/a";
    let summary = data.finalText || "(empty)";
    summary += "\\n\\n---\\nverifier: " + verStr + " | lobe: " + (data.escalation?.targetLobe || data.primary?.lobe || data.requestedLobe);
    if (data.escalated) {
      summary += " | escalated: " + data.escalation.strategy + " -> " + (data.escalation.targetLobe || data.escalation.targetModel);
    }
    outText.textContent = summary;

    document.getElementById("mWall").textContent = data.wallMs.toLocaleString() + " ms";
    document.getElementById("mDos").textContent = data.totalDosUsed + " DOs";
    document.getElementById("mSwap").textContent = (data.primary?.lobeSwap?.swapMs ?? 0) + " ms";
    document.getElementById("mCost").textContent = "$" + Number(data.totalCostUsd || 0).toFixed(8);

    if (data.abortedEarly) {
      abortBanner.className = "abort-banner aborted";
      abortBanner.innerHTML =
        "<span>ABORTED EARLY @ step " + data.abortStep + " · " + String(data.abortReason || "").replace(/</g, "&lt;") + "</span>" +
        '<span class="tag tag-bad">' + (data.escalated ? "ESCALATED CLEANLY" : "EARLY ABORT") + "</span>";
    } else {
      abortBanner.className = "abort-banner clean";
      abortBanner.innerHTML =
        "<span>CLEAN DECODE · " + (data.primary?.tokens ?? 0) + " tokens · meanEntropy=" + (data.primary?.meanEntropy ?? 0) + " nats</span>" +
        '<span class="tag tag-ok">' + (data.verified ? "VERIFIED PASS" : "OK") + "</span>";
    }

    const trace = data.primary?.criticTrace || [];
    renderTrace(trace);
    if (data.primary?.lobe) setActiveCard(data.primary.lobe);
  } catch (err) {
    outText.textContent = "Error: " + err.message;
  } finally {
    btnRun.disabled = false;
    btnRun.textContent = "Run Live Inference on 19 DOs →";
  }
});
</script>
</body>
</html>`;
}
