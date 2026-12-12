// touch-controls.js: controles na tela (multitoque) para celular e tablet.
// Envia os botões direto ao núcleo com simulateInput, igual ao repasse de teclado de keyboard-input.js.
// O direcional lê a posição do dedo (aceita diagonal e arrastar); os demais botões aceitam deslizar de um para outro.

(function () {
  if (!IS_TOUCH) return;

  const pad = document.createElement('div');
  pad.className = 'touchpad';
  pad.setAttribute('role', 'group');
  pad.setAttribute('aria-label', 'Controles na tela');
  pad.innerHTML = [
    '<div class="tp-shoulder tp-sh-l"><div class="tp-btn tp-pill" data-btn="l">L</div></div>',
    '<div class="tp-shoulder tp-sh-r"><div class="tp-btn tp-pill" data-btn="r">R</div></div>',
    '<div class="tp-dpad" data-dpad>',
    '  <i class="tp-dir tp-up" data-dir="up">▲</i>',
    '  <i class="tp-dir tp-left" data-dir="left">◀</i>',
    '  <i class="tp-dir tp-right" data-dir="right">▶</i>',
    '  <i class="tp-dir tp-down" data-dir="down">▼</i>',
    '</div>',
    '<div class="tp-face">',
    '  <div class="tp-btn tp-round tp-b" data-btn="b">B</div>',
    '  <div class="tp-btn tp-round tp-a" data-btn="a">A</div>',
    '</div>',
    '<div class="tp-sys">',
    '  <div class="tp-btn tp-pill tp-small" data-btn="select">Select</div>',
    '  <div class="tp-btn tp-pill tp-small" data-btn="start">Start</div>',
    '  <div class="tp-btn tp-pill tp-small" data-act="ff" aria-pressed="false">▶▶</div>',
    '  <div class="tp-btn tp-pill tp-small" data-act="menu">Menu</div>',
    '</div>',
  ].join('');
  $('stage').appendChild(pad);

  const dpad = pad.querySelector('[data-dpad]');
  const ffBtn = pad.querySelector('[data-act="ff"]');
  const visual = {};
  pad.querySelectorAll('[data-btn]').forEach((el) => { visual[el.dataset.btn] = el; });
  pad.querySelectorAll('[data-dir]').forEach((el) => { visual[el.dataset.dir] = el; });

  const holders = {};       // id do botão -> quantos dedos o seguram
  const owners = new Map(); // pointerId -> { kind: 'dpad' | 'free', ids: Set }

  function haptic() {
    if (IN_APP) native('haptic');
    else if (navigator.vibrate) navigator.vibrate(8);
  }

  function send(id, down) {
    const action = KEY_ACTIONS.find((a) => a.id === id);
    const gm = getGM();
    if (action && !action.custom && gm && emuReady) {
      try { gm.simulateInput(0, action.idx, down ? 1 : 0); }
      catch (err) { console.warn('Falha ao enviar botão:', err); }
    }
    if (visual[id]) visual[id].classList.toggle('on', down);
    if (down) haptic();
  }

  function press(id) {
    holders[id] = (holders[id] || 0) + 1;
    if (holders[id] === 1) send(id, true);
  }

  function release(id) {
    holders[id] = Math.max(0, (holders[id] || 0) - 1);
    if (holders[id] === 0) send(id, false);
  }

  // Quais botões o dedo está segurando agora
  function idsAt(owner, e) {
    const ids = new Set();
    if (owner.kind === 'dpad') {
      const r = dpad.getBoundingClientRect();
      const x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      const y = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      if (Math.hypot(x, y) < 0.18) return ids; // zona morta no centro
      if (x < -0.35) ids.add('left'); else if (x > 0.35) ids.add('right');
      if (y < -0.35) ids.add('up'); else if (y > 0.35) ids.add('down');
      return ids;
    }
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const target = el && el.closest('[data-btn]');
    if (target && pad.contains(target)) ids.add(target.dataset.btn);
    return ids;
  }

  function sync(owner, next) {
    owner.ids.forEach((id) => { if (!next.has(id)) release(id); });
    next.forEach((id) => { if (!owner.ids.has(id)) press(id); });
    owner.ids = next;
  }

  function drop(pointerId) {
    const owner = owners.get(pointerId);
    if (!owner) return;
    sync(owner, new Set());
    owners.delete(pointerId);
  }

  function releaseAll() {
    [...owners.keys()].forEach(drop);
  }

  function runAction(name) {
    if (name === 'ff') {
      if (!emuReady) return;
      speedActive = !speedActive;
      applySpeed();
    } else if (name === 'menu') {
      setDrawer(true);
    }
  }

  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const act = e.target.closest('[data-act]');
    if (act) {
      haptic();
      runAction(act.dataset.act);
      return;
    }
    const owner = { kind: e.target.closest('[data-dpad]') ? 'dpad' : 'free', ids: new Set() };
    owners.set(e.pointerId, owner);
    try { pad.setPointerCapture(e.pointerId); } catch (err) { /* ponteiro já encerrado */ }
    sync(owner, idsAt(owner, e));
  });

  pad.addEventListener('pointermove', (e) => {
    const owner = owners.get(e.pointerId);
    if (owner) sync(owner, idsAt(owner, e));
  });

  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) =>
    pad.addEventListener(ev, (e) => drop(e.pointerId))
  );

  // Nenhum botão pode ficar "preso" no jogo
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', releaseAll);
  pad.addEventListener('contextmenu', (e) => e.preventDefault());

  // Mantém o botão de aceleração em sincronia com o painel Velocidade
  const baseUpdateSpeedUI = updateSpeedUI;
  window.updateSpeedUI = function () {
    baseUpdateSpeedUI();
    ffBtn.setAttribute('aria-pressed', String(speedActive));
  };
})();
