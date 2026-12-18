import { allowAI } from "../lib/guard.js";

// Only text comparisons and short answers from the lab are supported.
export default async function handler(req,res) {
  if (!allowAI(req,res,{bytes:32000,limit:10})) return;
  const {messages,model="gpt-4o-mini",mode} = req.body;
  if (mode || !["gpt-4o-mini","gpt-4o","gpt-5"].includes(model) ||
      !Array.isArray(messages) || messages.length < 1 || messages.length > 4 ||
      messages.some(m => !["system","user","assistant"].includes(m?.role) || typeof m.content !== "string"))
    return res.status(400).json({error:"Modèle ou contenu non pris en charge."});
  const key = req.headers["x-user-api-key"]?.trim() || process.env.OPENAI_API_KEY;
  if (!key) return res.status(503).json({error:"Labo temporairement indisponible."});
  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method:"POST",signal:AbortSignal.timeout(28000),
      headers:{Authorization:"Bearer " + key,"Content-Type":"application/json"},
      body:JSON.stringify({model,store:false,max_completion_tokens:1200,
        messages:messages.map(({role,content})=>({role,content}))})
    });
    if (!response.ok) return res.status(response.status === 429 ? 429 : 502).json({error:"Réponse indisponible. Réessayez plus tard."});
    const {choices,usage} = await response.json();
    return res.status(200).json({choices,usage,model});
  } catch {
    return res.status(502).json({error:"La requête a échoué. Réessayez plus tard."});
  }
}
