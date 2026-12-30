// ============================================================
// THE SWITCH HOUSE — Game Logic
// ============================================================

// ---------- Level Definitions ----------
const LEVELS = [
  {
    name: "Floor 1 — The Classic",
    numSwitches: 3,
    numLamps: 1,
    inspections: 1,
    hasDuds: false,
    hasShared: false,
    timeLimit: null,
    hint: "Flip switches, then go upstairs to investigate. You only get ONE trip!",
    solutionHint: "Tip: bulbs stay warm after being turned off. Use that!"
  },
  {
    name: "Floor 2 — The Twin Problem",
    numSwitches: 4,
    numLamps: 2,
    inspections: 1,
    hasDuds: true,
    hasShared: true,
    timeLimit: null,
    hint: "One switch is a dud. One switch controls BOTH lamps. One trip only!",
    solutionHint: "Tip: listen for buzzing. Energized circuits hum."
  },
  {
    name: "Floor 3 — The Timer",
    numSwitches: 5,
    numLamps: 3,
    inspections: 1,
    hasDuds: false,
    hasShared: false,
    timeLimit: 120,
    hint: "5 switches, 3 lamps, and a 2-minute timer. Think fast!",
    solutionHint: "Tip: you can label switches before going up. Plan ahead!"
  }
];

// ---------- Game State ----------
const state = {
  levelIndex: 0,
  switches: [],       // { id, on, controls: [lampIds], isDud }
  lamps: [],          // { id, on, heat: 0-100, controlledBy: switchId }
  inspectionsLeft: 1,
  upstairs: false,
  timer: null,
  timeRemaining: null,
  notebook: [],
  gameOver: false,
  startTime: null
};

// ---------- DOM References ----------
const el = {
  floorLabel: document.getElementById('floor-label'),
  timer: document.getElementById('timer'),
  inspections: document.getElementById('inspections'),
  downstairs: document.getElementById('downstairs'),
  upstairs: document.getElementById('upstairs'),
  deduction: document.getElementById('deduction'),
  switches: document.getElementById('switches'),
  lamps: document.getElementById('lamps'),
  switchHint: document.getElementById('switch-hint'),
  lampHint: document.getElementById('lamp-hint'),
  goUpstairs: document.getElementById('go-upstairs'),
  goDownstairs: document.getElementById('go-downstairs'),
  deductionForm: document.getElementById('deduction-form'),
  submitAnswer: document.getElementById('submit-answer'),
  message: document.getElementById('message'),
  resetBtn: document.getElementById('reset-btn'),
  notebookBtn: document.getElementById('notebook-btn'),
  notebookModal: document.getElementById('notebook-modal'),
  notebookContent: document.getElementById('notebook-content'),
  closeNotebook: document.getElementById('close-notebook')
};

// ---------- Initialization ----------
function initLevel(levelIndex) {
  const level = LEVELS[levelIndex];
  state.levelIndex = levelIndex;
  state.inspectionsLeft = level.inspections;
  state.upstairs = false;
  state.gameOver = false;
  state.notebook = [];
  state.startTime = Date.now();

  // Clear timer
  if (state.timer) {
    clearInterval(state.timer);
    state.timer = null;
  }

  // Build switches
  state.switches = [];
  for (let i = 0; i < level.numSwitches; i++) {
    state.switches.push({
      id: i,
      on: false,
      controls: [],
      isDud: false
    });
  }

  // Build lamps
  state.lamps = [];
  for (let i = 0; i < level.numLamps; i++) {
    state.lamps.push({
      id: i,
      on: false,
      heat: 0,
      controlledBy: null
    });
  }

  // Assign switch→lamp mappings
  assignMappings(level);

  // Start timer if needed
  if (level.timeLimit) {
    state.timeRemaining = level.timeLimit;
    state.timer = setInterval(tickTimer, 1000);
  } else {
    state.timeRemaining = null;
  }

  // Heat simulation loop
  startHeatSimulation();

  render();
  addNotebook(`--- ${level.name} ---`);
  addNotebook(level.hint);
}

function assignMappings(level) {
  const switchIds = state.switches.map(s => s.id);
  const lampIds = state.lamps.map(l => l.id);

  // Shuffle switches
  const shuffled = [...switchIds].sort(() => Math.random() - 0.5);

  if (level.hasShared && level.numLamps === 2 && level.numSwitches === 4) {
    // Floor 2 special: one switch controls both, one is dud, two control one each
    state.switches[shuffled[0]].controls = [0, 1];       // shared
    state.switches[shuffled[0]].isDud = false;
    state.switches[shuffled[1]].controls = [];            // dud
    state.switches[shuffled[1]].isDud = true;
    state.switches[shuffled[2]].controls = [0];           // lamp 0 only (but shared already covers it)
    state.switches[shuffled[2]].isDud = false;
    state.switches[shuffled[3]].controls = [1];           // lamp 1 only
    state.switches[shuffled[3]].isDud = false;
    // Actually, let's simplify: shared controls both, two others are duds
    state.switches[shuffled[0]].controls = [0, 1];
    state.switches[shuffled[1]].controls = [];
    state.switches[shuffled[1]].isDud = true;
    state.switches[shuffled[2]].controls = [];
    state.switches[shuffled[2]].isDud = true;
    state.switches[shuffled[3]].controls = [];
    state.switches[shuffled[3]].isDud = true;
  } else {
    // Standard: each lamp controlled by exactly one switch, rest are duds
    for (let i = 0; i < lampIds.length; i++) {
      const sw = state.switches[shuffled[i]];
      sw.controls = [lampIds[i]];
      sw.isDud = false;
      state.lamps[lampIds[i]].controlledBy = sw.id;
    }
    // Remaining switches are duds
    for (let i = lampIds.length; i < shuffled.length; i++) {
      state.switches[shuffled[i]].controls = [];
      state.switches[shuffled[i]].isDud = true;
    }
  }

  // For shared case, set lamp.controlledBy
  if (level.hasShared) {
    state.lamps[0].controlledBy = shuffled[0];
    state.lamps[1].controlledBy = shuffled[0];
  }
}

// ---------- Heat Simulation ----------
let heatInterval = null;
function startHeatSimulation() {
  if (heatInterval) clearInterval(heatInterval);
  heatInterval = setInterval(() => {
    state.lamps.forEach(lamp => {
      const controllingSwitch = state.switches.find(s => s.controls.includes(lamp.id));
      const isEnergized = controllingSwitch && controllingSwitch.on && !controllingSwitch.isDud;

      if (isEnergized) {
        lamp.on = true;
        lamp.heat = Math.min(100, lamp.heat + 5);
      } else {
        lamp.on = false;
        lamp.heat = Math.max(0, lamp.heat - 2);
      }
    });

    // Update bulb visuals if upstairs
    if (state.upstairs) {
      updateBulbVisuals();
    }
  }, 500);
}

function getBulbTempClass(heat) {
  if (heat <= 0) return 'cold';
  if (heat < 40) return 'cold';
  if (heat < 80) return 'warm';
  return 'hot';
}

function getBulbTempLabel(heat) {
  if (heat <= 0) return '❄️ Cold';
  if (heat < 40) return '❄️ Cold';
  if (heat < 80) return '🌡️ Warm';
  return '🔥 Hot';
}

// ---------- Timer ----------
function tickTimer() {
  state.timeRemaining--;
  const mins = Math.floor(state.timeRemaining / 60);
  const secs = state.timeRemaining % 60;
  el.timer.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;

  if (state.timeRemaining <= 0) {
    clearInterval(state.timer);
    showMessage("⏰ Time's Up!", "The sun is rising. The house resets...", () => {
      initLevel(state.levelIndex);
    });
  }
}

// ---------- Rendering ----------
function render() {
  const level = LEVELS[state.levelIndex];
  el.floorLabel.textContent = level.name;
  el.inspections.textContent = `Inspections: ${state.inspectionsLeft}`;
  el.switchHint.textContent = level.hint;

  if (state.timeRemaining !== null) {
    const mins = Math.floor(state.timeRemaining / 60);
    const secs = state.timeRemaining % 60;
    el.timer.textContent = `⏱️ ${mins}:${secs.toString().padStart(2, '0')}`;
  } else {
    el.timer.textContent = '🌙 Night';
  }

  renderSwitches();
  renderLamps();
  updateFloors();
}

function renderSwitches() {
  el.switches.innerHTML = '';
  state.switches.forEach(sw => {
    const unit = document.createElement('div');
    unit.className = 'switch-unit';

    const label = document.createElement('div');
    label.className = 'switch-label';
    label.textContent = `Switch ${sw.id + 1}`;

    const switchEl = document.createElement('div');
    switchEl.className = `switch ${sw.on ? 'on' : ''}`;
    switchEl.innerHTML = '<div class="switch-toggle"></div>';
    switchEl.addEventListener('click', () => toggleSwitch(sw.id));

    const stateLabel = document.createElement('div');
    stateLabel.className = 'switch-state';
    stateLabel.textContent = sw.on ? 'ON' : 'OFF';

    unit.appendChild(label);
    unit.appendChild(switchEl);
    unit.appendChild(stateLabel);
    el.switches.appendChild(unit);
  });
}

function renderLamps() {
  el.lamps.innerHTML = '';
  state.lamps.forEach(lamp => {
    const unit = document.createElement('div');
    unit.className = 'lamp-unit';

    const label = document.createElement('div');
    label.className = 'lamp-label';
    label.textContent = `Lamp ${lamp.id + 1}`;

    const bulb = document.createElement('div');
    bulb.className = 'bulb';
    bulb.id = `bulb-${lamp.id}`;
    bulb.addEventListener('click', () => feelBulb(lamp.id));

    const temp = document.createElement('div');
    temp.className = 'bulb-temp';
    temp.id = `temp-${lamp.id}`;
    temp.textContent = '?';

    unit.appendChild(label);
    unit.appendChild(bulb);
    unit.appendChild(temp);
    el.lamps.appendChild(unit);
  });
  updateBulbVisuals();
}

function updateBulbVisuals() {
  state.lamps.forEach(lamp => {
    const bulb = document.getElementById(`bulb-${lamp.id}`);
    const temp = document.getElementById(`temp-${lamp.id}`);
    if (!bulb || !temp) return;

    bulb.className = 'bulb';
    if (lamp.on) {
      bulb.classList.add('on');
      temp.textContent = '💡 ON';
    } else {
      const tempClass = getBulbTempClass(lamp.heat);
      bulb.classList.add(tempClass);
      // Only show temp if player has felt it
      if (temp.dataset.felt === 'true') {
        temp.textContent = getBulbTempLabel(lamp.heat);
      }
    }
  });
}

function updateFloors() {
  if (state.upstairs) {
    el.downstairs.classList.add('hidden');
    el.upstairs.classList.remove('hidden');
  } else {
    el.downstairs.classList.remove('hidden');
    el.upstairs.classList.add('hidden');
  }
}

// ---------- Actions ----------
function toggleSwitch(switchId) {
  if (state.gameOver) return;
  const sw = state.switches[switchId];
  sw.on = !sw.on;
  addNotebook(`Flipped Switch ${switchId + 1} → ${sw.on ? 'ON' : 'OFF'}`);
  renderSwitches();
}

function feelBulb(lampId) {
  if (state.gameOver) return;
  const lamp = state.lamps[lampId];
  const temp = document.getElementById(`temp-${lampId}`);
  temp.dataset.felt = 'true';

  if (lamp.on) {
    temp.textContent = '💡 ON (and hot!)';
    addNotebook(`Lamp ${lampId + 1}: ON and hot`);
  } else {
    const label = getBulbTempLabel(lamp.heat);
    temp.textContent = label;
    addNotebook(`Lamp ${lampId + 1}: ${label}`);
  }
  updateBulbVisuals();
}

function goUpstairs() {
  if (state.gameOver) return;
  if (state.inspectionsLeft <= 0) {
    showMessage("🚫 No Inspections Left", "You've used all your trips upstairs. Submit your deduction!", null);
    return;
  }
  state.inspectionsLeft--;
  state.upstairs = true;
  el.inspections.textContent = `Inspections: ${state.inspectionsLeft}`;
  addNotebook(`Went upstairs (inspections left: ${state.inspectionsLeft})`);
  updateFloors();

  // Show deduction after going upstairs
  if (state.inspectionsLeft === 0) {
    setTimeout(() => showDeduction(), 500);
  }
}

function goDownstairs() {
  state.upstairs = false;
  updateFloors();
  if (state.inspectionsLeft === 0) {
    showDeduction();
  }
}

function showDeduction() {
  const level = LEVELS[state.levelIndex];
  el.deduction.classList.remove('hidden');
  el.deductionForm.innerHTML = '';

  state.lamps.forEach(lamp => {
    const row = document.createElement('div');
    row.className = 'deduction-row';

    const label = document.createElement('label');
    label.textContent = `Lamp ${lamp.id + 1}:`;

    const select = document.createElement('select');
    select.id = `deduct-lamp-${lamp.id}`;
    select.innerHTML = '<option value="">— select switch —</option>';
    state.switches.forEach(sw => {
      const opt = document.createElement('option');
      opt.value = sw.id;
      opt.textContent = `Switch ${sw.id + 1}`;
      select.appendChild(opt);
    });

    row.appendChild(label);
    row.appendChild(select);
    el.deductionForm.appendChild(row);
  });

  // Dud options for switches not controlling any lamp
  const dudRow = document.createElement('div');
  dudRow.className = 'deduction-row';
  dudRow.innerHTML = `<label>Dud switches:</label><input type="text" id="deduct-duds" placeholder="e.g. 3, 4" style="padding:8px 16px;border-radius:8px;border:1px solid rgba(255,255,255,0.2);background:var(--bg-medium);color:var(--text);font-size:0.95rem;width:200px;">`;
  el.deductionForm.appendChild(dudRow);
}

function submitAnswer() {
  if (state.gameOver) return;

  const level = LEVELS[state.levelIndex];
  let correct = true;
  const results = [];

  // Check lamp→switch mappings
  state.lamps.forEach(lamp => {
    const select = document.getElementById(`deduct-lamp-${lamp.id}`);
    const guessedSwitch = parseInt(select.value);
    const actualSwitch = lamp.controlledBy;

    if (guessedSwitch === actualSwitch) {
      results.push(`✅ Lamp ${lamp.id + 1} → Switch ${actualSwitch + 1} correct!`);
    } else {
      results.push(`❌ Lamp ${lamp.id + 1}: you said Switch ${guessedSwitch + 1}, but it's Switch ${actualSwitch + 1}`);
      correct = false;
    }
  });

  if (correct) {
    state.gameOver = true;
    if (state.timer) clearInterval(state.timer);
    if (heatInterval) clearInterval(heatInterval);

    if (state.levelIndex < LEVELS.length - 1) {
      showMessage(
        "🎉 Correct!",
        results.join('\n') + `\n\nProgressing to ${LEVELS[state.levelIndex + 1].name}...`,
        () => {
          el.deduction.classList.add('hidden');
          initLevel(state.levelIndex + 1);
        }
      );
    } else {
      showMessage(
        "🏆 You Win!",
        results.join('\n') + "\n\nYou've mapped every switch in the house. You may leave... until the next night.",
        null
      );
    }
  } else {
    showMessage("❌ Not Quite", results.join('\n') + "\n\nTry again!", null);
  }
}

// ---------- Notebook ----------
function addNotebook(text) {
  const time = new Date().toLocaleTimeString();
  state.notebook.push(`[${time}] ${text}`);
}

function openNotebook() {
  el.notebookContent.innerHTML = state.notebook
    .map(entry => `<div class="entry">${entry}</div>`)
    .join('');
  el.notebookModal.classList.remove('hidden');
}

function closeNotebook() {
  el.notebookModal.classList.add('hidden');
}

// ---------- Message Overlay ----------
function showMessage(title, body, callback) {
  el.message.innerHTML = `
    <h2>${title}</h2>
    <p style="white-space:pre-line;">${body}</p>
    <button class="btn-primary" id="message-ok">OK</button>
  `;
  el.message.classList.remove('hidden');
  document.getElementById('message-ok').addEventListener('click', () => {
    el.message.classList.add('hidden');
    if (callback) callback();
  });
}

// ---------- Event Listeners ----------
el.goUpstairs.addEventListener('click', goUpstairs);
el.goDownstairs.addEventListener('click', goDownstairs);
el.submitAnswer.addEventListener('click', submitAnswer);
el.resetBtn.addEventListener('click', () => initLevel(state.levelIndex));
el.notebookBtn.addEventListener('click', openNotebook);
el.closeNotebook.addEventListener('click', closeNotebook);

// ---------- Start Game ----------
initLevel(0);
