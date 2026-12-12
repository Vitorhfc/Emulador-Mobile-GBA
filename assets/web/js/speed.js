// speed.js: aceleração (fast-forward): painel de velocidade e integração com o núcleo.

function clampSpeed(v) {
  const n = parseFloat(v);
  if (isNaN(n)) return SPEED_DEFAULT;
  return Math.min(SPEED_MAX, Math.max(SPEED_MIN, n));
}

function fmtSpeed(v) {
  return (Number.isInteger(v) ? v : v.toFixed(1)).toString().replace('.', ',') + 'x';
}

function applySpeed() {
  const gm = getGM();
  if (emuReady && gm) {
    // O núcleo só relê a proporção com a aceleração desligada: desliga, ajusta e religa
    clearTimeout(ffTimer);
    try {
      gm.toggleFastForward(0);
      if (speedActive) {
        gm.setFastForwardRatio(speedValue);
        ffTimer = setTimeout(() => {
          if (speedActive) gm.toggleFastForward(1);
        }, 30);
      }
    } catch (err) {
      console.warn('Falha ao ajustar a velocidade:', err);
    }
  }
  const emu = window.EJS_emulator;
  if (emu) emu.isFastForward = speedActive;
  updateSpeedUI();
}

function updateSpeedUI() {
  speedToggle.setAttribute('aria-pressed', String(speedActive));
  speedToggle.querySelector('span').textContent = speedActive ? 'Acelerando' : 'Acelerar';
  $('speedKeyHint').textContent = prettyKey(keyMap.ff);
  speedStatus.textContent = speedActive
    ? 'Acelerado: ' + fmtSpeed(speedValue)
    : 'Velocidade normal (1x)';
  $('roSpeed').classList.toggle('active', speedActive);
  $('roSpeedText').textContent = speedActive ? fmtSpeed(speedValue) : '1x';
}

function setSpeed(v, persist) {
  speedValue = clampSpeed(v);
  const preset = speedSegBtns.find((b) => b.dataset.speed !== 'custom' && parseFloat(b.dataset.speed) === speedValue);
  speedSegBtns.forEach((b) => b.setAttribute('aria-pressed', String(preset ? b === preset : b.dataset.speed === 'custom')));
  speedCustomWrap.hidden = !!preset;
  if (!preset) speedCustom.value = speedValue;
  if (persist) storageSet(STORAGE.speed, String(speedValue));
  applySpeed();
}

function restoreSpeed() {
  setSpeed(parseFloat(storageGet(STORAGE.speed)) || SPEED_DEFAULT, false);
}

speedToggle.addEventListener('click', () => {
  speedActive = !speedActive;
  applySpeed();
});

speedSegBtns.forEach((b) =>
  b.addEventListener('click', () => {
    if (b.dataset.speed === 'custom') {
      setSpeed(speedCustom.value || speedValue, false);
      speedCustomWrap.hidden = false;
      speedCustom.focus();
      speedCustom.select();
    } else {
      setSpeed(b.dataset.speed, true);
    }
  })
);

speedCustom.addEventListener('change', () => {
  speedCustom.value = clampSpeed(speedCustom.value);
  setSpeed(speedCustom.value, true);
});
