// rom-loader.js: escolha da ROM (clique/arraste), validação e inicialização do EmulatorJS.

function showError(msg) {
  $('error').textContent = msg;
  $('error').hidden = false;
}

function setChip(text, on) {
  $('statusText').textContent = text;
  $('led').classList.toggle('on', !!on);
}

function startEmulator(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (!VALID_EXT.includes(ext)) {
    showError('Formato inválido. Use .gba, .zip ou .7z');
    return;
  }

  $('error').hidden = true;
  dropzone.hidden = true;
  $('stage').hidden = false;
  $('romName').textContent = file.name;
  document.body.classList.add('playing');
  setChip('Carregando…', false);

  // Configuração global lida pelo loader do EmulatorJS
  window.EJS_player = '#game';
  window.EJS_core = 'gba';
  window.EJS_gameUrl = URL.createObjectURL(file);
  window.EJS_gameName = file.name.replace(/\.[^.]+$/, '');
  window.EJS_pathtodata = EJS_CDN;
  window.EJS_startOnLoaded = true;
  window.EJS_color = '#c2371f';
  window.EJS_language = 'pt-BR';
  window.EJS_onGameStart = onGameStart;
  window.EJS_defaultControls = buildDefaultControls(keyMap);
  window.EJS_hideSettings = ['ff-ratio']; // a velocidade é controlada pelo painel do site

  const script = document.createElement('script');
  script.src = EJS_CDN + 'loader.js';
  script.onerror = () => {
    $('stage').hidden = true;
    dropzone.hidden = false;
    document.body.classList.remove('playing');
    setChip('Aguardando ROM', false);
    showError('Não consegui carregar o emulador. Verifique sua internet.');
  };
  document.body.appendChild(script);
}

function onGameStart() {
  emuReady = true;
  installEmuHooks(window.EJS_emulator);
  speedToggle.disabled = false;
  saveImportBtn.disabled = false;
  saveExportBtn.disabled = false;
  saveDriveBtn.disabled = false;
  syncPlayUI();
  applySpeed();
  refreshKbd();
}

dropzone.addEventListener('click', () => romInput.click());
dropzone.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    romInput.click();
  }
});
romInput.addEventListener('change', () => {
  if (romInput.files[0]) startEmulator(romInput.files[0]);
});

['dragenter', 'dragover'].forEach((ev) =>
  dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropzone.classList.add('drag');
  })
);
['dragleave', 'drop'].forEach((ev) =>
  dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropzone.classList.remove('drag');
  })
);
dropzone.addEventListener('drop', (e) => {
  const file = e.dataTransfer.files[0];
  if (file) startEmulator(file);
});

// Recarregar a página é o jeito mais limpo de reiniciar o emulador
$('changeRom').addEventListener('click', () => location.reload());
