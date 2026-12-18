import { createHmac, randomBytes } from "node:crypto";

// Bounded per-instance protection. Only a salted digest is kept in memory.
const salt = randomBytes(32);
const buckets = new Map();
let reset = 0;
let requests = 0;

export function allowAI(req, res, { bytes = 8192, limit = 12 } = {}) {
  res.setHeader("Cache-Control", "no-store");
  const fail = (status, error) => { res.status(status).json({ error }); return false; };
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return fail(405, "POST required");
  }
  const h = req.headers;
  const origin = h.origin || "";
  const origins = new Set(["https://www.nicolastuor.ch", "https://nicolastuor.ch"]);
  if (process.env.VERCEL_URL) origins.add("https://" + process.env.VERCEL_URL);
  if (!process.env.VERCEL && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(h.host))
    origins.add("http://" + h.host);
  if (!origins.has(origin) && !(origin === "https://" + h.host && h["sec-fetch-site"] === "same-origin"))
    return fail(403, "Same-site request required");
  if (!/^application\/json(?:\s*;|$)/i.test(h["content-type"] || "")) return fail(415, "JSON required");
  if (Number(h["content-length"]) > bytes || Buffer.byteLength(JSON.stringify(req.body ?? {})) > bytes)
    return fail(413, "Request too large");
  try {
    if (typeof req.body === "string") req.body = JSON.parse(req.body);
  } catch { return fail(400, "Invalid JSON"); }
  if (!req.body || Array.isArray(req.body) || typeof req.body !== "object") return fail(400, "Invalid body");
  if (process.env.AI_DISABLED === "1") return fail(503, "AI temporarily unavailable");
  const now = Date.now();
  if (now >= reset) {
    buckets.clear(); requests = 0; reset = now + 600_000;
  }
  const ip = process.env.VERCEL ? h["x-vercel-forwarded-for"] || h["x-forwarded-for"] : req.socket?.remoteAddress;
  const key = createHmac("sha256", salt).update(String(ip || "unknown").split(",")[0]).digest("hex");
  const count = buckets.get(key) || 0;
  if (count >= limit || requests >= 120) {
    res.setHeader("Retry-After", String(Math.ceil((reset - now) / 1000)));
    return fail(429, "Please try again later");
  }
  buckets.set(key, count + 1);
  requests++;
  return true;
}
