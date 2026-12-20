/* Histoire Aventure — Platformer IA
   - Un appel à /api/history-seed pour générer titre/intro/questions (fallback intégré si API indisponible).
   - Plateformer canvas simple, 3 portes "quiz" à franchir.
   - Physique légère, parallax, HUD, overlay QCM avec explication.
*/
(function(){
  const C = {
    W: 1280, H: 720,
    G: 0.7, MOVE: 0.9, JUMP: 15,
    FRICT: 0.86,
    MAXVX: 8, MAXVY: 22,
    COIN_N: 12
  };

  const S = {
    playing: false,
    paused: false,
    title: "—",
    intro: "",
    facts: [],
    gates: [],   // {x,y,w,h, idx, open}
    coins: [],   // {x,y,r,got}
    plats: [],   // {x,y,w,h}
    paris:true,
    score: 0,
    gatesOpen: 0,
    lives: 3,
    lang: "fr"
  };

  // DOM
  const canvas = document.getElementById("gh_canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const form = document.getElementById("gh_form");
  const statusEl = document.getElementById("gh_status");
  const hudTitle = document.getElementById("hud_title");
  const hudScore = document.getElementById("hud_score");
  const hudGate = document.getElementById("hud_gate");
  const hudLife = document.getElementById("hud_life");
  const badges = document.getElementById("gh_badges");
  const introEl = document.getElementById("gh_intro");

  // Overlay QCM
  const overlay = document.getElementById("gh_overlay");
  const qTitle = document.getElementById("q_title");
  const qText = document.getElementById("q_text");
  const qChoices = document.getElementById("q_choices");
  const qMsg = document.getElementById("q_msg");
  const qExplain = document.getElementById("q_explain");
  const qClose = document.getElementById("q_close");

  const hasUI = typeof window.UI?.setBusy === "function";

  // INPUT
  const keys = { left:false, right:false, up:false };
  const controls = document.createElement("div");
  controls.className = "nt-game-bar";
  controls.hidden = true;
  canvas.tabIndex = 0;
  canvas.parentElement.append(controls);
  const pause = document.createElement("button");
  const release = () => { keys.left=keys.right=keys.up=false; };
  function togglePause(){
    if(!S.playing || overlay.classList.contains("show")) return;
    release();
    S.paused=!S.paused;
    pause.textContent=S.paused?"Reprendre":"Pause";
    pause.setAttribute("aria-pressed", String(S.paused));
  }
  for(const [key,label,action] of [["left","←","Gauche"],["right","→","Droite"],["up","Saut","Sauter"]]){
    const button=document.createElement("button");
    button.className="gh-key";
    button.textContent=label;
    button.setAttribute("aria-label",action);
    button.onpointerdown=e=>{
      if(S.paused) return;
      button.setPointerCapture(e.pointerId);
      keys[key]=true;
    };
    button.onlostpointercapture=button.onpointercancel=button.onpointerup=()=>keys[key]=false;
    button.onkeydown=e=>{if(["Space","Enter"].includes(e.code)) keys[key]=true;};
    button.onkeyup=button.onblur=()=>keys[key]=false;
    controls.append(button);
  }
  pause.className="nt-view gh-pause";
  pause.onclick=togglePause;
  controls.append(pause);
  const mapping={ArrowLeft:"left", ArrowRight:"right", ArrowUp:"up", Space:"up"};
  window.addEventListener("keydown",e=>{
    if(!S.playing || e.altKey || e.ctrlKey || e.metaKey || overlay.classList.contains("show") ||
       e.target.closest?.("input,textarea,select,a,[contenteditable]")) return;
    if(e.code==="KeyP" && !e.repeat) togglePause();
    if(e.code==="Space" && e.target.closest?.("button")) return;
    if(mapping[e.code] && !S.paused){e.preventDefault();keys[mapping[e.code]]=true;}
  });
  window.addEventListener("keyup",e=>{if(mapping[e.code]) keys[mapping[e.code]]=false;});
  window.addEventListener("blur",release);
  document.addEventListener("visibilitychange",()=>{if(document.hidden && !S.paused) togglePause();});

  // PLAYER
  const player = { x:140, y:500, w:36, h:54, vx:0, vy:0, onGround:false };

  // WORLD
  function resetWorld() {
    S.score = 0; S.gatesOpen = 0; S.lives = 3;
    Object.assign(player, { x:140, y:500, vx:0, vy:0, onGround:false });
    // Platforms (simple parcours)
    S.plats = [
      {x:0, y:660, w:1800, h:60},  // sol
      {x:320, y:540, w:200, h:22},
      {x:600, y:480, w:180, h:22},
      {x:860, y:430, w:180, h:22},
      {x:1120,y:570, w:200, h:22},
      {x:1420,y:520, w:220, h:22},
      {x:1720,y:470, w:220, h:22}
    ];
    // Coins
    S.coins = [];
    for (let i=0;i<C.COIN_N;i++){
      S.coins.push({x: 260 + i*120, y: 420 - (i%3)*60, r:10, got:false});
    }
    // Gates (3 portes à passer)
    S.gates = [
      {x: 780, y: 660-120, w: 38, h:120, idx: 0, open:false},
      {x: 1280, y: 660-120, w: 38, h:120, idx: 1, open:false},
      {x: 1750, y: 660-120, w: 38, h:120, idx: 2, open:false}
    ];
  }

  // RENDER helpers
  const banks = new Image();
  banks.src="/assets/games/paris-1789.webp";
  const lessMotion = matchMedia("(prefers-reduced-motion:reduce)");
  const block=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(Math.floor(x),Math.floor(y),w,h)};
  function drawParallax(camx){
    if (S.paris && banks.naturalWidth) {
      const width=Math.ceil(C.H*banks.naturalWidth/banks.naturalHeight);
      ctx.drawImage(banks,-Math.round(camx*(lessMotion.matches?0:.21)),0,width,C.H);
    } else {
      // A neutral stage also works with topics unrelated to Paris.
      const sky=ctx.createLinearGradient(0,0,0,680);
      sky.addColorStop(0,"#162447");sky.addColorStop(.62,"#673f68");sky.addColorStop(1,"#f09b68");
      block(sky,0,0,C.W,C.H);
      for (let i=0;i<56;i++) block("#ffeac9", (i*367)%1279, (i*173)%355, 3, 3);
      ctx.fillStyle="#ffcd90";ctx.beginPath();ctx.arc(977,249,71,0,2*Math.PI);ctx.fill();
      for(let layer=0;layer<3;layer++){
        const step=4+layer*2, shift=lessMotion.matches?0:camx*.13*(layer+1);
        for(let x=0;x<C.W;x+=step){
          const t=x+shift, y=392+layer*76+Math.sin(t/97+layer)*48+Math.sin(t/36)*11+Math.sin(t/283)*41;
          block(["#654063","#3d3554","#1f2842"][layer],x,y,step,C.H-y+1);
        }
      }
    }
    // Quayside rail and lamps, behind the playable stone path.
    const ink="#192439",light="#d7a771";
    block(ink,0,608,C.W,5);block(light,0,607,C.W,2);
    for(let i=0;i<32;i++){
      const x=Math.round(i*76-(lessMotion.matches?0:camx*.74));
      block(ink,x,604,6,56);block(light,x,604,2,54);
      if(i%6===0){
        block(ink,x-1,509,8,152);block(ink,x-10,642,26,18);
        block(ink,x-13,487,32,36);block("#ffc364",x-9,491,24,24);
        block("#fff2b4",x-6,492,16,18);block(ink,x-17,484,40,5);
        block(ink,x-10,477,26,7);block(ink,x-3,469,11,8);
      }
    }
  }

  function drawPlatform(p,camx){
    const x=Math.round(p.x-camx), y=p.y;
    block("#1b1f32",x,y,p.w,p.h);
    for(let row=0;row<p.h-5;row+=19){
      for(let k=-1;k<p.w/44;k++){
        const start=k*44+(row%2)*21;
        const left=Math.max(0,start),right=Math.min(p.w,start+42);
        if(right<=left)continue;
        block(row===0?"#b77a55":"#614c50",x+left,y+3+row,right-left,Math.min(15,p.h-row-5));
        block(row===0?"#f4c384":"#987363",x+left,y+3+row,right-left,5);
      }
    }
    block("#ffe5ac",x,y,p.w,3);
  }

  function drawGate(g,camx){
    const x=Math.round(g.x-camx)-8,y=g.y,ink="#172338",trim=g.open?"#73ffe5":"#ffbc63";
    block(ink,x,y,54,g.h);
    block(g.open?"#216763":"#843e32",x+6,y+6,42,g.h-6);
    for(const u of [3,46]){block(trim,x+u,y+6,5,g.h-6);block(ink,x+u-3,y+g.h-12,11,12)}
    for(let k=0;k<3;k++)block(ink,x-4+7*k,y-8-7*k,62-k*14,8);
    block(trim,x-2,y-5,58,5);
    block(ink,x+10,y+14,34,36);
    ctx.save();ctx.font="bold 26px system-ui";ctx.fillStyle=trim;ctx.textAlign="center";
    ctx.fillText(String(g.idx+1),x+27,y+42);
    if(g.open) {
      ctx.strokeStyle=trim;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x+15,y+79);ctx.lineTo(x+24,y+89);ctx.lineTo(x+40,y+66);ctx.stroke();
    }else {block(trim,x+25,y+62,5,41);block("#ffe8a3",x+37,y+83,6,6)}
    ctx.restore();
  }
  function drawCoin(c,camx){
    if(c.got)return;
    const x=Math.round(c.x-camx),y=c.y;
    for(const [r,tint] of [[14,"#61381c"],[12,"#ffdb59"],[9,"#bd671d"],[7,"#ffbd36"]]){
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=tint;ctx.fill();
    }
    block("#fff3a5",x-5,y-7,4,6);block("#ffe987",x-2,y-4,4,9);
  }
  // Courier. Foot position follows distance travelled so pausing freezes the stride.
  let facing=1;
  function drawPlayer(camx){
    if(Math.abs(player.vx)>.25)facing=Math.sign(player.vx);
    const stride=player.onGround?Math.abs(player.vx)>.5?Math.round(2*Math.sin(player.x/11)):0:2;
    const ink="#131f35",blue="#215289",trim="#4a9cc6",skin="#ffc48a",scarf="#dd492e";
    ctx.save();ctx.translate(Math.round(player.x-camx+18),Math.round(player.y));ctx.scale(facing*3,3);
    if(player.onGround)block("#151b2eaa",-7,17,14,2);
    for(const side of [-1,1]){
      const x=side*(2+stride)-1;
      block(ink,x,12,3,5);block("#e8d5a6",x+1,13,1,3);block(ink,x,16,4,2);
    }
    block(ink,-5,6,9,8);block(blue,-4,7,7,6);block(trim,1,8,2,5);
    block(ink,-6,8,3,5);block("#ae632c",-6,9,3,3);
    block(ink,-2,8,3,5);block(blue,-2,9,2,3);block(skin,-1,12,2,1);
    block(ink,-4,1,8,6);block(skin,-2,3,6,3);block(skin,4,5,1,1);block(ink,2,4,1,1);
    block(scarf,-4,6,8,2);block(scarf,-7,7,4,1);block("#ff7c4c",-4,6,7,1);
    block(ink,-5,0,7,2);block(ink,-6,1,11,2);block("#f9b446",-5,2,9,1);
    block("#f4f3ca",-3,1,2,2);block(scarf,-4,1,1,2);
    ctx.restore();
  }
  // PHYSICS & COLLISIONS

  function stepPhysics(){
    // input
    if (keys.left) player.vx -= C.MOVE;
    if (keys.right) player.vx += C.MOVE;
    if (player.onGround && keys.up){ player.vy = -C.JUMP; player.onGround = false; }

    // clamp
    player.vx = Math.max(-C.MAXVX, Math.min(C.MAXVX, player.vx));
    player.vy = Math.max(-C.MAXVY, Math.min(C.MAXVY, player.vy));

    // apply
    player.vy += C.G;
    player.x = Math.max(0, Math.min(1800-player.w,player.x+player.vx));
    player.y += player.vy;
    player.vx *= C.FRICT;

    // collide with platforms
    player.onGround = false;
    for (const p of S.plats){
      // vertical
      if (player.x + player.w > p.x && player.x < p.x+p.w){
        // falling onto
        if (player.y + player.h > p.y && player.y + player.h - player.vy <= p.y){
          player.y = p.y - player.h;
          player.vy = 0;
          player.onGround = true;
        }
        // hitting from below
        if (player.y < p.y + p.h && player.y - player.vy >= p.y + p.h){
          player.y = p.y + p.h;
          player.vy = 0.2;
        }
      }
      // horizontal
      if (player.y + player.h > p.y && player.y < p.y + p.h){
        if (player.x + player.w > p.x && player.x < p.x){
          player.x = p.x - player.w; player.vx = 0;
        } else if (player.x < p.x+p.w && player.x + player.w > p.x+p.w){
          player.x = p.x + p.w; player.vx = 0;
        }
      }
    }

    // coins
    for (const c of S.coins){
      if (!c.got){
        const dx = (player.x + player.w/2) - c.x;
        const dy = (player.y + player.h/2) - c.y;
        if (dx*dx + dy*dy < (player.w/2 + c.r)*(player.w/2 + c.r)){
          c.got = true;
          S.score += 10;
        }
      }
    }

    // gates
    for (const g of S.gates){
      if (g.open) continue;
      // The quiz must also open when the player jumps over the arch.
      if (player.x+player.w >= g.x-10 && player.x < g.x+g.w+10){
        // Freeze & ask
        askQuestion(g);
        break;
      }
    }

    // fall out
    if (player.y > C.H + 100){
      S.lives -= 1;
      if (S.lives <= 0){
        // reset full
        resetWorld();
      } else {
        // respawn on safe platform
        Object.assign(player, {x: 140, y: 500, vx:0, vy:0, onGround:false});
      }
    }
  }

  // CAMERA
  function cameraX(){
    const center = player.x - C.W/2 + player.w/2;
    return Math.max(0, Math.min(center, 1800 - C.W + 100)); // clamp world width
  }

  // LOOP
  let frame=0, last=0, accumulated=0;
  function loop(time){
    accumulated += Math.min(80, time-last);
    last=time;
    if (!S.playing) return;
    while(accumulated >= 1000/60){
      if (!S.paused) stepPhysics();
      accumulated -= 1000/60;
    }

    const camx = cameraX();
    // draw
    drawParallax(camx);

    // platforms
    for (const p of S.plats) drawPlatform(p, camx);
    // coins
    for (const c of S.coins) drawCoin(c, camx);
    // gates
    for (const g of S.gates) drawGate(g, camx);
    // player
    drawPlayer(camx);

    // HUD
    hudTitle.textContent = S.title;
    hudScore.textContent = `★ ${S.score}`;
    hudGate.textContent = `Portes: ${S.gatesOpen}/${S.gates.length}`;
    hudLife.textContent = `Vies: ${S.lives}`;

    frame=requestAnimationFrame(loop);
  }

  // QUESTIONS
  function askQuestion(gate){
    release();
    S.paused = true;
    qClose.disabled=true;
    qClose.textContent="Continuer";
    overlay.classList.add("show");
    const q = S.facts[gate.idx];
    qTitle.textContent = `Porte ${gate.idx+1} — Quiz`;
    qText.textContent = q?.q || "…";
    qMsg.textContent = "";
    qChoices.innerHTML = "";
    (q?.choices || []).forEach(choice=>{
      const b = document.createElement("button");
      b.className = "btn";
      b.textContent = choice;
      b.addEventListener("click", ()=>{
        if(gate.open || b.disabled) return;
        b.disabled=true;
        const ok = (choice === q.answer);
        if (ok){
          qMsg.innerHTML = `<span class="gh-success">✅ Correct</span>`;
          gate.open = true;
          S.gatesOpen = S.gates.filter(x=>x.open).length;
          S.score += 25;
          qChoices.querySelectorAll("button").forEach(el=>el.disabled=true);
          qClose.disabled=false;
          if(S.gatesOpen===3){
            qTitle.textContent="Parcours terminé · "+S.score+" points";
            qClose.textContent="Rejouer";
          }
          qClose.focus();
        } else {
          qMsg.innerHTML = `<span class="gh-fail">❌ ${S.lang==="fr"?"Réponse attendue":"Correct answer"}: ${escapeHTML(q.answer)}</span>`;
          if(--S.lives<=0){
            qChoices.querySelectorAll("button").forEach(el=>el.disabled=true);
            qTitle.textContent="Fin de partie · "+S.score+" points";
            qClose.disabled=false;
            qClose.textContent="Rejouer";
          }
        }
      });
      qChoices.appendChild(b);
    });

    qChoices.firstElementChild?.focus();
    qExplain.onclick = ()=>{
      qMsg.textContent = q?.explain || (S.lang==="fr" ? "Explication indisponible." : "Explanation unavailable.");
    };
    qClose.onclick = ()=>{
      overlay.classList.remove("show");
      if(!S.lives || S.gatesOpen===3) resetWorld();
      canvas.focus({preventScroll:true});
      S.paused = false;
    };
  }

  // SEED GENERATION
  async function generateSeed(age, topic, lang){
    try{
      statusEl.textContent = lang==="fr" ? "Génération en cours…" : (lang==="de" ? "Wird erstellt…" : "Generating…");
      const r = await fetch("/api/history-seed", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body: JSON.stringify({ age, topic, lang, count: 3 })
      });
      const j = await r.json();
      return r.ok && j?.title && Array.isArray(j.facts) && j.facts.length>=3 &&
        j.facts.slice(0,3).every(f=>f?.q && Array.isArray(f.choices) && f.choices.includes(f.answer))
        ? j : fallbackSeed(age, topic, lang);
    }catch(e){
      return fallbackSeed(age, topic, lang);
    } finally {
      statusEl.textContent = "Prêt.";
    }
  }

  function fallbackSeed(age, topic, lang){
    const t = (lang==="fr" ? "Révolution française" : lang==="de" ? "Französische Revolution" : "French Revolution");
    const title = lang==="fr" ? `1789 — ${t}` : (lang==="de" ? `1789 — ${t}` : `1789 — ${t}`);
    const intro = (lang==="fr")
      ? "Vous explorez Paris en 1789. Pour franchir chaque porte, répondez correctement aux questions liées aux événements de la Révolution."
      : (lang==="de")
      ? "Sie erkunden Paris im Jahr 1789. Beantworten Sie die Fragen richtig, um jede Tür zu öffnen."
      : "You explore Paris in 1789. Answer correctly to open each gate.";
    const facts = [
      { q: (lang==="fr"?"Quelle date est associée à la prise de la Bastille ?":lang==="de"?"Wann wurde die Bastille gestürmt?":"Which date is linked to the Storming of the Bastille?"),
        choices: (lang==="de"?["14. Juli 1789", "4. Juli 1776", "1. Januar 1800"]:(lang==="fr"?["14 juillet 1789","4 juillet 1776","1er janvier 1800"]:["July 14, 1789","July 4, 1776","January 1, 1800"])),
        answer: (lang==="fr"?"14 juillet 1789": lang==="de"?"14. Juli 1789":"July 14, 1789"),
        explain: (lang==="fr"?"La Bastille est prise le 14 juillet 1789, symbole du début de la Révolution.": lang==="de"?"Die Bastille wurde am 14. Juli 1789 gestürmt — Symbol des Revolutionsbeginns.":"The Bastille was stormed on July 14, 1789 — symbol of the Revolution’s start.")
      },
      { q: (lang==="fr"?"Quel texte fondateur est adopté en août 1789 ?":lang==="de"?"Welche grundlegende Erklärung wurde im August 1789 verabschiedet?":"Which foundational text was adopted in August 1789?"),
        choices: (lang==="de"?["Erklärung der Menschen- und Bürgerrechte","Magna Carta","Code Napoléon"]:(lang==="fr"?["Déclaration des droits de l’homme et du citoyen","Magna Carta","Code Napoléon"]:["Declaration of the Rights of Man and of the Citizen","Magna Carta","Napoleonic Code"])),
        answer: (lang==="fr"?"Déclaration des droits de l’homme et du citoyen": lang==="de"?"Erklärung der Menschen- und Bürgerrechte":"Declaration of the Rights of Man and of the Citizen"),
        explain: (lang==="fr"?"Adoptée en août 1789, elle affirme des libertés et des droits fondamentaux.": lang==="de"?"Im August 1789 verabschiedet, bekräftigt sie Grundrechte und -freiheiten.":"Adopted in August 1789, it asserts fundamental rights and liberties.")
      },
      { q: (lang==="fr"?"Qui était roi de France au début de la Révolution ?":lang==="de"?"Wer war zu Beginn der Revolution König von Frankreich?":"Who was King of France at the start of the Revolution?"),
        choices: (lang==="de"?["Ludwig XVI","Karl X","Napoleon I"]:(lang==="fr"?["Louis XVI","Charles X","Napoléon Ier"]:["Louis XVI","Charles X","Napoleon I"])),
        answer: (lang==="fr"?"Louis XVI": lang==="de"?"Ludwig XVI":"Louis XVI"),
        explain: (lang==="fr"?"Louis XVI règne jusqu’en 1792 ; la monarchie est ensuite abolie.": lang==="de"?"Ludwig XVI regierte bis 1792; danach wurde die Monarchie abgeschafft.":"Louis XVI reigned until 1792; the monarchy was then abolished.")
      }
    ];
    return { offline:true, title, intro, facts, badges:[{label:t},{label:`Âge ${age}`} ] };
  }

  // START
  async function startGame(seed){
    S.title = seed.title || "—";
    S.intro = seed.intro || "";
    S.facts = seed.facts || [];
    S.paris=!!seed.offline; facing=1;
    // badges
    badges.innerHTML = (seed.badges||[]).map(b=>`<span class="gh-badge">🏷️ ${escapeHTML(b.label||"")}</span>`).join("");
    introEl.textContent = seed.intro || "";
    resetWorld();
    S.playing = true; S.paused = false;
    cancelAnimationFrame(frame);
    overlay.classList.remove("show");
    controls.hidden=false;
    release();
    pause.textContent="Pause";
    pause.setAttribute("aria-pressed","false");
    last=performance.now(); accumulated=0;
    frame=requestAnimationFrame(loop);
    canvas.focus({preventScroll:true});
    canvas.parentElement.scrollIntoView({block:"nearest"});
  }

  // Show the local course before the first game, with no API call or playback.
  function preview(){
    if(S.playing)return;
    resetWorld();player.y=660-player.h;player.onGround=true;
    drawParallax(0);S.plats.forEach(p=>drawPlatform(p,0));S.coins.forEach(c=>drawCoin(c,0));
    S.gates.forEach(g=>drawGate(g,0));drawPlayer(0);
    hudTitle.textContent="Paris 1789";
  }
  banks.addEventListener("load",preview,{once:true});preview();

  // FORM submit
  form.addEventListener("submit", async (e)=>{
    e.preventDefault();
    const btn = form.querySelector("[data-busy]");
    if(btn.disabled) return;
    const local=document.getElementById("local-history");
    local.disabled=btn.disabled=true;
    try{
      const fd = new FormData(form);
      const age = +(fd.get("age") || 12);
      const topic = (fd.get("topic") || "Révolution française").trim();
      const lang = (fd.get("lang") || "fr");
      S.lang = lang;
      const seed=e.submitter===local?fallbackSeed(age,"Révolution française",lang):await generateSeed(age,topic,lang);
      statusEl.textContent=seed.offline?"Parcours local · Paris 1789 · sans IA":"Parcours généré";
      await startGame(seed);
    } finally {
      local.disabled=btn.disabled=false;
    }
  });

  function escapeHTML(s){return String(s||"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));}
})();
