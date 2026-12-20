import { allowAI } from "../lib/guard.js";
const DEFAULT_LIVE_MODEL = "gemini-live-1";
const DEFAULT_LIVE_VOICE = "Sadaltager";
const TOKEN_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/auth_tokens";
function envTrim(name) {
  return String(process.env[name] || "").trim();
}

export default async function handler(req, res) {
  if (!allowAI(req, res, { bytes: 256, limit: 4 })) return;

  const apiKey = envTrim("GOOGLE_API_KEY") || envTrim("GEMINI_API_KEY");
  if (!apiKey) {
    return res.status(503).json({
      ok: false,
      error: "Gemini Live is not configured on the server"
    });
  }

  res.setHeader("Cache-Control","private, no-store");
  const model = envTrim("GEMINI_LIVE_MODEL") || DEFAULT_LIVE_MODEL;
  const voice = envTrim("GEMINI_LIVE_VOICE") || DEFAULT_LIVE_VOICE;
  const now = Date.now();
  const expireTime = new Date(now + 10 * 60 * 1000).toISOString();
  const newSessionExpireTime = new Date(now + 60 * 1000).toISOString();

  try {
    const response = await fetch(TOKEN_ENDPOINT, {
      method: "POST",
      signal: AbortSignal.timeout(12000),
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        uses: 1,
        expireTime,
        newSessionExpireTime
      })
    });

    if (!response.ok) {
      console.error("Gemini Live unavailable", response.status);
      return res.status(502).json({
        ok: false,
        error: response.status === 429
          ? "Gemini Live quota or rate limit reached"
          : "Unable to create a Gemini Live session"
      });
    }

    const token = await response.json();
    if (!token?.name) {
      console.error("Gemini auth token response did not contain a token name");
      return res.status(502).json({ ok: false, error: "Invalid Gemini Live token response" });
    }

    return res.status(200).json({
      ok: true,
      token: token.name,
      model,
      voice,
      expiresAt: expireTime
    });
  } catch (error) {
    console.error("Gemini Live request failed");
    return res.status(502).json({ ok: false, error: "Gemini Live connection failed" });
  }
}

export { DEFAULT_LIVE_MODEL, DEFAULT_LIVE_VOICE };
