// emu-controls.js: botões do emulador (pausar, reiniciar, estado, ajustes) e hooks no EmulatorJS.

function syncPlayUI() {
  const paused = !!(window.EJS_emulator && window.EJS_emulator.paused);
  playToggle.setAttribute('aria-pressed', String(paused));
  const label = paused ? 'Retomar' : 'Pausar';
  playToggle.setAttribute('aria-label', label);
  playToggle.title = label;
  if (emuReady) {
    const text = paused ? 'Pausado' : 'Em execução';
    $('roStateText').textContent = text;
    setChip(text, true);
  }
}

// A barra do EmulatorJS fica escondida, exceto no modo maximizado ou com um menu dele aberto
function syncEmuMenu() {
  const emu = window.EJS_emulator;
  if (!emuReady || !emu) return;
  const open = emuMenuIsOpen();
  document.body.classList.toggle('emu-menu', open);
  if (!open) emu.menu.close();
}

function observeEmuMenu(el) {
  if (el) new MutationObserver(syncEmuMenu).observe(el, { attributes: true, attributeFilter: ['style'] });
}

function barButton(name) {
  const emu = window.EJS_emulator;
  return emu && emu.elements.bottomBar[name] && emu.elements.bottomBar[name][0];
}

function openEmuMenu(button) {
  if (IS_TOUCH) return; // no celular não há menu de configuração do emulador
  const emu = window.EJS_emulator;
  if (!emuReady || !emu || !button) return;
  document.body.classList.add('emu-menu');
  emu.menu.open(true);
  button.click();
  syncEmuMenu();
}

// Sincroniza a interface do site quando o próprio EmulatorJS muda algo
function installEmuHooks(emu) {
  const origOption = emu.changeSettingOption;
  emu.changeSettingOption = function (key, value) {
    const out = origOption.call(this, key, value);
    if (key === 'fastForward') {
      speedActive = value === 'enabled';
      applySpeed();
    }
    return out;
  };
  const origTogglePlaying = emu.togglePlaying;
  emu.togglePlaying = function (dontUpdate) {
    origTogglePlaying.call(this, dontUpdate);
    syncPlayUI();
  };
  if (emu.getSettingValue('fastForward') === 'enabled') speedActive = true;
  observeEmuMenu(emu.settingsMenu);
  observeEmuMenu(emu.controlMenu);
}

playToggle.addEventListener('click', () => {
  const emu = window.EJS_emulator;
  if (emuReady && emu) emu.togglePlaying();
});
$('restartBtn').addEventListener('click', () => {
  const gm = getGM();
  if (!emuReady || !gm) return;
  gm.restart();
  setTimeout(applySpeed, 500);
});
$('stateSave').addEventListener('click', () => { const b = barButton('saveState'); if (b) b.click(); });
$('stateLoad').addEventListener('click', () => { const b = barButton('loadState'); if (b) b.click(); });
$('gamepadBtn').addEventListener('click', () => openEmuMenu(barButton('gamepad')));
$('settingsBtn').addEventListener('click', () => openEmuMenu(barButton('settings')));
