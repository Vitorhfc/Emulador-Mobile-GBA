// key-remap.js: painel de teclas: remapear, restaurar o padrão e aplicar ao jogo em execução.

function saveKeys() {
  storageSet(STORAGE.keys, JSON.stringify(keyMap));
}

function onKeysChanged() {
  gameKeyCodes = new Set(
    KEY_ACTIONS.filter((a) => !a.custom).map((a) => KEYCODE_BY_NAME[keyMap[a.id]])
  );
  updateSpeedUI();
}

// Formato lido pelo EmulatorJS antes de iniciar o jogo
function buildDefaultControls(map) {
  const player = {};
  KEY_ACTIONS.filter((a) => !a.custom).forEach((a) => {
    player[a.idx] = { value: map[a.id], value2: a.pad };
  });
  // O EmulatorJS percorre os 4 jogadores; 1-3 ficam vazios
  return { 0: player, 1: {}, 2: {}, 3: {} };
}

// Aplica as teclas no jogo que já está rodando
function applyKeysLive() {
  const emu = window.EJS_emulator;
  if (!emuReady || !emu || !emu.controls || !emu.controls[0]) return;
  try {
    KEY_ACTIONS.filter((a) => !a.custom).forEach((a) => {
      const c = emu.controls[0][a.idx];
      if (c) c.value = KEYCODE_BY_NAME[keyMap[a.id]];
    });
  } catch (err) {
    console.warn('Falha ao aplicar teclas ao vivo:', err);
  }
}

function setKeyStatus(msg, isError) {
  keyStatus.textContent = msg;
  keyStatus.classList.toggle('error', !!isError);
}

function renderKeys() {
  keyGrid.innerHTML = '';
  KEY_GROUPS.forEach(([title, ids]) => {
    const head = document.createElement('div');
    head.className = 'key-group';
    head.textContent = title;
    keyGrid.appendChild(head);
    ids.forEach((id) => {
      const a = KEY_ACTIONS.find((x) => x.id === id);
      const row = document.createElement('div');
      row.className = 'key-row';
      row.dataset.action = a.id;
      const label = document.createElement('span');
      label.className = 'key-label';
      label.textContent = a.label;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn key-btn';
      btn.textContent = prettyKey(keyMap[a.id]);
      btn.setAttribute('aria-label', 'Mudar tecla de ' + a.label);
      btn.addEventListener('click', () => startListening(a.id, btn));
      row.append(label, btn);
      keyGrid.appendChild(row);
    });
  });
}

function startListening(id, btn) {
  stopListening();
  listening = { id, btn };
  btn.classList.add('listening');
  btn.textContent = 'Aperte…';
  setKeyStatus('Aperte a nova tecla para "' + KEY_ACTIONS.find((a) => a.id === id).label + '" (Esc cancela).');
}

function stopListening() {
  if (!listening) return;
  listening = null;
  renderKeys();
}

// Captura antes do emulador, para a tecla não virar comando no jogo
window.addEventListener('keydown', (e) => {
  if (!listening) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (e.keyCode === 27) { // Esc
    stopListening();
    setKeyStatus(KEY_HINT);
    return;
  }
  const name = KEY_NAMES[e.keyCode];
  if (!name) {
    setKeyStatus('Essa tecla não é suportada. Tente outra.', true);
    return;
  }
  const id = listening.id;
  const other = KEY_ACTIONS.find((a) => a.id !== id && keyMap[a.id] === name);
  let msg = KEY_ACTIONS.find((a) => a.id === id).label + ' = ' + prettyKey(name);
  if (other) {
    keyMap[other.id] = keyMap[id]; // troca as duas para não ficar tecla duplicada
    msg += ' (trocada com ' + other.label + ')';
  }
  keyMap[id] = name;
  saveKeys();
  onKeysChanged();
  applyKeysLive();
  listening = null;
  renderKeys();
  setKeyStatus(msg);
}, true);

window.addEventListener('keyup', (e) => {
  if (listening) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);

$('keysReset').addEventListener('click', () => {
  listening = null;
  keyMap = defaultKeys();
  storageRemove(STORAGE.keys);
  onKeysChanged();
  applyKeysLive();
  renderKeys();
  setKeyStatus('Teclas restauradas para o padrão.');
});
