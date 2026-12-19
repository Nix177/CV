// Keep the live canvas, iframe and audio nodes mounted when changing views.
(() => {
  let active;
  const labels = () => ({
    en: ["Full screen","Exit full screen","Stop game"],
    de: ["Vollbild","Vollbild beenden","Spiel beenden"]
  }[document.documentElement.lang.slice(0,2)] || ["Plein écran","Réduire","Quitter le jeu"]);
  function leave() {
    if (!active) return;
    const {host,button,muted,position} = active;
    active = null;
    if (document.fullscreenElement === host) document.exitFullscreen().catch(()=>{});
    host.classList.remove("nt-expanded");
    document.documentElement.classList.remove("nt-locked");
    muted.forEach(el=>el.inert=false);
    button.setAttribute("aria-pressed","false");
    button.textContent = labels()[0];
    host.scrollTop = position;
    button.focus({preventScroll:true});
  }
  function attach(host,bar) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "nt-view";
    button.textContent = labels()[0];
    button.setAttribute("aria-pressed","false");
    bar.append(button);
    button.onclick = () => {
      if (active) return leave();
      const muted = [];
      for(let node=host;node!==document.body;node=node.parentElement){
        for(const sibling of node.parentElement.children){
          if(sibling!==node && !sibling.inert && sibling instanceof HTMLElement) {
            sibling.inert=true;
            muted.push(sibling);
          }
        }
      }
      active = {host,button,muted,position:host.scrollTop};
      host.classList.add("nt-expanded");
      document.documentElement.classList.add("nt-locked");
      button.setAttribute("aria-pressed","true");
      button.textContent = labels()[1];
      if(document.fullscreenEnabled && host.requestFullscreen)
        host.requestFullscreen().catch(()=>{}); // Inline viewport on iOS or denied requests.
    };
    return button;
  }
  document.addEventListener("fullscreenchange",()=> {
    if (active && !document.fullscreenElement) leave();
  });
  document.addEventListener("keydown",e=>{
    if(active && e.key==="Escape"){e.stopImmediatePropagation();leave();}
  },true);
  const panel = document.querySelector("#pfOverlay .pf-panel");
  if(panel){
    const head=panel.querySelector(".pf-head");
    const expand=attach(panel,head);
    head.append(panel.querySelector("#pfClose"));
    const link=document.createElement("a");
    link.id="pfVisit";
    link.className="nt-view";
    link.target="_blank";
    link.rel="noopener noreferrer";
    link.textContent=({en:"Visit",de:"Besuchen"})[document.documentElement.lang]||"Visiter";
    head.insertBefore(link,expand);
  }
  for(const wrap of document.querySelectorAll(".game-wrap")){
    const bar=document.createElement("div");
    bar.className="nt-game-bar";
    bar.hidden=true;
    wrap.prepend(bar);
    attach(wrap,bar);
    const stop=document.createElement("button");
    stop.type="button";
    stop.textContent=labels()[2];
    stop.className="nt-view nt-stop";
    bar.append(stop);
  }
  const host=document.querySelector(".gh-canvas-box, #mission, #chatBox, #ff_root, .assistant-layout, main.shell");
  if(host){
    const bar=document.createElement("div");
    bar.className="nt-game-bar";
    host.prepend(bar);
    const btn=attach(host,bar);
    new MutationObserver(()=>btn.textContent=labels()[Number(active?.host===host)])
      .observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  }
  window.ntView={leave};
})();
