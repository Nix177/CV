(() => {
  const $ = id => document.getElementById(id);
  const lang = document.documentElement.lang;
  const [local,ai,failed,empty,dateLabel,original] = {
    fr:["Extrait original · score par mots-clés","Résumé IA","Flux indisponible.","Aucun article pour ces critères.","Collecte du","Lire l’article original"],
    en:["Source excerpt · keyword score","AI summary","Feed unavailable.","No items match your filters.","Updated","Read original article"],
    de:["Originalauszug · Stichwortwertung","KI-Zusammenfassung","Feed nicht verfügbar.","Keine passenden Artikel.","Aktualisiert am","Original lesen"]
  }[lang];
  const presets = {balanced:[35,35,15,15],research:[40,25,20,15],policy:[25,40,20,15]};
  const axes = ["research","policy","institution","impact"];
  const ranges = [...document.querySelectorAll('#weights input')];
  const params = new URLSearchParams(location.search);
  let page = 0, data;
  const profile = $("profile");
  const date = t => t ? new Date(t).toLocaleDateString(lang+"-CH") : "–";
  function el(type, content) {
    const node = document.createElement(type);
    node.textContent=content;
    return node;
  }
  function classify(item) {
    const text = [item.title, item.source,...(item.tags||[])].join(" ");
    if (/conference|workshop|webinar|congrès|colloque|webinaire|summit|symposium/i.test(text)) return "event";
    if (/arxiv|study|research|journal|étude|wissenschaft|scientific/i.test(text)) return "scientific";
    if (/tool|release|software|version|app |update|model|platform|outil/i.test(text)) return "tech_update";
    return "news";
  }
  function render() {
    $("thVal").textContent=$("th").value;
    ranges.forEach(n => n.nextElementSibling.textContent=n.value);
    if (!data) return;
    const url = new URL(location.href);
    url.searchParams.set("t",$("th").value);
    url.searchParams.set("profile",profile.value);
    for(const id of ["view","pageSize","catFilter"]){
      const input=$(id);
      if(input.value===input.options[0].value && id!=="pageSize" || id==="pageSize"&&input.value==="20")url.searchParams.delete(id);
      else url.searchParams.set(id,input.value);
    }
    if($("showMeta").checked)url.searchParams.set("meta","1");else url.searchParams.delete("meta");
    const relative=ranges.map(x=>x.value).join(",");
    if(relative===presets[profile.value].join(","))url.searchParams.delete("w");
    else url.searchParams.set("w",relative);

    const weights = ranges.map(n=>Number(n.value));
    const total = weights.reduce((a,b)=>a+b,0);
    const q = $("q").value.toLowerCase().trim();
    const type = $("catFilter").value;
    const byDay = $("view").value==="days";
    const results = data.items.map(item=>{
      const score = total ? Math.round(100 * axes.reduce((sum,axis,i) =>
        sum+weights[i]*Math.min(1, (item.breakdown?.[axis]||0)/(data.debug?.weightsUsed?.[axis]||1)),0)/total) : 0;
      return {...item,score};
    }).filter(item => item.score>=Number($("th").value) &&
      (!type || classify(item)===type) &&
      [item.title,item.source,item.snippet,item.summary_fr,item.summary_en,...(item.tags||[])].join(" ").toLowerCase().includes(q))
      .sort((a,b)=>b.score-a.score||Date.parse(b.published)-Date.parse(a.published));
    const days = [...new Set(results.map(x=>x.published?.slice(0,10)))].sort().reverse();
    const size = Number($("pageSize").value);
    const pages = Math.max(1, byDay ? days.length : Math.ceil(results.length/size));
    page = Math.min(pages-1, Math.max(0,page));
    if(page)url.searchParams.set("p",String(page+1));else url.searchParams.delete("p");
    if(location.href!==url.href)history.replaceState(null,"",url);
    const visible = byDay ? results.filter(x=>x.published?.slice(0,10)===days[page]) : results.slice(page*size,(page+1)*size);
    $("pageSize").disabled=byDay;
    $("status").textContent = dateLabel+" "+date(data.generatedAt)+" · "+results.length+" / "+data.items.length;
    $("position").textContent=byDay ? date(days[page]) : (page+1)+" / "+pages;
    $("prev").disabled=!page;
    $("next").disabled=page+1>=pages;
    $("grid").replaceChildren();
    if(!visible.length) $("grid").append(el("p",empty));
    for (const item of visible) {
      const article = el("article","");
      const link = el("a",item.title+" ↗");
      if (/^https?:\/\//i.test(item.url)) link.href=item.url;
      const h = el("h2","");
      h.append(link);
      const isAI = item.analysis==="ai";
      const caption = el("small",item.source+" · "+date(item.published)+" · "+item.score+"/100");
      const copy = isAI ? (lang==="fr" ? item.summary_fr : item.summary_en) : item.snippet;
      article.append(caption,h,el("p",copy || original),el("small",(isAI ? ai+(lang==="de"?" (EN)":"") : local)));
      if ($("showMeta").checked) article.append(el("p",[...(item.tags||[]),lang==="fr" ? item.reason : ""].filter(Boolean).join(" · ")));
      $("grid").append(article);
    }
  }
  function reset() { page=0; render(); }
  function preset() {
    ranges.forEach((n,i)=>n.value=presets[profile.value][i]);
    reset();
  }
  async function load() {
    try {
      const response = await fetch("/news/feed.json",{cache:"no-cache"});
      if (!response.ok) throw Error();
      data=await response.json();
      render();
    } catch { $("status").textContent=failed; }
  }
  $("next").onclick=()=>{ page++; render(); };
  $("prev").onclick=()=>{ page--; render(); };
  $("refresh").onclick=load;
  $("reset").onclick=preset;
  $("filters").oninput=reset;
  profile.onchange=preset;
  if (Object.hasOwn(presets,params.get("profile"))) profile.value=params.get("profile");
  $("th").value=params.get("t")??"65";
  preset();
  for(const id of ["view","pageSize","catFilter"]){
    const val=params.get(id);
    if(Array.from($(id).options).some(option=>option.value===val))$(id).value=val;
  }
  $("showMeta").checked=params.get("meta")==="1";
  const saved=(params.get("w")||"").split(",");
  if(saved.length===ranges.length&&saved.every(x=>/^\d{1,3}$/.test(x)&&+x<=100))ranges.forEach((n,i)=>n.value=saved[i]);
  if(/^\d{1,5}$/.test(params.get("p")))page=Math.max(0,Number(params.get("p"))-1);
  load();
})();
