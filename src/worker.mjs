export {
  LfmTrunk0DO, LfmTrunk1DO, LfmTrunk2DO, LfmTrunk3DO,
  LfmTrunk4DO, LfmTrunk5DO, LfmTrunk6DO, LfmTrunk7DO,
  LfmTrunk8DO, LfmTrunk9DO, LfmTrunk10DO, LfmTrunk11DO,
  LfmTrunk12DO, LfmTrunk13DO, LfmTrunk14DO, LfmTrunk15DO,
  LfmHead0DO, LfmHead1DO,
  LfmCoordDO,
} from "./spine_lfm2.mjs";

import { runDeterministicCheck } from "./verifier.mjs";
import { renderDemoHtml } from "./ui.mjs";

const NEMO_URL = "https://nemo-lab.customer0.dev";

// Identical $/1M token pricing as swarm-prototype for apples-to-apples receipts
const COST_PER_1M_TOK = {
  "lfm2-1.2b": 0.3897,
  "nemotron-30b-a3b": 1.9802,
};

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,OPTIONS",
  "access-control-allow-headers": "content-type",
};

function calcCostUsd(modelKey, promptTokens, genTokens) {
  const rate = COST_PER_1M_TOK[modelKey] ?? 0.3897;
  return +((((promptTokens || 0) + (genTokens || 0)) / 1_000_000) * rate).toFixed(8);
}

function autoRouteLobe(prompt) {
  const p = (prompt || "").toLowerCase();
  if (/regex|regular expression|pattern|javascript|code|function|sql|zip code/.test(p)) {
    return "code-regex";
  }
  if (/json|\d+\s*[\*\+\-\/]\s*\d+|calculate|sum|product|number|math|arithmetic/.test(p)) {
    return "math-json";
  }
  return "factual-concise";
}

async function escalateToHeavy(prompt, maxTokens = 32, timeoutMs = 45000) {
  const t0 = performance.now();
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await fetch(`${NEMO_URL}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        prompt,
        max_tokens: Math.min(maxTokens, 48),
        temperature: 0,
        spec: true,
        pair: true,
        rpcSession: true,
      }),
      signal: ac.signal,
    });
    if (!res.ok) throw new Error(`nemo-lab HTTP ${res.status}`);
    const reader = res.body.getReader();
    const td = new TextDecoder();
    let buf = "", text = "", promptTokens = 0, genTokens = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += td.decode(value, { stream: true });
      let nl;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line) continue;
        let ev;
        try { ev = JSON.parse(line); } catch { continue; }
        if (ev.type === "prompt") promptTokens = ev.tokens || 0;
        else if (ev.type === "token") { text += ev.text || ""; genTokens++; }
      }
    }
    const cleanText = text.replace(/^<think>[\s\S]*?<\/think>\s*/i, "").trim();
    return {
      model: "nemotron-30b-a3b",
      status: "ok",
      text: cleanText,
      tokens: genTokens,
      promptTokens,
      latencyMs: Math.round(performance.now() - t0),
      dosUsed: 1489,
      costUsd: calcCostUsd("nemotron-30b-a3b", promptTokens, genTokens),
    };
  } catch (e) {
    return {
      model: "nemotron-30b-a3b",
      status: "error",
      error: String(e?.message || e),
      text: "",
      tokens: 0,
      promptTokens: 0,
      latencyMs: Math.round(performance.now() - t0),
      dosUsed: 1489,
      costUsd: 0,
    };
  } finally {
    clearTimeout(timer);
  }
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    const url = new URL(request.url);
    const colo = request.cf?.colo || "EDGE";
    const coord = env.LFM_COORD.get(env.LFM_COORD.idFromName("coord-0"));

    if (url.pathname === "/" && url.searchParams.get("format") !== "json") {
      return new Response(renderDemoHtml(colo), {
        headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" },
      });
    }

    if (url.pathname === "/" || url.pathname === "/health") {
      return Response.json({
        service: "soma-lobe-lab",
        architecture: "Soma x Spore #1: Frozen 19-DO Spine + Hot-Swappable .lobe Cartridges + <1ms Logit-Surprise/JEPA Critic",
        colo,
        frozenSpine: { model: "lfm2-1.2b", dosTotal: 19, quant: "Q4_K_M / Q6_K" },
        baselineComparison: { service: "swarm-lab.customer0.dev", dosTotal: 1532, doReductionX: 80.6 },
        availableLobes: ["base", "code-regex", "math-json", "factual-concise"],
        endpoints: [
          "GET /health",
          "POST /v1/warm",
          "POST /v1/lobe/swap",
          "POST /v1/bench/critic",
          "POST /v1/infer",
        ],
      }, { headers: CORS });
    }

    if (url.pathname === "/v1/warm" && request.method === "POST") {
      const res = await coord.wakeAll();
      return Response.json({ colo, ...res }, { headers: CORS });
    }

    if (url.pathname === "/v1/lobe/swap" && request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      const lobe = String(body.lobe || "base");
      const forceReload = Boolean(body.forceReload);
      const res = await coord.swapLobe(lobe, { forceReload });
      return Response.json({ colo, ...res }, { headers: CORS });
    }

    if (url.pathname === "/v1/bench/critic" && request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      const iterations = Number(body.iterations ?? 10000);
      const res = await coord.benchCritic(iterations);
      return Response.json({ colo, ...res }, { headers: CORS });
    }

    if (url.pathname === "/v1/infer" && request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      const prompt = String(body.prompt || "").trim();
      if (!prompt) return Response.json({ error: "prompt is required" }, { status: 400, headers: CORS });

      const maxTokens = Math.max(4, Math.min(Number(body.max_tokens ?? 36), 128));
      const requestedLobe = body.lobe === "auto" || !body.lobe ? autoRouteLobe(prompt) : String(body.lobe);
      const criticEnabled = body.critic !== false;
      const criticConfig = body.critic_config || {};
      const forceReloadLobe = Boolean(body.force_reload_lobe);
      const escalateOnAbort = Boolean(body.escalate_on_abort);
      const escalateStrategy = body.escalate_strategy || "lobe_swap";
      const verifierSpec = body.verifier || null;

      const t0 = performance.now();
      const primary = await coord.generate(prompt, {
        maxTokens,
        lobe: requestedLobe,
        forceReloadLobe,
        critic: criticEnabled,
        criticConfig,
      });
      primary.costUsd = calcCostUsd("lfm2-1.2b", primary.promptTokens, primary.tokens);

      let escalation = null;
      let finalRun = primary;

      if (primary.abortedEarly && escalateOnAbort) {
        if (escalateStrategy === "lobe_swap" && requestedLobe === "base") {
          const targetLobe = autoRouteLobe(prompt);
          const retry = await coord.generate(prompt, {
            maxTokens,
            lobe: targetLobe,
            critic: criticEnabled,
            criticConfig,
          });
          retry.costUsd = calcCostUsd("lfm2-1.2b", retry.promptTokens, retry.tokens);
          escalation = { strategy: "lobe_swap", targetLobe, result: retry };
          finalRun = retry;
        } else {
          const heavy = await escalateToHeavy(prompt, maxTokens);
          escalation = { strategy: "heavy", targetModel: "nemotron-30b-a3b", result: heavy };
          finalRun = heavy;
        }
      }

      const wallMs = Math.round(performance.now() - t0);
      const totalCostUsd = +(
        (primary.costUsd || 0) + (escalation?.result?.costUsd || 0)
      ).toFixed(8);
      const totalDosUsed = escalation?.strategy === "heavy" ? 19 + 1489 : 19;
      const det = runDeterministicCheck(finalRun.text, verifierSpec);

      return Response.json({
        service: "soma-lobe-lab",
        colo,
        prompt,
        requestedLobe,
        wallMs,
        totalDosUsed,
        totalCostUsd,
        verified: det.applied ? det.passed : null,
        verifier: det,
        abortedEarly: primary.abortedEarly,
        abortStep: primary.abortStep,
        abortReason: primary.abortReason,
        escalated: escalation !== null,
        escalation,
        primary,
        finalText: finalRun.text,
      }, { headers: CORS });
    }

    return Response.json({ error: "not found" }, { status: 404, headers: CORS });
  },
};
