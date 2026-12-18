// /api/ff-batch.js — dataset statique + seed + "seen" (hash courts)
// Vercel Node runtime (cheerio inutile ici, on lit le dataset préparé).
export const config = { runtime: 'nodejs' };

import fs from 'node:fs/promises';
import path from 'node:path';

const DEFAULT_COUNT = 24;

// -------- utils (mêmes hash que le front) --------
function shortHash(str) {
  let h = 2166136261 >>> 0;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = (h + (h<<1) + (h<<4) + (h<<7) + (h<<8) + (h<<24)) >>> 0;
  }
  return h.toString(36);
}
function mulberry32(a) {
  return function() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffleSeeded(arr, seed) {
  const rnd = mulberry32(seed | 0);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (rnd() * (i + 1)) | 0;
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function getQuery(req) {
  if (req.query && typeof req.query === 'object') return req.query; // Next.js (pages dir)
  try {
    const u = new URL(req.url, 'http://localhost');
    return Object.fromEntries(u.searchParams.entries());
  } catch {
    return {};
  }
}

// Load one of the same three checked-in sources as the browser.
async function loadDataset(lang) {
  if (!["fr","en","de"].includes(lang)) return [];
  const dataset = path.join(process.cwd(), "public", "ff-dataset."+lang+".json");
  return JSON.parse(await fs.readFile(dataset,"utf8"));
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');

  try {
    const q = getQuery(req);
    const lang  = (q.lang || 'fr').slice(0, 2).toLowerCase();
    const count = Math.max(1, Math.min(60, (parseInt(q.count ?? DEFAULT_COUNT, 10) | 0)));
    const seed  = q.seed ? (parseInt(q.seed, 10) || 0) : (Date.now() & 0xffffffff);
    const seenCsv = (q.seen || '').trim();
    const seenSet = new Set(
      seenCsv ? seenCsv.split(',').map(s => s.trim()).filter(Boolean) : []
    );

    let pool = await loadDataset(lang);

    // Accept the returned ID as well as the hash used by older versions.
    if (seenSet.size) {
      pool = pool.filter(it => {
        const id = it.id || shortHash(it.claim+'|'+it.source);
        const sid = shortHash(id);
        const sc  = shortHash(it.claim || '');
        return !seenSet.has(id) && !seenSet.has(sid) && !seenSet.has(sc);
      });
    }

    // shuffle déterministe + slice
    shuffleSeeded(pool, seed);
    const out = pool.slice(0, count).map(it => ({
      id: it.id || shortHash((it.claim || '') + '|' + (it.source || '')),
      claim: it.claim || '',
      explain: it.explain || '',
      source: it.source || ''
    }));

    return res.status(200).json(out);
  } catch {
    res.setHeader("Cache-Control","no-store");
    return res.status(503).json({error:"Fact cards unavailable"});
  }
}
