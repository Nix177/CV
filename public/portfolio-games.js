(() => {
  const scripts = new Map();
  function script(path) {
    if (!scripts.has(path)) {
      scripts.set(path, new Promise((resolve, reject) => {
        const tag = document.createElement("script");
        tag.src = path;
        tag.onload = resolve;
        tag.onerror = () => { scripts.delete(path); reject(new Error(path)); };
        document.head.append(tag);
      }));
    }
    return scripts.get(path);
  }

  const react = ["/vendor/react.production.min.js", "/vendor/react-dom.production.min.js"];
  const games = {
    runner: [...react, "/osselets-runner.js"],
    l2: ["/osselets-level2.js"],
    l3: [...react, "/prototypes/vendor/three-0.147.0.min.js", "/prototypes/vendor/GLTFLoader-0.147.0.js",
          "/osselets-dice5.js", "/osselets-level3.js"]
  };
  const [loading,retry] = ({en:["Loading…","Try again"],de:["Lädt…","Erneut versuchen"]})[document.documentElement.lang] || ["Chargement…","Réessayer"];
  let dispose;
  for (const [key, paths] of Object.entries(games)) {
    const button = document.getElementById("btn-start-" + key);
    const cover = document.getElementById("cover-" + key);
    const root = document.getElementById("root-" + key);
    const label = button.textContent;
    const bar=root.parentElement.querySelector(".nt-game-bar");
    const stop=bar?.querySelector(".nt-stop");
    if(stop) stop.onclick=()=>{
      window.ntView.leave();
      dispose?.();
      dispose=null;
      button.focus();
    };
    button.onclick = async () => {
      dispose?.();
      dispose = null;
      const buttons = document.querySelectorAll('[id^="btn-start-"]');
      buttons.forEach(b => b.disabled = true);
      button.textContent = loading;
      try {
        for (const path of paths) await script(path);
        if (cover) cover.hidden = true;
        let cleanup;
        if (key === "l2") {
          const app = await window.OsseletsLevel2.mount(root);
          cleanup = () => app?.destroy?.();
        } else {
          const game = ReactDOM.createRoot(root);
          game.render(React.createElement(key === "runner" ? window.AstragalusRunner : window.AstragalusLevel3));
          cleanup = () => game.unmount();
        }
        dispose = () => {
          if(bar) bar.hidden=true;
          root.querySelectorAll("audio").forEach(el=>el.pause());
          cleanup();
          root.replaceChildren();
          if (cover) cover.hidden = false;
          button.disabled = false;

        };
        if(bar) bar.hidden=false;
        root.focus({preventScroll:true});
        root.parentElement.scrollIntoView({block:"nearest"});
        button.textContent = label;
      } catch (error) {
        if (cover) cover.hidden = false;
        button.textContent = retry;
        console.error("Game unavailable", error);
      } finally {
        buttons.forEach(b => b.disabled = b === button && !!dispose);
      }
    };
  }
})();
