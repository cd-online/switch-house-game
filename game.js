'use strict';

window.addEventListener('error', (e) => {
  const hint = document.getElementById('hint');
  if (hint) hint.textContent = '⚠️ Error: ' + e.message;
});

const TILE = 16;
const MAP_W = 16;
const MAP_H = 14;
const VIEW_W = MAP_W * TILE;
const VIEW_H = MAP_H * TILE;
const PLAYER_SPEED = 72;
const INTERACT_DIST = 26;

const ROOM = [
  '################',
  '#..............#',
  '#..............#',
  '#..............#',
  '#..............#',
  '#..............#',
  '#..............#',
  '#..............#',
  '#..............#',
  '#..............#',
  '#..............#',
  '#..............#',
  '#..............#',
  '################',
];

const LEVELS = [
  {
    name: 'Floor 1: The Classic',
    switches: 3,
    lamps: 1,
    trips: 1,
    shared: false,
    timeLimit: 0,
    hint: 'Tap a switch and your character walks over and flips it. Leave one ON ~15s to heat the bulb, then OFF. One trip upstairs!',
  },
  {
    name: 'Floor 2: The Twin Problem',
    switches: 4,
    lamps: 2,
    trips: 1,
    shared: true,
    timeLimit: 0,
    hint: 'One switch powers BOTH lamps. The others are duds. One trip up only!',
  },
  {
    name: 'Floor 3: The Timer',
    switches: 5,
    lamps: 3,
    trips: 1,
    shared: false,
    timeLimit: 120,
    hint: '5 switches, 3 lamps, 2 minutes. Plan your route before you ride up!',
  },
];

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const el = {
  floorLabel: document.getElementById('floor-label'),
  trips: document.getElementById('trips'),
  timer: document.getElementById('timer'),
  hint: document.getElementById('hint'),
  touchControls: document.getElementById('touch-controls'),
  abtn: document.getElementById('abtn'),
  resetBtn: document.getElementById('reset-btn'),
  notebookBtn: document.getElementById('notebook-btn'),
  notebookModal: document.getElementById('notebook-modal'),
  notebookContent: document.getElementById('notebook-content'),
  closeNotebook: document.getElementById('close-notebook'),
  message: document.getElementById('message'),
  messageTitle: document.getElementById('message-title'),
  messageBody: document.getElementById('message-body'),
  messageOk: document.getElementById('message-ok'),
  deductionModal: document.getElementById('deduction-modal'),
  deductionForm: document.getElementById('deduction-form'),
  submitAnswer: document.getElementById('submit-answer'),
  cancelDeduction: document.getElementById('cancel-deduction'),
};

const state = {
  levelIndex: 0,
  floor: 0,
  switches: [],
  lamps: [],
  tripsLeft: 1,
  player: { x: 128, y: 120, dir: 'down', walk: 0, moving: false },
  mode: 'play',
  rideT: 0,
  rideTarget: 0,
  rideSwitched: false,
  doorOpen: 1,
  auto: null,
  pendingEntity: null,
  interactTimer: 0,
  bubble: null,
  notebook: [],
  timeLeft: 0,
  timerId: null,
};

let entities = [];
const input = { up: false, down: false, left: false, right: false };
let actionQueued = false;

let actx = null;
function ensureAudio() {
  if (!actx) {
    try {
      actx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      actx = null;
    }
  }
  if (actx && actx.state === 'suspended') actx.resume();
}

function tone(freq, dur, type, vol, delay) {
  if (!actx) return;
  type = type || 'square';
  vol = vol || 0.04;
  delay = delay || 0;
  const t0 = actx.currentTime + delay;
  const o = actx.createOscillator();
  const g = actx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  g.connect(actx.destination);
  o.start(t0);
  o.stop(t0 + dur);
}

function sfxFlip(on) { tone(on ? 660 : 440, 0.08); }
function sfxDing() { tone(880, 0.15, 'square', 0.05); tone(660, 0.2, 'square', 0.05, 0.15); }
function sfxFeel() { tone(520, 0.07); }
function sfxError() { tone(140, 0.35, 'sawtooth', 0.06); }
function sfxWin() {
  tone(523, 0.12);
  tone(659, 0.12, 'square', 0.04, 0.12);
  tone(784, 0.22, 'square', 0.04, 0.24);
}

function log(text) {
  const time = new Date().toLocaleTimeString();
  state.notebook.push('[' + time + '] ' + text);
}

function tempLabel(heat) {
  if (heat < 40) return 'Cold';
  if (heat < 80) return 'Warm';
  return 'Hot';
}

function initLevel(index) {
  const level = LEVELS[index];
  state.levelIndex = index;
  state.floor = 0;
  state.tripsLeft = level.trips;
  state.mode = 'play';
  state.auto = null;
  state.pendingEntity = null;
  state.interactTimer = 0;
  state.bubble = null;
  state.notebook = [];
  state.player = { x: 128, y: 120, dir: 'down', walk: 0, moving: false };
  actionQueued = false;

  state.switches = [];
  for (let i = 0; i < level.switches; i++) {
    state.switches.push({ id: i, on: false, controls: [], isDud: true });
  }
  state.lamps = [];
  for (let i = 0; i < level.lamps; i++) {
    state.lamps.push({ id: i, on: false, heat: 0, controlledBy: null, felt: false });
  }
  assignMappings(level);

  if (state.timerId) clearInterval(state.timerId);
  state.timerId = null;
  if (level.timeLimit) {
    state.timeLeft = level.timeLimit;
    state.timerId = setInterval(tickTimer, 1000);
  } else {
    state.timeLeft = 0;
  }

  buildEntities();
  updateHUD();
  log('--- ' + level.name + ' ---');
}

function assignMappings(level) {
  const order = state.switches.map((_, i) => i).sort(() => Math.random() - 0.5);
  if (level.shared) {
    const sw = state.switches[order[0]];
    sw.controls = [0, 1];
    sw.isDud = false;
    state.lamps.forEach((l) => { l.controlledBy = sw.id; });
  } else {
    state.lamps.forEach((l, i) => {
      const sw = state.switches[order[i]];
      sw.controls = [l.id];
      sw.isDud = false;
      l.controlledBy = sw.id;
    });
  }
}

function buildEntities() {
  entities = [];
  if (state.floor === 0) {
    state.switches.forEach((s, i) => {
      const x = Math.round(((i + 1) * VIEW_W) / (state.switches.length + 1));
      entities.push({ type: 'switch', i: i, x: x, y: 24, stand: { x: x, y: 48 } });
    });
  } else {
    state.lamps.forEach((l, i) => {
      const x = Math.round(((i + 1) * VIEW_W) / (state.lamps.length + 1));
      entities.push({ type: 'lamp', i: i, x: x, y: 32, stand: { x: x, y: 60 } });
    });
  }
  entities.push({ type: 'elevator', x: VIEW_W - 20, y: 104, stand: { x: VIEW_W - 44, y: 104 } });
}

function updateHUD() {
  const level = LEVELS[state.levelIndex];
  el.floorLabel.textContent = level.name + (state.floor ? ' - Upstairs' : ' - Downstairs');
  el.trips.textContent = 'Trips up: ' + state.tripsLeft;
  el.timer.textContent = level.timeLimit ? '⏱ ' + state.timeLeft + 's' : '🌙';
  el.hint.textContent = state.floor
    ? 'Tap a bulb (or walk close and press A) to feel its temperature. Tap the elevator to go back down.'
    : level.hint;
}

function tickTimer() {
  if (state.mode !== 'play' || state.timeLeft <= 0) return;
  state.timeLeft--;
  updateHUD();
  if (state.timeLeft <= 0) {
    clearInterval(state.timerId);
    state.timerId = null;
    sfxError();
    showMessage("⏰ Time's up!", 'The sun rises and the house rewires itself...', function () {
      initLevel(state.levelIndex);
    });
  }
}

function heatTick() {
  state.lamps.forEach((l) => {
    const sw = state.switches[l.controlledBy];
    const energized = sw && sw.on && !sw.isDud;
    l.on = !!energized;
    l.heat = energized ? Math.min(100, l.heat + 5) : Math.max(0, l.heat - 2);
  });
}

function solidAt(px, py) {
  const c = Math.floor(px / TILE);
  const r = Math.floor(py / TILE);
  if (c < 0 || r < 0 || c >= MAP_W || r >= MAP_H) return true;
  return ROOM[r][c] === '#';
}

function boxFree(x, y) {
  return !solidAt(x - 5, y - 6) && !solidAt(x + 5, y - 6) &&
         !solidAt(x - 5, y + 2) && !solidAt(x + 5, y + 2);
}

function movePlayer(dx, dy) {
  const p = state.player;
  if (boxFree(p.x + dx, p.y)) p.x += dx;
  if (boxFree(p.x, p.y + dy)) p.y += dy;
}

function nearestEntity() {
  const p = state.player;
  let best = null;
  let bd = INTERACT_DIST;
  for (const en of entities) {
    const d = Math.hypot(p.x - en.stand.x, p.y - en.stand.y);
    if (d < bd) {
      bd = d;
      best = en;
    }
  }
  return best;
}

function faceEntity(en) {
  const p = state.player;
  const dx = en.x - p.x;
  const dy = en.y - p.y;
  p.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
}

function interact(en) {
  if (state.mode !== 'play') return;
  if (en.type === 'switch') {
    const sw = state.switches[en.i];
    sw.on = !sw.on;
    sfxFlip(sw.on);
    log('Switch ' + (en.i + 1) + ' -> ' + (sw.on ? 'ON' : 'OFF'));
  } else if (en.type === 'lamp') {
    const l = state.lamps[en.i];
    l.felt = true;
    const t = l.on ? 'ON (hot!)' : tempLabel(l.heat);
    state.bubble = { text: t, x: en.x, y: en.y - 6, until: performance.now() + 2600 };
    log('Lamp ' + (en.i + 1) + ': ' + t);
    sfxFeel();
  } else if (en.type === 'elevator') {
    if (state.floor === 0) {
      if (state.tripsLeft > 0) startRide(1);
      else openDeduction();
    } else {
      startRide(0);
    }
  }
}

function startRide(target) {
  state.mode = 'riding';
  state.rideT = 0;
  state.rideTarget = target;
  state.rideSwitched = false;
  state.auto = null;
  state.pendingEntity = null;
  actionQueued = false;
  if (target === 1) {
    state.tripsLeft--;
    log('Rode the elevator up. Trips left: ' + state.tripsLeft);
  } else {
    log('Rode the elevator down.');
  }
  sfxDing();
  updateHUD();
}

function updateRide(dt) {
  state.rideT += dt;
  const t = state.rideT;
  if (t < 0.35) state.doorOpen = 1 - t / 0.35;
  else if (t < 1.05) state.doorOpen = 0;
  else state.doorOpen = Math.min(1, (t - 1.05) / 0.35);

  if (t >= 0.7 && !state.rideSwitched) {
    state.rideSwitched = true;
    state.floor = state.rideTarget;
    buildEntities();
    state.player.x = VIEW_W - 44;
    state.player.y = 104;
    state.player.dir = 'left';
    updateHUD();
  }
  if (t >= 1.4) {
    state.mode = 'play';
    state.doorOpen = 1;
    if (state.floor === 0 && state.tripsLeft <= 0) openDeduction();
  }
}

function updatePlayer(dt) {
  const p = state.player;
  let dx = 0;
  let dy = 0;
  if (input.up) dy--;
  if (input.down) dy++;
  if (input.left) dx--;
  if (input.right) dx++;

  if (dx || dy) {
    state.auto = null;
    state.pendingEntity = null;
    state.interactTimer = 0;
    const len = Math.hypot(dx, dy);
    dx /= len;
    dy /= len;
    p.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
    movePlayer(dx * PLAYER_SPEED * dt, dy * PLAYER_SPEED * dt);
    p.walk += dt;
    p.moving = true;
  } else if (state.auto) {
    const tx = state.auto.x - p.x;
    const ty = state.auto.y - p.y;
    const d = Math.hypot(tx, ty);
    if (d < 3) {
      p.moving = false;
      const en = state.auto.entity;
      state.auto = null;
      if (en) {
        faceEntity(en);
        state.pendingEntity = en;
        state.interactTimer = 0.15;
      }
    } else {
      const sp = Math.min(PLAYER_SPEED * dt, d);
      p.dir = Math.abs(tx) > Math.abs(ty) ? (tx < 0 ? 'left' : 'right') : (ty < 0 ? 'up' : 'down');
      movePlayer((tx / d) * sp, (ty / d) * sp);
      p.walk += dt;
      p.moving = true;
    }
  } else {
    p.moving = false;
  }

  if (state.interactTimer > 0) {
    state.interactTimer -= dt;
    if (state.interactTimer <= 0 && state.pendingEntity) {
      interact(state.pendingEntity);
      state.pendingEntity = null;
    }
  }

  if (actionQueued) {
    actionQueued = false;
    const en = nearestEntity();
    if (en) interact(en);
  }
}

function drawRoom() {
  const upstairs = state.floor === 1;
  for (let r = 0; r < MAP_H; r++) {
    for (let c = 0; c < MAP_W; c++) {
      const x = c * TILE;
      const y = r * TILE;
      if (ROOM[r][c] === '#') {
        ctx.fillStyle = upstairs ? '#4d3f68' : '#45456a';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = upstairs ? '#3f3456' : '#38384f';
        ctx.fillRect(x, y + TILE - 4, TILE, 4);
        ctx.fillStyle = upstairs ? '#5d4d7d' : '#52527a';
        ctx.fillRect(x, y, TILE, 2);
      } else {
        ctx.fillStyle = (r + c) % 2
          ? (upstairs ? '#3a2f52' : '#2f2f4a')
          : (upstairs ? '#3f345a' : '#34344f');
        ctx.fillRect(x, y, TILE, TILE);
      }
    }
  }
}

function drawSwitch(en) {
  const sw = state.switches[en.i];
  ctx.fillStyle = '#15151f';
  ctx.fillRect(en.x - 6, 17, 12, 13);
  ctx.strokeStyle = '#4a4a66';
  ctx.strokeRect(en.x - 5.5, 17.5, 11, 12);
  ctx.fillStyle = sw.on ? '#7ee081' : '#9a9ab0';
  ctx.fillRect(en.x - 3, sw.on ? 24 : 19, 6, 4);
  ctx.fillStyle = '#c9c9dd';
  ctx.font = '8px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(en.i + 1), en.x, 13);
}

function drawLamp(en) {
  const l = state.lamps[en.i];
  ctx.fillStyle = '#666';
  ctx.fillRect(en.x - 1, 16, 2, 8);
  let color = '#6b6b80';
  if (l.on) {
    color = '#fff3a0';
    ctx.globalAlpha = 0.18 + 0.05 * Math.sin(performance.now() / 300);
    ctx.fillStyle = '#fff3a0';
    ctx.beginPath();
    ctx.arc(en.x, 31, 20, 0, 7);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (l.felt) {
    color = l.heat >= 80 ? '#f44336' : l.heat >= 40 ? '#ff9800' : '#565666';
  }
  ctx.fillStyle = '#2a2a38';
  ctx.fillRect(en.x - 3, 24, 6, 3);
  ctx.fillStyle = color;
  ctx.fillRect(en.x - 5, 27, 10, 9);
  ctx.fillStyle = '#c9c9dd';
  ctx.font = '8px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(en.i + 1), en.x, 48);
}

function drawElevator() {
  const x = VIEW_W - 16;
  const y = 84;
  const w = 16;
  const h = 56;
  ctx.fillStyle = '#15151f';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#4a4a66';
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  const open = state.mode === 'riding' ? state.doorOpen : 1;
  const panelH = Math.max(0, (h / 2) * open - 2);
  ctx.fillStyle = '#8a8aa3';
  ctx.fillRect(x + 2, y + 2, w - 4, panelH);
  ctx.fillRect(x + 2, y + h / 2, w - 4, panelH);
  ctx.fillStyle = '#0c0c14';
  ctx.fillRect(x + 2, y - 12, w - 4, 10);
  ctx.fillStyle = '#ffd54a';
  ctx.font = '8px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(state.floor + 1), x + w / 2, y - 4);
}

function drawPlayer() {
  const p = state.player;
  const frame = p.moving ? Math.floor(p.walk * 8) % 2 : 0;
  const sx = Math.round(p.x) - 6;
  const sy = Math.round(p.y) - 16 + (frame ? 1 : 0);
  const skin = '#f0c090';
  const hair = '#402818';

  ctx.fillStyle = '#2a2a40';
  if (p.dir === 'left' || p.dir === 'right') {
    ctx.fillRect(sx + 3, sy + 12, 4, 4);
    ctx.fillRect(sx + 6, sy + 12 + (frame ? 1 : 0), 4, 4);
  } else {
    ctx.fillRect(sx + 2, sy + 12 + (frame ? 1 : 0), 3, 4);
    ctx.fillRect(sx + 7, sy + 12 + (frame ? 0 : 1), 3, 4);
  }

  ctx.fillStyle = '#e94560';
  ctx.fillRect(sx + 2, sy + 7, 8, 6);

  ctx.fillStyle = skin;
  ctx.fillRect(sx + 2, sy + 1, 8, 6);

  ctx.fillStyle = hair;
  if (p.dir === 'up') {
    ctx.fillRect(sx + 2, sy, 8, 6);
    ctx.fillStyle = skin;
    ctx.fillRect(sx + 2, sy + 6, 8, 1);
  } else {
    ctx.fillRect(sx + 2, sy, 8, 2);
    ctx.fillRect(sx + 2, sy + 2, 1, 3);
    ctx.fillRect(sx + 9, sy + 2, 1, 3);
  }

  ctx.fillStyle = '#20202e';
  if (p.dir === 'down') {
    ctx.fillRect(sx + 4, sy + 4, 1, 2);
    ctx.fillRect(sx + 7, sy + 4, 1, 2);
  } else if (p.dir === 'left') {
    ctx.fillRect(sx + 3, sy + 4, 1, 2);
  } else if (p.dir === 'right') {
    ctx.fillRect(sx + 8, sy + 4, 1, 2);
  }
}

function drawPrompt(en) {
  let bx = en.x;
  let by = en.y - 14;
  if (en.type === 'elevator') {
    bx = en.x - 18;
    by = en.y;
  }
  bx = Math.max(12, Math.min(VIEW_W - 12, bx));
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(bx - 6, by - 10, 12, 12);
  ctx.fillStyle = '#20202e';
  ctx.font = '8px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('A', bx, by);
}

function drawBubble() {
  const b = state.bubble;
  ctx.font = '8px monospace';
  ctx.textAlign = 'center';
  const w = ctx.measureText(b.text).width + 10;
  const x = Math.max(w / 2 + 2, Math.min(VIEW_W - w / 2 - 2, b.x));
  const y = Math.max(16, b.y - 14);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - w / 2, y - 9, w, 13);
  ctx.fillStyle = '#20202e';
  ctx.fillText(b.text, x, y + 1);
}

function render() {
  drawRoom();
  for (const en of entities) {
    if (en.type === 'switch') drawSwitch(en);
    else if (en.type === 'lamp') drawLamp(en);
  }
  drawElevator();
  drawPlayer();

  if (state.mode === 'play') {
    const en = nearestEntity();
    if (en) drawPrompt(en);
  }

  if (state.auto) {
    ctx.fillStyle = '#ffd54a';
    ctx.fillRect(Math.round(state.auto.x) - 1, Math.round(state.auto.y) - 1, 3, 3);
  }

  if (state.bubble && performance.now() < state.bubble.until) drawBubble();

  if (state.mode === 'riding') {
    const alpha = Math.max(0, 1 - Math.abs(state.rideT - 0.7) / 0.35);
    if (alpha > 0) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.globalAlpha = 1;
    }
  }
}

let last = performance.now();
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  dt = Math.min(dt, 0.05);
  if (state.mode === 'play') updatePlayer(dt);
  else if (state.mode === 'riding') updateRide(dt);
  render();
  requestAnimationFrame(frame);
}

function showMessage(title, body, cb) {
  state.mode = 'overlay';
  actionQueued = false;
  el.messageTitle.textContent = title;
  el.messageBody.textContent = body;
  el.message.classList.remove('hidden');
  el.messageOk.onclick = function () {
    el.message.classList.add('hidden');
    state.mode = 'play';
    if (cb) cb();
  };
}

function openDeduction() {
  state.mode = 'overlay';
  actionQueued = false;
  state.auto = null;
  el.deductionForm.innerHTML = '';
  state.lamps.forEach((l) => {
    const row = document.createElement('div');
    row.className = 'deduction-row';
    const label = document.createElement('label');
    label.textContent = 'Lamp ' + (l.id + 1) + ':';
    const select = document.createElement('select');
    select.id = 'deduct-lamp-' + l.id;
    select.innerHTML = '<option value="">— choose —</option>';
    state.switches.forEach((sw) => {
      const opt = document.createElement('option');
      opt.value = String(sw.id);
      opt.textContent = 'Switch ' + (sw.id + 1);
      select.appendChild(opt);
    });
    row.appendChild(label);
    row.appendChild(select);
    el.deductionForm.appendChild(row);
  });
  el.deductionModal.classList.remove('hidden');
}

function closeDeduction() {
  el.deductionModal.classList.add('hidden');
  state.mode = 'play';
}

function submitAnswer() {
  let correct = true;
  const results = [];
  state.lamps.forEach((l) => {
    const select = document.getElementById('deduct-lamp-' + l.id);
    const guessed = select.value === '' ? -1 : parseInt(select.value, 10);
    if (guessed === l.controlledBy) {
      results.push('✅ Lamp ' + (l.id + 1) + ' -> Switch ' + (l.controlledBy + 1));
    } else {
      results.push('❌ Lamp ' + (l.id + 1) + ' was actually Switch ' + (l.controlledBy + 1));
      correct = false;
    }
  });

  if (correct) {
    closeDeduction();
    sfxWin();
    if (state.levelIndex < LEVELS.length - 1) {
      showMessage('🎉 Correct!', results.join('\n') + '\n\nNext: ' + LEVELS[state.levelIndex + 1].name, function () {
        initLevel(state.levelIndex + 1);
      });
    } else {
      showMessage('🏆 You Win!', results.join('\n') + '\n\nEvery switch in the house is mapped. The end... for now.', null);
    }
  } else {
    sfxError();
    el.deductionModal.classList.add('hidden');
    showMessage('❌ Not quite', results.join('\n') + '\n\nThe house rewires itself. Try again!', function () {
      initLevel(state.levelIndex);
    });
  }
}

function openNotebook() {
  el.notebookContent.innerHTML = state.notebook
    .map((e) => '<div class="entry">' + e + '</div>')
    .join('');
  el.notebookModal.classList.remove('hidden');
}

function handleTap(x, y) {
  if (state.mode !== 'play') return;
  let best = null;
  let bd = 30;
  for (const en of entities) {
    const d = Math.hypot(x - en.x, y - en.y);
    const ds = Math.hypot(x - en.stand.x, y - en.stand.y);
    const dist = Math.min(d, ds);
    if (dist < bd) {
      bd = dist;
      best = en;
    }
  }
  if (best) {
    state.auto = { x: best.stand.x, y: best.stand.y, entity: best };
  } else {
    state.auto = {
      x: Math.max(24, Math.min(VIEW_W - 24, x)),
      y: Math.max(30, Math.min(VIEW_H - 24, y)),
      entity: null,
    };
  }
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  ensureAudio();
  if (k === 'arrowup' || k === 'w') input.up = true;
  if (k === 'arrowdown' || k === 's') input.down = true;
  if (k === 'arrowleft' || k === 'a') input.left = true;
  if (k === 'arrowright' || k === 'd') input.right = true;
  if (k === ' ' || k === 'enter') actionQueued = true;
});

window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'arrowup' || k === 'w') input.up = false;
  if (k === 'arrowdown' || k === 's') input.down = false;
  if (k === 'arrowleft' || k === 'a') input.left = false;
  if (k === 'arrowright' || k === 'd') input.right = false;
});

canvas.addEventListener('pointerdown', (e) => {
  ensureAudio();
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) * (VIEW_W / r.width);
  const y = (e.clientY - r.top) * (VIEW_H / r.height);
  handleTap(x, y);
});

document.querySelectorAll('.dbtn').forEach((btn) => {
  const dir = btn.dataset.dir;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    ensureAudio();
    input[dir] = true;
  });
  const release = () => { input[dir] = false; };
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
  btn.addEventListener('pointerleave', release);
});

el.abtn.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  ensureAudio();
  actionQueued = true;
});

el.resetBtn.addEventListener('click', () => initLevel(state.levelIndex));
el.notebookBtn.addEventListener('click', openNotebook);
el.closeNotebook.addEventListener('click', () => el.notebookModal.classList.add('hidden'));
el.submitAnswer.addEventListener('click', submitAnswer);
el.cancelDeduction.addEventListener('click', closeDeduction);

if (window.matchMedia('(pointer: coarse)').matches) {
  el.touchControls.classList.add('show');
}

initLevel(0);
setInterval(heatTick, 500);
requestAnimationFrame(frame);
