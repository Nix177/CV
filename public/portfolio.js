/* public/portfolio.js
   Portfolio grid + Preview overlay (sécurisé)
   - Rendu depuis public/portfolio-data.js (ou variables globales équivalentes)
   - Bouton "Aperçu" -> overlay #pfOverlay <iframe sandbox>, message si X-Frame-Options/CSP bloque
   - AUCUNE dépendance supplémentaire. Ne touche qu’aux aperçus.
*/
(function () {
  "use strict";

  // -------- Langue --------
  const htmlLang = (document.documentElement.getAttribute("lang") || "fr").slice(0, 2).toLowerCase();
  const T = ({
    fr: {
      preview: "Aperçu", visit: "Visiter", close: "Fermer", source: "Code source", details: "État technique et limites", limits: "Limites actuelles", video: "Vidéo", videoFallback: "Votre navigateur ne peut pas lire cette vidéo.",
      filters: { all: "Tous", ready: "Outils et démos", experimental: "Prototypes expérimentaux" },
      status: { concept: "Concept", mockup: "Maquette", prototype: "Prototype", demo: "Démo", experimental: "Expérimental", stable: "Stable", archived: "Archivé" },
      empty: "Aucun projet ne correspond à ce filtre.",
      blocked: "Ce site refuse l’aperçu embarqué. ➜ Utilisez « Visiter ».",
      loading: "Chargement de l’aperçu…"
    },
    en: {
      preview: "Preview", visit: "Visit", close: "Close", source: "Source code", details: "Technical status and limits", limits: "Current limits", video: "Video", videoFallback: "Your browser cannot play this video.",
      filters: { all: "All", ready: "Tools & demos", experimental: "Experimental prototypes" },
      status: { concept: "Concept", mockup: "Mockup", prototype: "Prototype", demo: "Demo", experimental: "Experimental", stable: "Stable", archived: "Archived" },
      empty: "No project matches this filter.",
      blocked: "This site denies being embedded. ➜ Use “Visit”.",
      loading: "Loading preview…"
    },
    de: {
      preview: "Vorschau", visit: "Besuchen", close: "Schließen", source: "Quellcode", details: "Technischer Stand und Grenzen", limits: "Aktuelle Grenzen", video: "Video", videoFallback: "Ihr Browser kann dieses Video nicht abspielen.",
      filters: { all: "Alle", ready: "Tools & Demos", experimental: "Experimentelle Prototypen" },
      status: { concept: "Konzept", mockup: "Entwurf", prototype: "Prototyp", demo: "Demo", experimental: "Experimentell", stable: "Stabil", archived: "Archiviert" },
      empty: "Kein Projekt entspricht diesem Filter.",
      blocked: "Diese Seite untersagt Einbettung. ➜ «Besuchen» nutzen.",
      loading: "Vorschau wird geladen…"
    }
  })[htmlLang] || {
    preview: "Aperçu", visit: "Visiter", close: "Fermer", video: "Vidéo", videoFallback: "Votre navigateur ne peut pas lire cette vidéo.",
    blocked: "Ce site refuse l’aperçu embarqué. ➜ Utilisez « Visiter ».",
    loading: "Chargement de l’aperçu…"
  };

  // -------- Helpers --------
  const [solo,action,play,resultsLabel,resetLabel,appsLabel,projectLabel] = ({
    fr:["Jouer au Conseil","Mode Action","Ouvrir","Projets","Tout afficher","Démos web","Projets"],
    en:["Play Council","Action mode","Open","Projects","Show all","Web demos","Projects"],
    de:["Rat spielen","Action-Modus","Öffnen","Projekte","Alle zeigen","Web-Demos","Projekte"]
  })[htmlLang];
  const demos=new Set(["karaoke-studio","ia-news-ethique","agora-multi","agora-solo","vocal-walls","common-ground","micro-mentor","frustra","slow-social","un-algorithm","petnames","documate"]);
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, attrs = {}, children = []) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null) continue;
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      // ⬇️ FIX: normaliser le nom d'événement en minuscules
      else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2).toLowerCase(), v);
      else n.setAttribute(k, v);
    }
    (Array.isArray(children) ? children : [children]).forEach(c => {
      if (c != null) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return n;
  };

  // -------- Données --------
  function loadData() {
    const d = (window.portfolioData)
      || (window.PORTFOLIO && window.PORTFOLIO.items)
      || window.PORTFOLIO_ITEMS
      || [];
    return Array.isArray(d) ? d : [];
  }
  function pickI18n(it) {
    const i = it.i18n || {};
    const L = i[htmlLang] || i.fr || Object.values(i)[0] || {};
    return {
      title: L.title || it.title || it.name || "Untitled",
      description: L.description || it.description || it.desc || "",
      url: L.url || it.url || it.link || ""
    };
  }

  function getStatusKey(it) {
    return String(it.status || "prototype").trim().toLowerCase();
  }

  function getStatusLabel(it) {
    const key = getStatusKey(it);
    return T.status?.[key] || key;
  }

  function isExperimentalProject(it) {
    return ["concept", "mockup", "prototype", "experimental"].includes(getStatusKey(it)) || it.category === "maquette/idées";
  }

  function filterPortfolio(items, filter) {
    if(filter==="web")return items.filter(it=>demos.has(it.id));
    if (filter === "ready") return items.filter(it => ["stable", "demo"].includes(getStatusKey(it)));
    if (filter === "experimental") return items.filter(isExperimentalProject);
    return items;
  }
  // -------- Overlay / Aperçu (UNIQUEMENT #pfOverlay) --------
  function toAbsoluteUrl(url) {
    try { return new URL(url, location.href).toString(); }
    catch { return url; }
  }

  function getPfOverlay() {
    let ovl = $("#pfOverlay");
    if (!ovl) {
      // Fallback si markup absent : on construit celui attendu par le CSS
      ovl = el("div", { id: "pfOverlay", class: "overlay", role: "dialog", "aria-modal": "true", "aria-labelledby": "pfTitle" }, [
        el("div", { class: "pf-panel" }, [
          el("header", { class: "pf-head" }, [
            el("strong", { id: "pfTitle", text: "" }),
            el("button", { id: "pfClose", class: "btn" }, T.close)
          ]),
          el("div", { class: "pf-frame" }, [
            el("iframe", { id: "pfFrame", title: T.preview, sandbox: "allow-scripts allow-popups" })
          ]),
          el("div", { id: "pfMsg", class: "muted", style: "display:none;padding:8px 12px" }, T.blocked)
        ])
      ]);
      document.body.appendChild(ovl);
    }

    const frame = $("#pfFrame", ovl) || ovl.querySelector("iframe");
    const title = $("#pfTitle", ovl) || ovl.querySelector("strong");
    const close = $("#pfClose", ovl) || ovl.querySelector("button");

    if (frame) {
      frame.setAttribute("title", T.preview);
      frame.setAttribute("sandbox", "allow-scripts allow-popups");
      Object.assign(frame.style, { width: "100%", height: "100%", border: "0", background: "#fff" });
    }
    return { ovl, frame, title, close };
  }

  function ensureMsg(ovl) {
    let msg = $("#pfMsg", ovl);
    if (!msg) {
      const host = ovl.querySelector(".pf-panel, .panel") || ovl;
      msg = el("div", { id: "pfMsg", class: "muted", style: "display:none;padding:8px 12px" }, T.blocked);
      host.appendChild(msg);
    }
    return msg;
  }

  function ensureSpinner(ovl) {
    let sp = $("#pfSpin", ovl);
    if (!sp) {
      sp = el("div", { id: "pfSpin", style: "position:absolute;inset:auto 12px 12px auto;background:#0b1f33;color:#e6f1ff;border:1px solid #ffffff33;border-radius:10px;padding:6px 10px;display:none" }, T.loading);
      (ovl.querySelector(".pf-panel, .panel") || ovl).appendChild(sp);
    }
    return sp;
  }

  function openOverlay(url, title) {
    if (!url) return;
    url = toAbsoluteUrl(url);
    if (!/^https:\/\//i.test(url)) return;
    const opener = document.activeElement;

    const { ovl, frame, title: titleEl, close } = getPfOverlay();
    if (!ovl || !frame || !close) return;

    const msg = ensureMsg(ovl);
    const spin = ensureSpinner(ovl);

    const visit = document.getElementById("pfVisit");
    if (visit) visit.href=url;
    frame.title=title || T.preview;
    if (titleEl) titleEl.textContent = title || "";
    msg.style.display = "none";
    spin.style.display = "inline-block";

    ovl.classList.add("show");       // ton CSS affiche #pfOverlay quand .show est présent
    document.body.style.overflow = "hidden";

    close.focus();
    // (re)charge l’iframe
    frame.removeAttribute("src");
    const origin=new URL(url).origin;
    const owned=origin==="https://nix177.github.io"||origin==="https://philo-news.ch";
    frame.setAttribute("sandbox",owned ? "allow-scripts allow-popups allow-same-origin allow-downloads allow-modals allow-forms" : "allow-scripts allow-popups");
    if(owned)frame.setAttribute("allow","fullscreen");else frame.removeAttribute("allow");
    frame.referrerPolicy="strict-origin-when-cross-origin";
    const muted=[];
    for(let node=ovl;node!==document.body;node=node.parentElement){
      for(const el of node.parentElement.children)if(el!==node && el instanceof HTMLElement && !el.inert){el.inert=true;muted.push(el)}
    }

    let loaded = false;
    const onLoad = () => { loaded = true; msg.style.display="none"; spin.style.display = "none"; };
    frame.addEventListener("load", onLoad, { once: true });
    frame.src = url;

    // Si toujours pas chargé après 2s, on affiche le message "refusé"
    const timer = setTimeout(() => {
      if (!loaded) { msg.style.display = "block"; spin.style.display = "none"; }
    }, 9000);

    const closeAll = () => {
      window.ntView?.leave();
      clearTimeout(timer);
      frame.removeEventListener("load",onLoad);
      ovl.classList.remove("show");
      document.body.style.overflow = "";
      frame.removeAttribute("src");
      muted.forEach(el=>el.inert=false);
      opener?.focus({preventScroll:true});
      close.removeEventListener("click", closeAll);
      ovl.removeEventListener("click", onBackdrop);
      document.removeEventListener("keydown", onEsc);
    };
    const onBackdrop = (e) => { if (e.target === ovl) closeAll(); };
    const onEsc = (e) => {
      if(e.key==="Escape"){closeAll();return}
      if(e.key!=="Tab")return;
      const focusables=Array.from(ovl.querySelectorAll("button,a[href],iframe"));
      if(!focusables.length)return;
      if(e.shiftKey&&document.activeElement===focusables[0]){e.preventDefault();focusables.at(-1).focus()}
      else if(!e.shiftKey&&document.activeElement===focusables.at(-1)){e.preventDefault();focusables[0].focus()}
    };

    close.addEventListener("click", closeAll);
    ovl.addEventListener("click", onBackdrop);
    document.addEventListener("keydown", onEsc);
  }

  // -------- Cartes --------
  function makeCard(it) {
    const { title, description, url } = pickI18n(it);
    const img = it.image || it.thumbnail || null;
    const tags = Array.isArray(it.tags) ? it.tags : [];
    const statusKey = getStatusKey(it);
    const extraImages = Array.isArray(it.extraImages) ? it.extraImages : [];
    const hasGallery = extraImages.length > 0;
    const hasUrl = url && url.length > 0;
    const video = it.video && it.video.url ? it.video : null;

    const demo = demos.has(it.id);
    const thumb = demo ? "/assets/portfolio/previews/" + it.id + ".webp" : img?.replace(/\.(png|jpe?g)$/i, ".webp");
    const enlarge = ({fr:"Agrandir", en:"Enlarge", de:"Vergrössern"})[htmlLang];
    const left = thumb && !hasGallery
      ? el("button",{type:"button",class:"p-thumb","aria-label":enlarge+" · "+title,
          onClick:()=>openImageModal(thumb,title)},el("img",{src:thumb,alt:"",loading:"lazy",decoding:"async"}))
      : null;

    // Actions : Aperçu/Visiter seulement si URL existe
    const actionsChildren = [];
    if (hasUrl) {
      const own=demos.has(it.id);
      const label=it.id==="agora-solo"?solo:own?play:T.visit;
      actionsChildren.push(el("a",{class:"btn primary",href:url,target:"_blank",rel:"noopener","aria-label":label+" · "+title},label));
      if(it.id==="agora-solo"){
        actionsChildren.push(el("a",{class:"btn",href:new URL("action_rpg_mode/",url).href,target:"_blank",rel:"noopener"},action));
      }
      if(own && !["documate","petnames"].includes(it.id)) actionsChildren.push(el("button",{class:"btn linkish",type:"button","aria-label":T.preview+" · "+title,onClick:()=>openOverlay(url,title)},T.preview));
    }
    // Liens additionnels (ex. Rover + Bras)
    if (Array.isArray(it.extraLinks)) {
      it.extraLinks.forEach(l => {
        actionsChildren.push(
          el("a", { class: "btn", href: l.url, target: "_blank", rel: "noopener", style: "font-size:0.85em;padding:6px 10px;background:rgba(255,255,255,0.05)" }, l.label)
        );
      });
    }
    if (Array.isArray(it.repositoryUrls)) {
      it.repositoryUrls.forEach((repositoryUrl) => {
        actionsChildren.push(
          el("a", { class: "btn", href: it.id==="agora-solo"?repositoryUrl+"/tree/codex/rpg-aventure-mode":repositoryUrl, target: "_blank", rel: "noopener" }, T.source)
        );
      });
    }

    const technicalDetails = it.implementationSummary || (it.currentLimitations || []).length
      ? el("details", { class: "project-details" }, [
          el("summary", { text: T.details }),
          it.implementationSummary ? el("p", { text: it.implementationSummary }) : null,
          (it.currentLimitations || []).length ? el("strong", { text: T.limits }) : null,
          (it.currentLimitations || []).length
            ? el("ul", {}, it.currentLimitations.map((limit) => el("li", { text: limit })))
            : null
        ].filter(Boolean))
      : null;

    // Galerie d'images pour les entrées avec extraImages
    const galleryEl = hasGallery ? el("div", {class:"p-gallery"}, [img,...extraImages].map((url,i)=>{
      const label = i ? title+" · "+(it.id === "3d-printing" ? ["Blender","ComfyUI","PrusaSlicer"][i-1] : i+1) : title;
      return el("button",{type:"button","aria-label":enlarge+" · "+label,onClick:()=>openImageModal(url,label)},
        el("img",{loading:"lazy",src:url,alt:"",class:"p-gallery-img"}));
    })) : null;

    const videoEl = video ? el("details", { class: "project-video" }, [
      el("summary", { text: video.label || T.video }),
      el("video", { class: "project-video-player", controls: "", preload: "none", poster: it.id==="robotarm" ? "/assets/portfolio/previews/robotarm-video.webp" : null, playsinline: "" }, [
        el("source", { src: video.url, type: video.type || "video/mp4" }),
        T.videoFallback
      ])
    ]) : null;

    const right = el("div", {}, [
      el("h2", { class: "p-title", text: title }),
      description ? el("p", { class: "p-desc", text: description }) : null,
      el("div", { class: "pf-tags" }, [
        el("span", { class: `badge status-badge status-${statusKey}`, text: getStatusLabel(it) }),
        ...tags.map(t => el("span", { class: "badge", text: t }))
      ]),
      technicalDetails,
      // Galerie d'images si présente
      galleryEl,
      videoEl,
      // Actions (Aperçu/Visiter) seulement si pertinentes
      actionsChildren.length > 0 ? el("div", { class: "p-actions" }, actionsChildren) : null
    ].filter(Boolean));

    return el("article", { id:it.id, class: "p-card" + (hasGallery ? " has-gallery" : demo ? " is-demo" : "") }, [left, right]);
  }

  // -------- Modal image plein écran --------
  function openImageModal(src, alt) {
    const image = el("img", {src,alt});
    const close = el("button", {type:"button",class:"btn",text:T.close,autofocus:""});
    const modal = el("dialog", {id:"imgModal","aria-label":alt}, [
      el("div",{class:"pf-head"},[el("strong",{text:alt}),close]),image
    ]);
    modal.addEventListener("click", e => {
      if ([image,close,modal].includes(e.target)) modal.close();
    });
    modal.addEventListener("close",()=>modal.remove(),{once:true});
    document.body.appendChild(modal);
    modal.showModal();
  }

  let activeFilter = "all";

  function ensurePortfolioFilters(items) {
    const grid = document.getElementById("portfolioGrid");
    if (!grid || document.getElementById("portfolioFilters")) return;

    const filters = ["all","web", "ready", "experimental"].filter(key => filterPortfolio(items, key).length > 0);
    const bar = el("div", { id: "portfolioFilters", class: "portfolio-filters", "aria-label": projectLabel },
      filters.map(key => el("button", {
        type: "button",
        class: "btn portfolio-filter" + (key === activeFilter ? " active" : ""),
        "data-filter": key, "aria-pressed": String(key === activeFilter),
        onClick: () => {
          activeFilter = key;
          document.querySelectorAll(".portfolio-filter").forEach(button => {
            button.setAttribute("aria-pressed", String(button.dataset.filter === key));
            button.classList.toggle("active", button.getAttribute("data-filter") === key);
          });
          renderGrid(filterPortfolio(items, activeFilter));
        }
      }, key==="web"?appsLabel:T.filters?.[key] || key))
    );

    bar.append(el("span",{id:"projectCount",role:"status"}));
    grid.parentNode.insertBefore(bar, grid);
  }

  function renderGrid(items) {
    const grid = document.getElementById("portfolioGrid");
    if (!grid) return;
    const normalize=s=>s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
    const words=normalize(document.getElementById("projectSearch")?.value || "").trim().split(/\s+/);
    items=items.filter(it=>{
      const {title, description}=pickI18n(it);
      const aliases=it.id==="agora-solo" ? "philo philosophie philosophy RPG action observatoire observatory observatorium conseil" : it.id==="agora-multi" ? "philo philosophie philosophy shogun éoliennes" : "";
      const text=normalize([aliases,title,description,it.id,...(it.tags||[]),...Object.values(it.i18n||{}).map(item=>item.title)].join(" "));
      return words.every(word=>text.includes(word));
    });
    const gameLinks=words[0] && ["all","web"].includes(activeFilter)
      ? Array.from(document.querySelectorAll(".game-shelf a[href^='#osselets-'],.project-paths a[href^='/game-']")).filter(link=>{
        const label=link.getAttribute("href");
        const tags=label.startsWith("#")?"osselets osselet astragale knucklebones knöchelchen antique histoires d’os astragalus Griechenland Grèce"
          : label.includes("history")?"histoire paris 1789 history geschichte révolution":"langues gare bahnhof station languages sprachen";
        const title=normalize([tags,link.textContent,label].join(" "));
        return words.every(word=>title.includes(word));
      }):[];
    const count=document.getElementById("projectCount");
    if(count)count.textContent=resultsLabel+" · "+(items.length+gameLinks.length);
    grid.innerHTML = "";
    const frag = document.createDocumentFragment();

    if (gameLinks.length) {
      const links=gameLinks.map(a=>a.cloneNode(true));
      frag.appendChild(el("div",{class:"game-matches"},links));
    }
    if (!items.length && !gameLinks.length) {
      frag.appendChild(el("p", { class: "muted", style: "grid-column: 1 / -1", text: T.empty }));
      frag.appendChild(el("button",{class:"btn",type:"button",onClick:()=>{
        const search=document.getElementById("projectSearch");search.value="";
        document.querySelector('[data-filter="all"]').click();search.focus();
      }}, resetLabel));
      grid.appendChild(frag);
      return;
    }

    let currentCategory = null;

    items.forEach(it => {
      if (it.category === "maquette/idées" && currentCategory !== "maquette/idées") {
        currentCategory = "maquette/idées";
        const catTitle = el("h2", {
          style: "grid-column: 1 / -1; margin-top: 24px; margin-bottom: 8px; font-size: 24px; color: #e6f1ff; border-bottom: 1px solid #ffffff22; padding-bottom: 8px;",
          text: htmlLang === "en" ? "Mockups / Concepts" : htmlLang === "de" ? "Entwürfe / Konzepte" : "Maquettes / Idées"
        });
        frag.appendChild(catTitle);
      }
      frag.appendChild(makeCard(it));
    });
    grid.appendChild(frag);
  }
  // -------- Boot --------
  document.addEventListener("DOMContentLoaded", async () => {
    const entries = window.portfolioDataReady
      ? await window.portfolioDataReady
      : loadData();
    const items = [...entries].sort((a,b)=>Number(demos.has(b.id))-Number(demos.has(a.id)));
    const search=el("input",{type:"search",id:"projectSearch",placeholder:({fr:"Rechercher un projet ou une technologie",en:"Search projects or technologies",de:"Projekte oder Technologien suchen"})[htmlLang]});
    search.setAttribute("aria-label",search.placeholder);
    const grid=document.getElementById("portfolioGrid");
    grid.before(search);
    search.addEventListener("input",()=>renderGrid(filterPortfolio(items,activeFilter)));
    ensurePortfolioFilters(items);
    renderGrid(filterPortfolio(items, activeFilter));

    const anchor=location.hash.slice(1);
    if(items.some(item=>item.id===anchor)||anchor.startsWith("osselets-")){
      requestAnimationFrame(()=>document.getElementById(anchor)?.scrollIntoView({block:"start"}));
    }
    // Filet de sécurité : autres markups avec data-preview-url
    document.addEventListener("click", (e) => {
      const n = e.target.closest?.("[data-preview-url]");
      if (!n) return;
      e.preventDefault();
      openOverlay(n.getAttribute("data-preview-url"), n.getAttribute("data-title") || "");
    }, { passive: false });
  });
})();
