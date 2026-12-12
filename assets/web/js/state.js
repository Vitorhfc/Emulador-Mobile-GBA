// state.js: referências aos elementos da página e estado compartilhado entre os módulos.
// Tudo que é declarado aqui precisa existir antes de qualquer função rodar.

const game = $('game');
const dropzone = $('dropzone');
const romInput = $('romInput');

const speedToggle = $('speedToggle');
const speedSegBtns = [...document.querySelectorAll('#speedSeg .seg-btn')];
const speedCustomWrap = $('speedCustomWrap');
const speedCustom = $('speedCustom');
const speedStatus = $('speedStatus');

const saveImportBtn = $('saveImport');
const saveExportBtn = $('saveExport');
const saveFileInput = $('saveFile');
const saveDriveBtn = $('saveDrive');
const saveStatus = $('saveStatus');

const keyGrid = $('keyGrid');
const keyStatus = $('keyStatus');
const playToggle = $('playToggle');
const fsToggle = $('fsToggle');

const driveDialog = $('driveDialog');
const driveConnect = $('driveConnect');
const driveConnected = $('driveConnected');
const driveMsg = $('driveMsg');
const driveOpenBtn = $('driveOpen');
const driveFolderInput = $('driveFolder');
const driveFiles = $('driveFiles');
const driveRomList = $('driveRomList');
const driveSaveList = $('driveSaveList');
const driveRomNote = $('driveRomNote');
const driveSaveNote = $('driveSaveNote');

let emuReady = false;

let speedActive = false;
let speedValue = SPEED_DEFAULT;
let ffTimer = null;

let saveStatusTimer = null;

let keyMap = loadKeys();
let gameKeyCodes = new Set();
let listening = null; // { id, btn } enquanto aguarda uma nova tecla

const heldKeys = new Set();
let busyTimer = null;

let exitTimer = null;

let driveToken = null; // só em memória, nunca é gravado
let driveTokenExp = 0;
let driveEmail = '';
let driveFolderTitle = ''; // nome da pasta lida por último
let gisPromise = null;
