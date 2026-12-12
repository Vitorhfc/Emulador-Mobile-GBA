// GBA Player: interface para o EmulatorJS (núcleo mGBA).
// A ROM é lida localmente pelo navegador e não é enviada a nenhum servidor.
//
// config.js: constantes e configurações do projeto.

const EJS_CDN = 'https://cdn.emulatorjs.org/stable/data/';
const VALID_EXT = ['gba', 'zip', '7z'];

const SPEED_MIN = 1.1;
const SPEED_MAX = 20;
const SPEED_DEFAULT = 2;

const SAVE_MAX_BYTES = 131072; // 128 KB: maior save de GBA (flash)
const SAVE_DEFAULT_MSG = 'Salve dentro do jogo antes de exportar.';
const KEY_HINT = 'Clique em uma ação e aperte a nova tecla (Esc cancela).';

const STORAGE = {
  speed: 'gba.speed',
  keys: 'gba.keys',
  folderLink: 'gba.drive.folderLink',
};

// Credenciais do site no Google Cloud (não são segredos; restrinja-as ao domínio do site).
// Client ID OAuth (tipo "Aplicativo da Web"): habilita o botão "Entrar com o Google".
const GOOGLE_CLIENT_ID = '759804669566-6c7iroc6br5jn85q68sb887lfnvjj5of.apps.googleusercontent.com';
// Chave de API com a Google Drive API liberada: lê pastas públicas sem login.
const GOOGLE_API_KEY = 'AIzaSyCcyJHaJKxM-Y_g5fdjokvu92Ota-nIG-w';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive'; // precisa ler ROMs e saves que já estão na pasta
const DRIVE_FOLDER = 'GBA Player Saves'; // pasta usada com login quando nenhum link é informado
const DRIVE_SAVE_EXT = ['sav', 'srm'];
const DRIVE_FILES = 'https://www.googleapis.com/drive/v3/files';
