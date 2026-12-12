// drive-api.js: Google Drive: login (GIS), leitura do link da pasta e chamadas à API do Drive.
// Com login, as chamadas usam o token; sem login, usam a chave de API (só pastas públicas).

const driveTokenValid = () => !!driveToken && Date.now() < driveTokenExp;
const driveQuote = (t) => t.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
const driveExt = (name) => String(name).split('.').pop().toLowerCase();

// Extrai id (e resourcekey, se houver) de um link de pasta do Drive ou de um id puro.
// Devolve null se o texto não parecer uma pasta.
function parseDriveFolderLink(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  if (/^[\w-]{10,}$/.test(raw)) return { id: raw, resourceKey: '' };
  let url;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw);
  } catch (err) {
    return null;
  }
  if (!/(^|\.)google\.com$/i.test(url.hostname)) return null;
  const m = url.pathname.match(/\/folders\/([\w-]{10,})/);
  const id = m ? m[1] : url.searchParams.get('id');
  if (!id || !/^[\w-]{10,}$/.test(id)) return null;
  return { id, resourceKey: url.searchParams.get('resourcekey') || '' };
}

function driveFolderLink() {
  return (storageGet(STORAGE.folderLink) || '').trim();
}

// Pasta do link salvo: { id, resourceKey } ou null
function driveLinkedFolder() {
  return parseDriveFolderLink(driveFolderLink());
}

function loadGIS() {
  if (gisPromise) return gisPromise;
  gisPromise = new Promise((resolve, reject) => {
    if (window.google && google.accounts && google.accounts.oauth2) return resolve();
    const sc = document.createElement('script');
    sc.src = 'https://accounts.google.com/gsi/client';
    sc.onload = () => resolve();
    sc.onerror = () => { gisPromise = null; reject(new Error('gis')); };
    document.head.appendChild(sc);
  });
  return gisPromise;
}

function requestDriveToken(hint) {
  if (!GOOGLE_CLIENT_ID) return Promise.reject(new Error('drive-noclient'));
  return loadGIS().then(() => new Promise((resolve, reject) => {
    const client = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: DRIVE_SCOPE,
      hint: hint || undefined,
      callback: (resp) => {
        if (resp.error) return reject(new Error(resp.error));
        resolve({ token: resp.access_token, expiresIn: Number(resp.expires_in) || 0 });
      },
      error_callback: (err) => reject(new Error((err && err.type) || 'popup')),
    });
    client.requestAccessToken();
  }));
}

// E-mail da conta e validade do token (melhor esforço)
async function tokenInfo(token) {
  try {
    const r = await fetch('https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=' + encodeURIComponent(token));
    if (!r.ok) return { expiresIn: 0, email: '' };
    const info = await r.json();
    return { expiresIn: Number(info.expires_in) || 0, email: info.email || '' };
  } catch (err) {
    return { expiresIn: 0, email: '' };
  }
}

// Monta a requisição com token (logado) ou chave de API (pasta pública)
function driveFetch(url, opts, resourceKeys) {
  const headers = { ...((opts && opts.headers) || {}) };
  if (driveTokenValid()) {
    headers.Authorization = 'Bearer ' + driveToken;
  } else if (GOOGLE_API_KEY) {
    url += (url.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(GOOGLE_API_KEY);
  } else {
    return Promise.reject(new Error('drive-nokey'));
  }
  const keys = (resourceKeys || []).filter((k) => k && k.resourceKey).map((k) => k.id + '/' + k.resourceKey);
  if (keys.length) headers['X-Goog-Drive-Resource-Keys'] = keys.join(',');
  return fetch(url, { ...opts, headers }).then((r) => {
    if (!r.ok) {
      if (r.status === 401) driveToken = null;
      throw new Error('drive-' + r.status);
    }
    return r;
  });
}

async function driveApi(url, opts, resourceKeys) {
  return (await driveFetch(url, opts, resourceKeys)).json();
}

// Nome da pasta pelo id (para mostrar no diálogo)
async function getDriveFolderName(folder) {
  const res = await driveApi(DRIVE_FILES + '/' + folder.id + '?fields=name,mimeType&supportsAllDrives=true', null, [folder]);
  if (res.mimeType !== 'application/vnd.google-apps.folder') throw new Error('drive-notfolder');
  return res.name;
}

// Procura a pasta padrão pelo nome (só com login); devolve { id } ou null
async function findDriveFolder(name) {
  const q = "mimeType='application/vnd.google-apps.folder' and name='" + driveQuote(name) + "' and trashed=false";
  const found = await driveApi(DRIVE_FILES + '?fields=files(id)&q=' + encodeURIComponent(q));
  return found.files.length ? { id: found.files[0].id, resourceKey: '' } : null;
}

// Pasta para gravar: a do link ou a padrão (criada se faltar)
async function ensureDriveFolder() {
  const linked = driveLinkedFolder();
  if (linked) return linked;
  const found = await findDriveFolder(DRIVE_FOLDER);
  if (found) return found;
  const created = await driveApi(DRIVE_FILES + '?fields=id', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: DRIVE_FOLDER, mimeType: 'application/vnd.google-apps.folder' }),
  });
  return { id: created.id, resourceKey: '' };
}

// Lista os arquivos (não as subpastas) de uma pasta: [{ id, name, size, modifiedTime, resourceKey }]
async function listDriveFolder(folder) {
  const q = "'" + folder.id + "' in parents and trashed=false and mimeType!='application/vnd.google-apps.folder'";
  const files = [];
  let pageToken = '';
  do {
    const url = DRIVE_FILES + '?pageSize=1000&orderBy=name&supportsAllDrives=true&includeItemsFromAllDrives=true' +
      '&fields=nextPageToken,files(id,name,size,modifiedTime,resourceKey)&q=' + encodeURIComponent(q) +
      (pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : '');
    const res = await driveApi(url, null, [folder]);
    files.push(...res.files);
    pageToken = res.nextPageToken || '';
  } while (pageToken);
  return files;
}

// Baixa o conteúdo de um arquivo do Drive como bytes
async function downloadDriveFile(file) {
  const r = await driveFetch(DRIVE_FILES + '/' + file.id + '?alt=media&supportsAllDrives=true', null, [file]);
  return new Uint8Array(await r.arrayBuffer());
}

async function findDriveFile(folder, name) {
  const q = "name='" + driveQuote(name) + "' and '" + folder.id + "' in parents and trashed=false";
  const res = await driveApi(DRIVE_FILES + '?supportsAllDrives=true&includeItemsFromAllDrives=true' +
    '&fields=files(id,modifiedTime,size,resourceKey)&q=' + encodeURIComponent(q), null, [folder]);
  return res.files[0] || null;
}

async function uploadSaveToDrive(folder, name, data) {
  const existing = await findDriveFile(folder, name);
  if (existing) {
    return driveApi('https://www.googleapis.com/upload/drive/v3/files/' + existing.id + '?uploadType=media&supportsAllDrives=true&fields=id', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: new Blob([data]),
    }, [existing]);
  }
  const boundary = 'gba' + Date.now();
  const meta = JSON.stringify({ name, parents: [folder.id] });
  const body = new Blob([
    '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + meta + '\r\n',
    '--' + boundary + '\r\nContent-Type: application/octet-stream\r\n\r\n',
    data,
    '\r\n--' + boundary + '--',
  ]);
  return driveApi('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id', {
    method: 'POST',
    headers: { 'Content-Type': 'multipart/related; boundary=' + boundary },
    body,
  }, [folder]);
}
