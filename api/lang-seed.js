import { allowAI } from "../lib/guard.js";
// Génère la mission de l’Aventure linguistique : titre, intro, scènes, objectifs, vocabulaire.
// Un seul appel IA au lancement (coût maîtrisé). Fallback si pas de clé.
export default async function handler(req, res){
  if (!allowAI(req, res, { bytes: 2048 })) return;
  try{
    if (req.method !== "POST"){
      res.setHeader("Allow","POST");
      return res.status(405).json({ error:"Method not allowed" });
    }
    const { lang="en", level="A2", topic="travel" } = req.body || {};

    if (!["fr","de","en"].includes(lang) || !["A1","A2","B1","B2","C1"].includes(level) ||
        typeof topic !== "string" || topic.length > 80) return res.status(400).json({error:"Invalid settings"});
    // The browser owns all translated example scenes.
    if (!process.env.OPENAI_API_KEY){
      return res.status(200).json({ offline: true });
    }

    const sys = [
      "Tu produis UNIQUEMENT un JSON valide et rien d'autre.",
      "Tu es un concepteur pédagogique pour un jeu de conversation linguistique.",
      lang==="de" ? "Nutze konsequent die Sie-Form im Deutschen." : "Utilise la forme de politesse (vous) en français."
    ].join(" ");

    const prompt = `
Génère un JSON pour une mission d'« Aventure linguistique » en ${lang}.
Paramètres: niveau "${level}", thème "${topic}".
Structure STRICTE:

{
  "title": "courte mission",
  "intro": "2-3 phrases polies (${lang==="de"?"Sie":"vous"}) pour exposer le contexte et le but.",
  "npc": { "name": "nom court", "persona": "1 phrase sur son rôle" },
  "badges": [ {"label": "Thématique"}, {"label": "Niveau ${level}"} ],
  "scenes": [
    {
      "id": "scene1",
      "scene_title": "titre concis",
      "situation": "brief, ce que l'utilisateur doit faire",
      "goals": ["objectif 1", "objectif 2"],
      "expected_keywords": ["mot clé 1","mot clé 2","mot clé 3"],
      "hints": ["indice 1","indice 2"],
      "vocab": [ {"term":"mot","translation":"gloss"} ]
    },
    { "id":"scene2", ... },
    { "id":"scene3", ... }
  ]
}

Contraintes:
- 3 scènes maximum. Objectifs clairs et atteignables au niveau ${level}.
- Vocabulaire utile au thème.
- FR: vouvoiement. DE: Sie-Form. EN: ton pro neutre.
- Aucune phrase hors JSON.
    `.trim();

    const data = await callOpenAI(sys, prompt);
    let out = safeParseJSON(data) || {};
    // garde-fous
    if (!out.title || !Array.isArray(out.scenes) || out.scenes.length < 1){
      return res.status(200).json({ offline: true });
    }
    out.scenes = out.scenes.slice(0,3);
    if (!out.scenes.every(scene => scene && Array.isArray(scene.goals) &&
        Array.isArray(scene.expected_keywords) && (!scene.vocab || Array.isArray(scene.vocab))))
      return res.status(200).json({ offline: true });
    out.badges = Array.isArray(out.badges) ? out.badges.filter(Boolean) : [];
    return res.status(200).json(out);

  } catch(err){
    console.error("lang-seed unavailable");
    return res.status(200).json({ offline: true });
  }
}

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
      max_completion_tokens: 1300,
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
