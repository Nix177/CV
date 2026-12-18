(() => {
  const select = document.querySelector('#journey-list');
  const entries = Array.from(document.querySelectorAll('.stop'));
  const show = i => {
    select.selectedIndex = (i + entries.length) % entries.length;
    entries.forEach((item,index) => item.hidden = index !== select.selectedIndex);
  };
  select.onchange = () => show(select.selectedIndex);
  document.querySelector('#previous').onclick = () => show(select.selectedIndex - 1);
  document.querySelector('#next').onclick = () => show(select.selectedIndex + 1);
  const toggle = document.querySelector('.pause');
  toggle.onclick = () => {
    const pause = toggle.textContent === 'Ⅱ';
    document.querySelector('.engine').style.animationPlayState = pause ? 'paused' : 'running';
    toggle.textContent = pause ? '▶' : 'Ⅱ';
    toggle.setAttribute('aria-label', pause ? toggle.dataset.play : toggle.dataset.pause);
  };
})();
