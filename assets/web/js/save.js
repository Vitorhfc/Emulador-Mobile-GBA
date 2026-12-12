// save.js: save do jogo (.sav/.srm): exportar e importar.

function setSaveStatus(msg, isError) {
  saveStatus.textContent = msg;
  saveStatus.classList.toggle('error', !!isError);
  clearTimeout(saveStatusTimer);
  saveStatusTimer = setTimeout(() => {
    saveStatus.textContent = SAVE_DEFAULT_MSG;
    saveStatus.classList.remove('error');
  }, 8000);
}

function saveFileName() {
  return (window.EJS_gameName || 'jogo') + '.sav';
}

// Lê o save da memória do emulador (ou avisa se ainda não existe)
async function getSaveData() {
  const gm = getGM();
  if (!emuReady || !gm) return null;
  try {
    const data = await gm.getSaveFile();
    if (!data || !data.length) {
      setSaveStatus('Nenhum save encontrado. Salve dentro do jogo primeiro.', true);
      return null;
    }
    return data;
  } catch (err) {
    console.warn('Falha ao ler o save:', err);
    setSaveStatus('Erro ao ler o save. Veja o console (F12).', true);
    return null;
  }
}

// Entrega o save ao usuário. O app mobile (mobile-bridge.js) troca esta função pelo compartilhamento nativo.
async function downloadSave(data) {
  const url = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = saveFileName();
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

async function exportSave() {
  const data = await getSaveData();
  if (!data) return;
  if (!(await downloadSave(data))) {
    setSaveStatus('Não foi possível exportar o save.', true);
    return;
  }
  setSaveStatus('Save exportado (' + data.length + ' bytes).');
}

// source: File (upload) ou Uint8Array (Drive)
async function importSave(source, label) {
  const gm = getGM();
  if (!emuReady || !gm) return false;
  let bytes = source;
  try {
    if (!(source instanceof Uint8Array)) bytes = new Uint8Array(await source.arrayBuffer());
  } catch (err) {
    bytes = null;
  }
  if (!bytes || !bytes.length || bytes.length > SAVE_MAX_BYTES) {
    setSaveStatus('Arquivo de save inválido (tamanho fora do esperado).', true);
    return false;
  }
  if (!confirm('Importar ' + label + ' vai substituir o save atual e reiniciar o jogo. Continuar?')) return false;
  try {
    gm.FS.writeFile(gm.getSaveFilePath(), bytes);
    gm.loadSaveFiles();
    gm.restart();
    setTimeout(applySpeed, 500); // reaplica a velocidade após o reinício
    setSaveStatus('Save importado (' + label + ') e jogo reiniciado.');
    return true;
  } catch (err) {
    console.warn('Falha ao importar save:', err);
    setSaveStatus('Erro ao importar o save. Veja o console (F12).', true);
    return false;
  }
}

saveExportBtn.addEventListener('click', exportSave);
saveImportBtn.addEventListener('click', () => saveFileInput.click());
saveFileInput.addEventListener('change', () => {
  const file = saveFileInput.files[0];
  saveFileInput.value = ''; // permite escolher o mesmo arquivo de novo
  if (file) importSave(file, 'o arquivo "' + file.name + '"');
});
