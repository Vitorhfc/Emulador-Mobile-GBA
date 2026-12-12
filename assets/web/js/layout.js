// layout.js: modo maximizado e gaveta de painéis.

// Avisa o emulador que o tamanho da área do jogo mudou
function nudgeResize() {
  requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
}

function showExitBtn() {
  document.body.classList.add('show-exit');
  clearTimeout(exitTimer);
  exitTimer = setTimeout(() => document.body.classList.remove('show-exit'), 2500);
}

// Esconde topo, painéis e barra, deixando só o jogo ocupando a janela
function setImmersive(on) {
  document.body.classList.toggle('immersive', on);
  document.body.classList.remove('drawer-open');
  fsToggle.setAttribute('aria-pressed', String(on));
  if (on) {
    // Tira o foco de botões e campos para o teclado ir direto ao jogo
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    showExitBtn();
  } else {
    clearTimeout(exitTimer);
    document.body.classList.remove('show-exit');
  }
  nudgeResize();
  refreshKbd();
}

function setDrawer(open) {
  document.body.classList.toggle('drawer-open', open);
  nudgeResize();
}

fsToggle.addEventListener('click', () => setImmersive(true));
$('fsExit').addEventListener('click', () => setImmersive(false));

['pointermove', 'pointerdown', 'touchstart'].forEach((ev) =>
  window.addEventListener(ev, () => {
    if (document.body.classList.contains('immersive')) showExitBtn();
  }, { passive: true })
);

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.body.classList.contains('immersive')) setImmersive(false);
});

$('panelToggle').addEventListener('click', () => setDrawer(!document.body.classList.contains('drawer-open')));
$('drawerClose').addEventListener('click', () => setDrawer(false));
$('drawerBackdrop').addEventListener('click', () => setDrawer(false));
