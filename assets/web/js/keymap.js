// keymap.js: definição das ações/teclas, nomes de teclas e carga das teclas salvas.

// idx = índice do botão no EmulatorJS (padrão libretro); pad = botão equivalente no gamepad
const KEY_ACTIONS = [
  { id: 'up',     label: 'Cima',     idx: 4,  def: 'up arrow',    pad: 'DPAD_UP' },
  { id: 'down',   label: 'Baixo',    idx: 5,  def: 'down arrow',  pad: 'DPAD_DOWN' },
  { id: 'left',   label: 'Esquerda', idx: 6,  def: 'left arrow',  pad: 'DPAD_LEFT' },
  { id: 'right',  label: 'Direita',  idx: 7,  def: 'right arrow', pad: 'DPAD_RIGHT' },
  { id: 'a',      label: 'A',        idx: 8,  def: 'x',           pad: 'BUTTON_1' },
  { id: 'b',      label: 'B',        idx: 0,  def: 'z',           pad: 'BUTTON_2' },
  { id: 'l',      label: 'L',        idx: 10, def: 'a',           pad: 'LEFT_TOP_SHOULDER' },
  { id: 'r',      label: 'R',        idx: 11, def: 's',           pad: 'RIGHT_TOP_SHOULDER' },
  { id: 'start',  label: 'Start',    idx: 3,  def: 'enter',       pad: 'START' },
  { id: 'select', label: 'Select',   idx: 2,  def: 'shift',       pad: 'SELECT' },
  // Ação do site (não é botão do GBA): liga/desliga a aceleração
  { id: 'ff',     label: 'Acelerar', def: 'q', custom: true },
];

const KEY_GROUPS = [
  ['Direcional', ['up', 'down', 'left', 'right']],
  ['Botões', ['a', 'b', 'l', 'r']],
  ['Sistema', ['start', 'select', 'ff']],
];

// keyCode -> nome da tecla no formato do EmulatorJS
const KEY_NAMES = (() => {
  const m = {
    8: 'backspace', 9: 'tab', 13: 'enter', 16: 'shift', 17: 'ctrl', 18: 'alt', 32: 'space',
    33: 'page up', 34: 'page down', 35: 'end', 36: 'home',
    37: 'left arrow', 38: 'up arrow', 39: 'right arrow', 40: 'down arrow',
    45: 'insert', 46: 'delete',
    186: 'semicolon', 187: 'equal sign', 188: 'comma', 189: 'dash', 190: 'period',
    191: 'forward slash', 192: 'grave accent', 219: 'open bracket', 220: 'back slash',
    221: 'close bracket', 222: 'single quote',
  };
  for (let c = 65; c <= 90; c++) m[c] = String.fromCharCode(c).toLowerCase();
  for (let c = 48; c <= 57; c++) m[c] = String.fromCharCode(c);
  for (let c = 96; c <= 105; c++) m[c] = 'numpad ' + (c - 96);
  return m;
})();

const KEYCODE_BY_NAME = Object.fromEntries(
  Object.entries(KEY_NAMES).map(([code, name]) => [name, Number(code)])
);

const KEY_PRETTY = {
  'up arrow': '↑', 'down arrow': '↓', 'left arrow': '←', 'right arrow': '→',
  enter: 'Enter', shift: 'Shift', space: 'Espaço', ctrl: 'Ctrl', alt: 'Alt',
};

const KBD_TEXT = {
  active: 'Teclado ativo',
  window: 'Teclado inativo · clique na janela',
  field: 'Teclado em um campo de texto',
};

function prettyKey(name) {
  return KEY_PRETTY[name] || (name.length === 1 ? name.toUpperCase() : name);
}

function defaultKeys() {
  return Object.fromEntries(KEY_ACTIONS.map((a) => [a.id, a.def]));
}

function loadKeys() {
  const map = defaultKeys();
  try {
    const saved = JSON.parse(storageGet(STORAGE.keys) || '{}');
    KEY_ACTIONS.forEach((a) => {
      if (typeof saved[a.id] === 'string' && KEYCODE_BY_NAME[saved[a.id]]) map[a.id] = saved[a.id];
    });
  } catch (e) { /* JSON inválido: usa o padrão */ }
  return map;
}
