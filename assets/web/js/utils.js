// utils.js: atalhos de DOM e acesso seguro ao localStorage.

const $ = (id) => document.getElementById(id);
const getGM = () => window.EJS_emulator && window.EJS_emulator.gameManager;

function storageGet(key) {
  try { return localStorage.getItem(key); } catch (e) { return null; }
}

function storageSet(key, value) {
  try { localStorage.setItem(key, value); } catch (e) { /* armazenamento indisponível */ }
}

function storageRemove(key) {
  try { localStorage.removeItem(key); } catch (e) { /* armazenamento indisponível */ }
}
