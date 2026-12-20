import { allowAI } from "../lib/guard.js";
// Évalue la réponse utilisateur pour une scène donnée.
// Avec clé OpenAI: feedback/explication IA ; sans clé: heuristique locale (keywords).
export default async function handler(req, res){
  if (!allowAI(req, res, { bytes: 6500 })) return;
  try{
    if (req.method !== "POST"){
      res.setHeader("Allow","POST");
      return res.status(405).json({ error:"Method not allowed" });
    }
    const { lang="en", scene={}, user_text="", explain=false, hint=false } = req.body || {};

    if (!["fr","de","en"].includes(lang) || typeof user_text !== "string" || user_text.length>500 ||
        !Array.isArray(scene?.goals) || !Array.isArray(scene?.expected_keywords))
      return res.status(400).json({error:"Invalid scene"});
    if (!process.env.OPENAI_API_KEY){
      return res.status(200).json({ offline: true });
    }

    // Appel OpenAI pour l'évaluation/correction/feedback + prochaine ligne PNJ
    const sys = [
      "You are a language tutor inside a short game. Return ONLY JSON.",
      lang==="fr" ? "Parlez poliment (vouvoiement) en français." : "",
      lang==="de" ? "Sprechen Sie im Deutschen in der Sie-Form." : ""
    ].join(" ");

    const user = `
Évaluez la réponse d'un apprenant dans la langue cible "${lang}".
Contexte de scène:
- Titre: ${scene.scene_title||""}
- Consigne: ${scene.situation||""}
- Objectifs: ${(scene.goals||[]).join(" | ")}
- Mots-clés attendus: ${(scene.expected_keywords||[]).join(", ")}
Réponse de l'apprenant: """${user_text}"""

Retournez STRICTEMENT du JSON:
{
  "ok": true/false,
  "met_goals": ["nom objectifs atteints"],
  "feedback": "1-2 phrases polies dans la langue cible. Expliquez en bref.",
  "correction": "phrase corrigée si besoin, sinon null",
  "npc_line": "prochaine réplique role-play du tuteur (langue cible, ton naturel, poli).",
  "hint": ${hint ? '"indice concis basé sur expected_keywords"' : "null"},
  "done": true/false,
  "score_inc": number
}
Contraintes:
- Marquez "done": true si la réponse répond suffisamment à la consigne (pas besoin d'être parfaite).
- score_inc: 20 si done, sinon 5 (encouragement).
- "feedback" et "npc_line" DOIVENT être en langue cible (${lang}).
- "correction": si la phrase a des erreurs notables, proposez une reformulation correcte (1 phrase).
${explain ? '- Ajoutez dans "feedback" une explication claire des points clés.' : ''}
`.trim();

    const data = await callOpenAI(sys, user);
    const out = safeParseJSON(data) || {};
    // garde-fous min
    if (typeof out.ok !== "boolean"){
      return res.status(200).json({ offline: true });
    }
    // bornes
    out.score_inc = clampNumber(out.score_inc, 0, 30, 10);
    if (typeof out.done !== "boolean") out.done = out.ok;
    if (hint || explain) { out.score_inc = 0; out.done = false; }
    return res.status(200).json(out);

  } catch(err){
    console.error("lang-reply unavailable");
    return res.status(200).json({ offline: true });
  }
}

function clampNumber(n, min, max, def){ n = +n; return isFinite(n) ? Math.max(min, Math.min(max, n)) : def; }

async function callOpenAI(system, user){
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    signal: AbortSignal.timeout(20000),
    method: "POST",
    headers: {
      "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: "gpt-6-luna",
      max_completion_tokens: 450,
      reasoning_effort: "none", store: false,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user }
      ]
    })
  });
  const j = await r.json();
  return j?.choices?.[0]?.message?.content || "{}";
}

function safeParseJSON(s){ try{ return JSON.parse(s); }catch{ return null; } }
