import fs from "fs/promises";
import { analyzeBatch } from "./news-analysis.mjs";

import { SOURCES } from "./sources.mjs";
import { readFeedMaybe, dedupe } from "./rss-utils.mjs";

// --------- ENV ----------
const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";
const USE_OPENAI = (process.env.NEWS_USE_OPENAI ?? "true").toLowerCase() === "true";
const SCORE_THRESHOLD = parseInt(process.env.NEWS_SCORE_MIN ?? "65", 10);
const MAX_ITEMS_TOTAL = parseInt(process.env.NEWS_MAX_ITEMS ?? "100", 10);
const MIN_PUBLISH_DEF = parseInt(process.env.NEWS_MIN_PUBLISH ?? "12", 10);
const OUTPUT_CAP_DEF = parseInt(process.env.NEWS_OUTPUT_CAP ?? "60", 10);
const PROFILE_DEFAULT = (process.env.NEWS_PROFILE || "balanced").toLowerCase();
const PROFILES_RAW = (process.env.NEWS_PROFILES || "").trim();
const PROFILES = (PROFILES_RAW ? PROFILES_RAW : PROFILE_DEFAULT)
  .split(",").map(s => s.trim().toLowerCase()).filter(Boolean);

// Nouvel ENV pour pilotage du fichier de sortie
//  - default  => écrit feed.json (et feed-balanced.json pour le profil balanced)
//  - preview  => écrit feed-preview.json (ou feed-<profile>-preview.json) sans toucher au flux global
const PUBLISH_TARGET = (process.env.NEWS_PUBLISH_TARGET || "default").toLowerCase();

// Option : override des poids (R,P,I,M), ex: "40,25,20,15"
const CUSTOM_WEIGHTS_RAW = (process.env.NEWS_CUSTOM_WEIGHTS || "").trim();

// --------- Labels/Descriptions/Keywords ----------
const LABELS = {
  research: process.env.NEWS_LABEL_RESEARCH || "Recherche",
  policy: process.env.NEWS_LABEL_POLICY || "Politiques",
  institution: process.env.NEWS_LABEL_INSTITUTION || "Institution",
  impact: process.env.NEWS_LABEL_IMPACT || "Impact",
};

const DESCS = {
  research: process.env.NEWS_DESC_RESEARCH || "articles/journaux, conférences, CFP, résultats scientifiques",
  policy: process.env.NEWS_DESC_POLICY || "lois, régulations, standards, cadres, gouvernance",
  institution: process.env.NEWS_DESC_INSTITUTION || "communiqués des grandes agences et autorités (UNESCO, OCDE, CNIL, ministères…)",
  impact: process.env.NEWS_DESC_IMPACT || "impact direct pour la classe/enseignants/universités/EdTech",
};

function splitKeys(s, fallback) {
  const base = (s && s.trim()) ? s : fallback;
  return base.split(",").map(x => x.trim()).filter(Boolean);
}

const KEYS = {
  research: splitKeys(process.env.NEWS_KEYS_RESEARCH,
    "arxiv,preprint,doi,journal,conference,proceedings,workshop,submission,cfp,acceptance,springer,wiley,nature,frontiers,acm,ieee"),
  policy: splitKeys(process.env.NEWS_KEYS_POLICY,
    "ai act,regulation,régulation,policy,politique,standard,framework,guidance,law,act,ordonnance,décret,ethics,ethical"),
  institution: splitKeys(process.env.NEWS_KEYS_INSTITUTION,
    "unesco,oecd,ocde,cnil,edps,ncsc,minist,commission,nsf,ukri,ies,european commission"),
  impact: splitKeys(process.env.NEWS_KEYS_IMPACT,
    "school,education,teacher,enseignant,k-12,universit,student,pupil,mooc,classroom,edtech"),
};

function mkRegex(keys) {
  const escaped = keys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp("(" + escaped.join("|") + ")", "i");
}
const RX = {
  research: mkRegex(KEYS.research),
  policy: mkRegex(KEYS.policy),
  institution: mkRegex(KEYS.institution),
  impact: mkRegex(KEYS.impact),
};

// --------- HELPERS ----------
function toISO(d) { try { return new Date(d).toISOString(); } catch { return null; } }
const clamp = (x, a, b) => Math.max(a, Math.min(b, x | 0));

const DEFAULT_W = {
  research: { research: 40, policy: 25, institution: 20, impact: 15 },
  balanced: { research: 35, policy: 35, institution: 15, impact: 15 },
  policy: { research: 25, policy: 40, institution: 20, impact: 15 },
};

function parseCustomWeights(raw) {
  if (!raw) return null;
  const parts = raw.split(",").map(x => clamp(parseInt(x, 10), 0, 100));
  if (parts.length !== 4) return null;
  const s = parts.reduce((a, b) => a + b, 0);
  if (s <= 0) return null;
  const k = 100 / s;
  const [r, p, i, m] = parts.map(v => Math.round(v * k));
  return { research: r, policy: p, institution: i, impact: m };
}

function getWeights(profile) {
  const override = parseCustomWeights(CUSTOM_WEIGHTS_RAW);
  if (override) return override;
  return DEFAULT_W[profile] || DEFAULT_W.balanced;
}

// --- gather feeds ---
async function gatherAll() {
  console.log(`Starting discovery for ${SOURCES.length} sources...`);
  const results = await Promise.all(SOURCES.map(async s => {
    try {
      const res = await readFeedMaybe(s);
      console.log(`[${res.ok?"OK":"FAIL"}] ${s.name}: ${res.items?.length || 0} items`);
      return res;
    } catch (e) {
      console.error(`[FAIL] ${s.name}:`, e.message);
      return { ok: false, items: [] };
    }
  }));
  const all = results.flatMap(r => r.items);
  const unique = dedupe(all).filter(i=>i.title?.trim() && i.published && toISO(i.published));
  unique.sort((a, b) => (new Date(b.published || 0)) - (new Date(a.published || 0)));
  console.log(`Gathered ${unique.length} unique items total.`);
  return unique.slice(0, MAX_ITEMS_TOTAL);
}

function attachAnalyses(items, analyses) {
  return items.map((it, i) => {
    const a = analyses?.[i] || {};
    const bd = a.breakdown || {};
    const score = typeof a.score === "number" ? a.score :
      Math.min(100, (bd.research | 0) + (bd.policy | 0) + (bd.institution | 0) + (bd.impact | 0));

    const summaryEn = a.summary_en || it.snippet || "";
    const summaryFr = a.summary_fr || summaryEn;

    return {
      title: it.title,
      url: it.url,
      source: it.source,
      published: it.published ? toISO(it.published) : null,
      score,
      summary_en: summaryEn,
      summary_fr: summaryFr,
      // alias pour compat avec l’UI existante
      resume_fr: summaryFr,
      tags: Array.isArray(a.tags) && a.tags.length ? a.tags.slice(0, 5) : [],
      breakdown: {
        research: bd.research | 0,
        policy: bd.policy | 0,
        institution: bd.institution | 0,
        impact: bd.impact | 0
      },
      reason: a.reason || ""
    };
  });
}

function makeHeuristic(W) {
  return function scoreWithBreakdown(x) {
    const t = `${x.title} ${x.source}`.toLowerCase();
    const bd = { research: 0, policy: 0, institution: 0, impact: 0 };
    if (RX.research.test(t)) bd.research += W.research;
    if (RX.policy.test(t)) bd.policy += W.policy;
    if (RX.institution.test(t)) bd.institution += W.institution;
    if (RX.impact.test(t)) bd.impact += W.impact;
    const score = Math.min(100, bd.research + bd.policy + bd.institution + bd.impact);
    const reason = `Heuristique: ${LABELS.research}=${bd.research}, ${LABELS.policy}=${bd.policy}, ${LABELS.institution}=${bd.institution}, ${LABELS.impact}=${bd.impact}.`;
    return { score, breakdown: bd, reason };
  };
}

function outName(profile, target) {
  if (target === "preview") {
    return (profile === "balanced")
      ? "feed-preview.json"
      : `feed-${profile}-preview.json`;
  }
  // default
  return (profile === "balanced")
    ? "feed.json"
    : `feed-${profile}.json`;
}

// --------- Lecture + fusion historique ----------

async function readExistingForProfile(profile, target) {
  const mainName = outName(profile, target);
  const primaryPath = `public/news/${mainName}`;
  const fallbackPath =
    (profile === "balanced" && target === "default")
      ? "public/news/feed-balanced.json"
      : null;

  const candidates = [primaryPath, fallbackPath].filter(Boolean);
  for (const p of candidates) {
    try {
      const raw = await fs.readFile(p, "utf8");
      const json = JSON.parse(raw);
      if (Array.isArray(json)) return json;
      if (Array.isArray(json.items)) return json.items;
    } catch {
      // ignore & try next
    }
  }
  return [];
}

function keyForItem(it) {
  if (!it) return "";
  const u = (it.url || "").trim().toLowerCase();
  const t = (it.title || "").trim().toLowerCase();
  if (!u && !t) return "";
  return `${u}::${t}`;
}

function mergeItems(existing, incoming, limit) {
  const map = new Map();

  for (const it of existing || []) {
    const k = keyForItem(it);
    if (!k) continue;
    map.set(k, it);
  }
  for (const it of incoming || []) {
    const k = keyForItem(it);
    if (!k) continue;
    // les nouveaux écrasent les anciens en cas de collision
    map.set(k, it);
  }

  const merged = Array.from(map.values());
  merged.sort((a, b) => {
    const da = a.published ? new Date(a.published).getTime() : 0;
    const db = b.published ? new Date(b.published).getTime() : 0;
    if (db !== da) return db - da;
    const sa = a.score ?? 0;
    const sb = b.score ?? 0;
    return sb - sa;
  });

  if (!Number.isFinite(limit) || limit <= 0) return merged;
  return merged.slice(0, limit);
}

// --------- BUILD FOR ONE PROFILE ----------
async function buildForProfile(profile, gathered) {
  const W = getWeights(profile);
  const MIN_PUBLISH = MIN_PUBLISH_DEF;
  const OUTPUT_CAP = OUTPUT_CAP_DEF;

  const existing = await readExistingForProfile(profile, PUBLISH_TARGET);
  const previous = new Map(existing.filter(it=>it.analysis==="ai" && it.summary_en && it.summary_fr)
    .map(it=>[keyForItem(it),it]));
  const analyzed = [];
  const pending = [];
  for (const article of gathered) {
    const known = previous.get(keyForItem(article));
    if (known && USE_OPENAI) analyzed.push(known);
    else pending.push(article);
  }
  const usedLLM = USE_OPENAI && pending.length > 0;
  if (USE_OPENAI) {
    for(let pos=0;pos<pending.length;pos+=5) {
      const batch=pending.slice(pos,pos+5);
      const results = await analyzeBatch(batch,W,OPENAI_MODEL,process.env.OPENAI_API_KEY);
      analyzed.push(...attachAnalyses(batch,results).map(x=>({...x,analysis:"ai"})));
    }
  } else {
    const local = makeHeuristic(W);
    for (const it of pending) {
      analyzed.push({title:it.title,url:it.url,source:it.source,published:toISO(it.published),
        analysis:"source",snippet:it.snippet || "",tags:[],...local(it)});
    }
  }

  const ranked = [...analyzed].sort((a, b) =>
    (b.score - a.score) || ((new Date(b.published || 0)) - (new Date(a.published || 0)))
  );

  // sélection du batch courant
  let selected = ranked.filter(x => (x.score ?? 0) >= SCORE_THRESHOLD);
  if (selected.length < MIN_PUBLISH) {
    selected = selected.concat(
      ranked.filter(x => !selected.includes(x)).slice(0, MIN_PUBLISH - selected.length)
    );
  }
  selected = selected.slice(0, OUTPUT_CAP);

  const mergedItems = mergeItems(existing.filter(it=>it.analysis && it.title && it.published), selected, OUTPUT_CAP);
  if (!mergedItems.length) throw new Error("No results to publish");

  const payload = {
    generatedAt: new Date().toISOString(),
    model: USE_OPENAI ? OPENAI_MODEL : null,
    profile,
    threshold: SCORE_THRESHOLD,
    totalAnalyzed: analyzed.length,
    totalPublished: mergedItems.length,
    publishTarget: PUBLISH_TARGET,
    debug: {
      analysisFailed: false,
      usedLLM,
      useOpenAIEnv: USE_OPENAI,
      minPublish: MIN_PUBLISH,
      weightsUsed: W,
      labelsUsed: LABELS,
      descUsed: DESCS,
      keysUsed: KEYS
    },
    items: mergedItems
  };

  await fs.mkdir("public/news", { recursive: true });

  const mainName = outName(profile, PUBLISH_TARGET);
  await fs.writeFile(`public/news/${mainName}`, JSON.stringify(payload, null, 2), "utf8");
  console.log(`OK: wrote ${mergedItems.length} items to public/news/${mainName}`);

  // En mode "default" uniquement, on conserve l'alias historique feed-balanced.json pour le profil balanced
  if (PUBLISH_TARGET === "default" && profile === "balanced") {
    await fs.writeFile("public/news/feed-balanced.json", JSON.stringify(payload, null, 2), "utf8");
    console.log("Also wrote public/news/feed-balanced.json");
  }
}

// --------- MAIN ----------
async function main() {
  const gathered = await gatherAll();
  if (!gathered.length) throw new Error("All news sources unavailable, keeping previous feed");
  console.log(`Gathered ${gathered.length} unique items (max=${MAX_ITEMS_TOTAL}).`);

  const wanted = Array.from(new Set(PROFILES)).filter(p => ["balanced", "research", "policy"].includes(p));
  if (!wanted.length) throw new Error("Invalid profile");

  for (const p of wanted) {
    await buildForProfile(p, gathered);
  }
}

main().catch(err => { console.error(err); process.exit(1); });
