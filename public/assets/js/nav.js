(() => {
  const nav = document.getElementById("nt-global-nav");
  if (!nav) return;
  const menus = nav.querySelectorAll("details");
  function close(except) {
    menus.forEach(m => { if (m !== except) m.open = false; });
  }
  menus.forEach(m => m.addEventListener("toggle", () => { if (m.open) close(m); }));
  document.addEventListener("click", e => { if (!nav.contains(e.target)) close(); });
  document.addEventListener("focusin", e => { if (!nav.contains(e.target)) close(); });
  nav.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      nav.querySelector("details[open] summary")?.focus();
      close();
    }
  });
})();
