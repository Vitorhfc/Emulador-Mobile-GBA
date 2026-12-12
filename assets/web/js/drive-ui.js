// drive-ui.js: Google Drive: janela de diálogo, login, link da pasta, lista de ROMs e saves e ações (jogar, importar, enviar, sair).

function setDriveMsg(msg, isError) {
  driveMsg.textContent = msg;
  driveMsg.classList.toggle('error', !!isError);
  driveMsg.hidden = !msg;
}

function fmtDriveDate(iso) {
  const d = new Date(iso);
  return isNaN(d) ? '' : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function fmtDriveSize(bytes) {
  const n = Number(bytes);
  if (!n) return '';
  if (n >= 1048576) return (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
  return Math.max(1, Math.round(n / 1024)) + ' KB';
}

// Mostra o botão de login ou a conta conectada
function showDriveAccount() {
  const on = driveTokenValid();
  driveConnect.hidden = on;
  driveConnected.hidden = !on;
  if (!on) return;
  const who = $('driveWho');
  who.textContent = '';
  const led = document.createElement('i');
  led.className = 'led on';
  const text = document.createElement('span');
  const until = 'até ' + new Date(driveTokenExp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  text.textContent = (driveEmail || 'Conectado') + ' · ' + until;
  who.title = text.textContent;
  who.append(led, text);
}

// Enviar/baixar o save do jogo atual só faz sentido com o emulador rodando
function syncDriveButtons() {
  $('driveUpload').disabled = !emuReady;
  $('driveDownload').disabled = !emuReady;
}

function buildDriveItem(file, label, enabled, current, onClick) {
  const li = document.createElement('li');
  li.className = 'drive-item' + (current ? ' current' : '');
  const name = document.createElement('span');
  name.className = 'drive-name';
  name.textContent = file.name;
  name.title = file.name;
  const meta = document.createElement('span');
  meta.className = 'drive-meta';
  meta.textContent = [fmtDriveSize(file.size), fmtDriveDate(file.modifiedTime), current ? 'deste jogo' : '']
    .filter(Boolean).join(' · ');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn';
  btn.textContent = label;
  btn.disabled = !enabled;
  btn.addEventListener('click', () => onClick(btn, file));
  li.append(name, meta, btn);
  return li;
}

function fillDriveList(list, files, emptyText, build) {
  list.textContent = '';
  if (!files.length) {
    const li = document.createElement('li');
    li.className = 'drive-empty';
    li.textContent = emptyText;
    list.appendChild(li);
    return;
  }
  files.forEach((f) => list.appendChild(build(f)));
}

function renderDriveList(files) {
  const roms = files.filter((f) => VALID_EXT.includes(driveExt(f.name)));
  const saves = files.filter((f) => DRIVE_SAVE_EXT.includes(driveExt(f.name)));
  const currentName = emuReady ? saveFileName().toLowerCase() : '';

  driveFiles.hidden = false;
  driveRomNote.hidden = !emuReady;
  driveSaveNote.hidden = emuReady;
  fillDriveList(driveRomList, roms, 'Nenhuma ROM (.gba, .zip, .7z) nesta pasta.', (f) =>
    buildDriveItem(f, 'Jogar', !emuReady, false, openDriveRom));
  fillDriveList(driveSaveList, saves, 'Nenhum save (.sav, .srm) nesta pasta.', (f) =>
    buildDriveItem(f, 'Importar', emuReady, f.name.toLowerCase() === currentName, importDriveSave));

  let text = 'Pasta "' + driveFolderTitle + '": ' + roms.length + ' ROM(s) e ' + saves.length + ' save(s).';
  if (emuReady) {
    const mine = saves.find((f) => f.name.toLowerCase() === currentName);
    text += mine ? ' Cópia deste jogo: ' + fmtDriveDate(mine.modifiedTime) + '.' : ' Este jogo ainda não tem cópia nela.';
  }
  $('driveInfo').textContent = text;
  syncDriveButtons();
}

// Lê a pasta do link (com ou sem login) ou, logado e sem link, a pasta padrão
async function refreshDriveList() {
  const info = $('driveInfo');
  const linked = driveLinkedFolder();
  driveFolderInput.value = driveFolderLink();
  if (!linked && !driveTokenValid()) {
    driveFiles.hidden = true;
    info.textContent = 'Cole o link de uma pasta ou entre com o Google.';
    return;
  }
  info.textContent = 'Lendo a pasta…';
  try {
    let folder = linked;
    if (linked) {
      driveFolderTitle = await getDriveFolderName(linked);
    } else {
      driveFolderTitle = DRIVE_FOLDER;
      folder = await findDriveFolder(DRIVE_FOLDER);
      if (!folder) {
        renderDriveList([]);
        info.textContent = 'A pasta "' + DRIVE_FOLDER + '" ainda não existe no seu Drive. Ela é criada quando você envia um save.';
        return;
      }
    }
    renderDriveList(await listDriveFolder(folder));
  } catch (err) {
    driveFiles.hidden = true;
    info.textContent = '';
    throw err;
  }
}

function openDriveRom(btn, file) {
  return runDriveAction(btn, 'Baixando "' + file.name + '" (' + fmtDriveSize(file.size) + ')', async () => {
    const bytes = await downloadDriveFile(file);
    if (document.body.classList.contains('playing')) return 'Já há um jogo em andamento.';
    driveDialog.close();
    startEmulator(new File([bytes], file.name));
    return null;
  });
}

function importDriveSave(btn, file) {
  return runDriveAction(btn, 'Baixando "' + file.name + '"', async () => {
    const bytes = await downloadDriveFile(file);
    return (await importSave(bytes, 'o save "' + file.name + '"')) ? 'Save "' + file.name + '" importado.' : null;
  });
}

function handleDriveError(err) {
  console.warn('Falha no Google Drive:', err);
  showDriveAccount();
  setDriveMsg(driveErrorMessage(err), true);
}

function openDriveDialog() {
  showDriveAccount();
  setDriveMsg('');
  driveFolderInput.value = driveFolderLink();
  syncDriveButtons();
  driveDialog.showModal();
  if (GOOGLE_CLIENT_ID) loadGIS().catch(() => {}); // deixa o login pronto para abrir sem atraso
  refreshDriveList().catch(handleDriveError);
}

function driveErrorMessage(err) {
  const m = String((err && err.message) || err || '');
  const logged = driveTokenValid();
  if (m === 'gis') return 'Não consegui carregar o login do Google. Verifique sua internet.';
  if (m === 'popup_closed_by_user' || m === 'popup_closed' || m === 'access_denied') return 'Login com o Google cancelado.';
  if (m === 'popup_failed_to_open' || m === 'popup') return 'O navegador bloqueou a janela de login. Libere pop-ups para este site e tente de novo.';
  if (m === 'drive-noclient') return 'O login com o Google ainda não foi configurado neste site.';
  if (m === 'drive-nokey') return 'Este site ainda não lê pastas sem login. Entre com o Google para abrir a pasta.';
  if (m === 'drive-badlink') return 'Esse link não é de uma pasta do Drive. Copie o link da pasta (drive.google.com/drive/folders/…).';
  if (m === 'drive-notfolder') return 'Esse link é de um arquivo, não de uma pasta.';
  if ((m === 'drive-403' || m === 'drive-404') && !logged) {
    return 'Não consegui abrir a pasta. Ela precisa estar compartilhada como "Qualquer pessoa com o link", ou entre com o Google.';
  }
  if (m === 'drive-404') return 'Pasta não encontrada ou sem acesso para esta conta.';
  if (m === 'drive-403') return 'O Google Drive negou o acesso. Confira se esta conta pode editar a pasta.';
  if (m === 'drive-401') return 'A conexão com o Google expirou. Entre de novo.';
  if (/^drive-/.test(m)) return 'O Google Drive recusou a operação (' + m.slice(6) + ').';
  return 'Erro ao falar com o Google Drive. Veja o console (F12).';
}

async function loginWithGoogle() {
  const res = await requestDriveToken(driveEmail);
  const info = await tokenInfo(res.token);
  driveToken = res.token;
  driveTokenExp = Date.now() + Math.max(60, (res.expiresIn || info.expiresIn || 3300) - 60) * 1000;
  driveEmail = info.email || driveEmail;
  showDriveAccount();
}

// Leitura de pasta pública dispensa login; gravar (ou ler sem link) exige
async function ensureDrive(write) {
  if (driveTokenValid()) return;
  if (!write && driveLinkedFolder() && GOOGLE_API_KEY) return;
  await loginWithGoogle();
}

// No app, a chave de API do site pode estar restrita ao domínio do site e recusar a origem
// local (403/404 em pasta pública). Numa ação do usuário, pede o login e repete com o token,
// que não depende da chave.
async function withLoginFallback(action) {
  try {
    return await action();
  } catch (err) {
    const m = String((err && err.message) || err || '');
    const retry = window.__GBA_APP__ && !driveTokenValid() &&
      (m === 'drive-403' || m === 'drive-404' || m === 'drive-401');
    if (!retry) throw err;
    setDriveMsg('Abrindo o login do Google…');
    await loginWithGoogle();
    return action();
  }
}

async function runDriveAction(btn, label, action, write) {
  btn.disabled = true;
  setDriveMsg(label + '…');
  try {
    await ensureDrive(!!write);
    const msg = await withLoginFallback(action);
    setDriveMsg(msg || '');
  } catch (err) {
    handleDriveError(err);
  } finally {
    btn.disabled = false;
    syncDriveButtons();
  }
}

$('driveLogin').addEventListener('click', async () => {
  const btn = $('driveLogin');
  btn.disabled = true;
  setDriveMsg('Abrindo o login do Google…');
  try {
    await loginWithGoogle();
    setDriveMsg('Conectado' + (driveEmail ? ' como ' + driveEmail : '') + '.');
    await refreshDriveList();
  } catch (err) {
    handleDriveError(err);
  } finally {
    btn.disabled = false;
  }
});

$('driveFolderForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = driveFolderInput.value.trim();
  if (text && !parseDriveFolderLink(text)) {
    setDriveMsg(driveErrorMessage(new Error('drive-badlink')), true);
    driveFolderInput.focus();
    return;
  }
  if (text) storageSet(STORAGE.folderLink, text);
  else storageRemove(STORAGE.folderLink);
  if (!text && !driveTokenValid()) {
    setDriveMsg('');
    refreshDriveList().catch(handleDriveError);
    return;
  }
  runDriveAction($('driveRefresh'), 'Lendo a pasta', async () => {
    await refreshDriveList();
    return null;
  });
});

$('driveUpload').addEventListener('click', () =>
  runDriveAction($('driveUpload'), 'Enviando o save', async () => {
    const data = await getSaveData();
    if (!data) return null;
    const folder = await ensureDriveFolder();
    await uploadSaveToDrive(folder, saveFileName(), data);
    await refreshDriveList();
    return 'Save enviado ao Drive (pasta "' + driveFolderTitle + '").';
  }, true)
);

$('driveDownload').addEventListener('click', () =>
  runDriveAction($('driveDownload'), 'Baixando do Drive', async () => {
    const folder = driveLinkedFolder() || await findDriveFolder(DRIVE_FOLDER);
    const file = folder && await findDriveFile(folder, saveFileName());
    if (!file) return 'Não há save deste jogo no Drive para baixar.';
    const bytes = await downloadDriveFile(file);
    return (await importSave(bytes, 'a cópia do Drive')) ? 'Save do Drive importado.' : null;
  })
);

$('driveDisconnect').addEventListener('click', () => {
  if (driveToken) {
    fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(driveToken), { method: 'POST' }).catch(() => {});
  }
  driveToken = null;
  driveTokenExp = 0;
  driveEmail = '';
  showDriveAccount();
  setDriveMsg('Você saiu da conta do Google.');
  refreshDriveList().catch(handleDriveError);
});

saveDriveBtn.addEventListener('click', openDriveDialog);

// Botão da tela inicial: escolher a ROM direto do Drive (sem disparar o seletor de arquivo do dropzone)
driveOpenBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  openDriveDialog();
});
driveOpenBtn.addEventListener('keydown', (e) => e.stopPropagation());

driveDialog.addEventListener('close', () => {
  if (driveTokenValid()) {
    setSaveStatus('Drive conectado' + (driveEmail ? ' (' + driveEmail + ')' : '') + '.');
  }
});

$('driveClose').addEventListener('click', () => driveDialog.close());
driveDialog.addEventListener('click', (e) => {
  if (e.target === driveDialog) driveDialog.close(); // clique fora da caixa
});
