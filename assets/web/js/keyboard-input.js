// keyboard-input.js: indicador de teclado e envio das teclas ao jogo.
// O EmulatorJS só escuta o teclado quando o foco está dentro da tela. Aqui as teclas do
// jogo são repassadas a partir da janela inteira, e o indicador mostra se estão chegando.

function kbdState() {
  if (!document.hasFocus()) return 'window';
  const el = document.activeElement;
  if (el && el.closest && el.closest('dialog[open]')) return 'field';
  if (el && (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) || el.isContentEditable)) return 'field';
  return 'active';
}

function refreshKbd() {
  const st = kbdState();
  document.querySelectorAll('.kbd-ind').forEach((el) => {
    el.dataset.state = st;
    el.querySelector('.kbd-text').textContent = KBD_TEXT[st];
  });
  document.body.classList.toggle('kbd-off', st !== 'active');
}

function trackKey(e) {
  if (!gameKeyCodes.has(e.keyCode)) return;
  if (e.type === 'keydown') heldKeys.add(e.keyCode);
  else heldKeys.delete(e.keyCode);
  // Atrasa o apagar para toques rápidos ficarem visíveis
  clearTimeout(busyTimer);
  busyTimer = setTimeout(() => {
    document.querySelectorAll('.kbd-ind').forEach((el) => el.classList.toggle('busy', heldKeys.size > 0));
  }, e.type === 'keydown' ? 0 : 160);
}

function releaseHeldKeys() {
  heldKeys.clear();
  clearTimeout(busyTimer);
  document.querySelectorAll('.kbd-ind').forEach((el) => el.classList.remove('busy'));
}

function emuMenuIsOpen() {
  const emu = window.EJS_emulator;
  if (!emu) return false;
  const visible = (el) => !!el && el.style.display !== 'none';
  return !!emu.settingsMenuOpen || visible(emu.settingsMenu) || visible(emu.controlMenu);
}

// Manda a tecla direto ao núcleo, mesmo sem foco na tela do jogo
function forwardKey(e) {
  const gm = getGM();
  KEY_ACTIONS.forEach((a) => {
    if (!a.custom && KEYCODE_BY_NAME[keyMap[a.id]] === e.keyCode) {
      gm.simulateInput(0, a.idx, e.type === 'keyup' ? 0 : 1);
    }
  });
}

['focus', 'blur'].forEach((ev) =>
  window.addEventListener(ev, () => {
    releaseHeldKeys();
    refreshKbd();
  })
);
document.addEventListener('focusin', refreshKbd);
document.addEventListener('focusout', () => setTimeout(refreshKbd, 0));
document.addEventListener('visibilitychange', () => {
  releaseHeldKeys();
  refreshKbd();
});

window.addEventListener('keydown', (e) => {
  if (listening) return;
  const isGameKey = gameKeyCodes.has(e.keyCode);
  const isSpeedKey = e.keyCode === KEYCODE_BY_NAME[keyMap.ff];
  if (!isGameKey && !isSpeedKey) return;
  if (kbdState() !== 'active') return;
  if (!emuReady || emuMenuIsOpen()) return;
  e.preventDefault();
  if (isSpeedKey) {
    if (!e.repeat) {
      speedActive = !speedActive;
      applySpeed();
    }
    return;
  }
  trackKey(e);
  if (!e.repeat && !game.contains(e.target)) forwardKey(e);
}, true);

// O keyup sempre é repassado, para nenhuma tecla ficar "presa" no jogo
window.addEventListener('keyup', (e) => {
  if (listening) return;
  if (!gameKeyCodes.has(e.keyCode)) return;
  trackKey(e);
  if (emuReady && !game.contains(e.target)) forwardKey(e);
}, true);
