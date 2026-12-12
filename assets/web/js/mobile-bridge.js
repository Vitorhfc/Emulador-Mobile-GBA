// mobile-bridge.js: ponte entre o site e o app Flutter (WebView).
// Só age quando window.__GBA_APP__ existe (injetado pelo app). No navegador comum não muda nada.
// Troca por nome funções globais de outros módulos (startEmulator, downloadSave, requestDriveToken...)
// e substitui os seletores de arquivo por seletores nativos.

const IN_APP = !!window.__GBA_APP__;
const IS_TOUCH = IN_APP || window.matchMedia('(pointer: coarse)').matches;

document.body.classList.toggle('app', IN_APP);
document.body.classList.toggle('touch', IS_TOUCH);

// Sem configuração do emulador no celular: tira os botões de ajustes e de gamepad da barra
if (IS_TOUCH) {
  ['gamepadBtn', 'settingsBtn'].forEach((id) => { const b = $(id); if (b) b.remove(); });
}

// Chama uma função nativa do app. Sem app, resolve com null.
function native(name, ...args) {
  const w = window.flutter_inappwebview;
  if (!w || !w.callHandler) return Promise.resolve(null);
  return w.callHandler(name, ...args).catch((err) => {
    console.warn('Falha na chamada nativa ' + name + ':', err);
    return null;
  });
}

(function () {
  if (!IN_APP) return;

  const b64ToBytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const bytesToB64 = (bytes) => {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(s);
  };

  // Reiniciar sem querer (o botão fica perto de pausar) apagaria o progresso não salvo
  $('restartBtn').addEventListener('click', (e) => {
    if (!confirm('Reiniciar o jogo? O progresso que não foi salvo será perdido.')) e.stopImmediatePropagation();
  }, true);

  // Segurar o dedo na tela do jogo não abre o menu de contexto do EmulatorJS
  document.addEventListener('contextmenu', (e) => e.preventDefault(), true);

  // ---------- ROM: seletor nativo; o arquivo vem do servidor local do app ----------
  async function pickRomNative() {
    const res = await native('pickRom');
    if (!res) return; // cancelou
    if (res.error) { showError(res.error); return; }
    try {
      const r = await fetch(res.url);
      if (!r.ok) throw new Error('http ' + r.status);
      startEmulator(new File([await r.blob()], res.name));
    } catch (err) {
      console.warn('Falha ao abrir a ROM:', err);
      showError('Não consegui abrir a ROM escolhida.');
    }
  }
  // rom-loader.js chama romInput.click() ao tocar no cartucho
  romInput.click = pickRomNative;

  // ---------- Save: importar ----------
  async function pickSaveNative() {
    const res = await native('pickSave');
    if (!res) return;
    if (res.error) { setSaveStatus(res.error, true); return; }
    importSave(b64ToBytes(res.data), 'o arquivo "' + res.name + '"');
  }
  // save.js chama saveFileInput.click() no botão Importar
  saveFileInput.click = pickSaveNative;

  // ---------- Save: exportar (folha de compartilhamento do sistema) ----------
  window.downloadSave = async function (data) {
    return (await native('shareSave', saveFileName(), bytesToB64(data))) === true;
  };

  // ---------- Google Drive: login nativo no lugar do GIS (bloqueado em WebView) ----------
  window.loadGIS = () => Promise.resolve();
  window.requestDriveToken = async function () {
    const res = await native('googleSignIn');
    if (!res || res.error) {
      const err = new Error((res && res.error) || 'native-null');
      err.detail = (res && res.detail) || '';
      throw err;
    }
    if (res.email) driveEmail = res.email; // o tokeninfo não devolve e-mail só com o escopo do Drive
    return { token: res.token, expiresIn: Number(res.expiresIn) || 0 };
  };
  $('driveDisconnect').addEventListener('click', () => native('googleSignOut'));

  const baseDriveError = driveErrorMessage;
  window.driveErrorMessage = function (err) {
    const m = String((err && err.message) || err || '');
    const detail = String((err && err.detail) || '');
    if (m.indexOf('native-') === 0) {
      const code = m.slice(7);
      const tail = detail ? ' Detalhe: ' + detail : '';
      // ApiException 10 = DEVELOPER_ERROR: pacote/SHA-1 do app não batem com o OAuth do Google Cloud
      if (/ApiException:\s*10\b|DEVELOPER_ERROR/i.test(detail)) {
        return 'O Google recusou este app (erro 10). No Google Cloud, o cliente OAuth "Android" precisa do pacote br.com.gbaplayer.gba_player e do SHA-1 da chave que assinou este APK.';
      }
      if (/ApiException:\s*12500\b/.test(detail)) {
        return 'O login falhou (12500). Na tela de consentimento OAuth, defina o e-mail de suporte e adicione sua conta em "Usuários de teste".' + tail;
      }
      if (code === 'network_error' || /ApiException:\s*7\b/.test(detail)) {
        return 'Sem conexão para falar com o Google. Verifique sua internet.';
      }
      return 'Falha no login do Google neste aparelho (' + code + ').' + tail;
    }
    return baseDriveError(err);
  };

  // ---------- Estado do app: tela acesa durante o jogo e modo imersivo ----------
  const baseStart = startEmulator;
  window.startEmulator = function (file) {
    window.EJS_defaultOptions = { 'virtual-gamepad': 'disabled' }; // usamos os controles de touch-controls.js
    baseStart(file);
    if (document.body.classList.contains('playing')) native('setPlaying', true);
  };

  const baseImmersive = setImmersive;
  window.setImmersive = function (on) {
    baseImmersive(on);
    native('setImmersive', !!on);
  };

  // ---------- Ganchos chamados pelo Flutter ----------
  // Botão voltar: devolve true se algo foi fechado.
  window.__appBack = function () {
    if (driveDialog.open) { driveDialog.close(); return true; }
    if (document.body.classList.contains('drawer-open')) { setDrawer(false); return true; }
    if (document.body.classList.contains('immersive')) { setImmersive(false); return true; }
    return false;
  };

  // App em segundo plano: pausa o jogo e retoma ao voltar (só se foi o app que pausou)
  let pausedByApp = false;
  window.__appPause = function () {
    const emu = window.EJS_emulator;
    if (emuReady && emu && !emu.paused) {
      emu.togglePlaying();
      pausedByApp = true;
    }
  };
  window.__appResume = function () {
    const emu = window.EJS_emulator;
    if (pausedByApp && emuReady && emu && emu.paused) emu.togglePlaying();
    pausedByApp = false;
  };
})();
