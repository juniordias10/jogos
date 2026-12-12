(() => {
  'use strict';

  // =========================================================
  // PERSONAGENS
  // =========================================================
  const CHARACTERS = [
    {
      id: 'bernadinho',
      name: 'Bernadinho',
      tag: 'Equilibrado',
      kartColor: '#e63946',
      trimColor: '#1d3557',
      helmetColor: '#2563eb',
      skinColor: '#f4c7a1',
      hairColor: '#3d2516',
      accessory: 'cap',
      stats: { speed: 4, accel: 4, handling: 4 },
      maxSpeed: 11800,
      accel: 6600,
      handling: 2.35
    },
    {
      id: 'benicio',
      name: 'Benício',
      tag: 'Velocidade Máxima',
      kartColor: '#2a9d8f',
      trimColor: '#e9c46a',
      helmetColor: '#f59e0b',
      skinColor: '#f1c27d',
      hairColor: '#1f1a17',
      accessory: 'goggles',
      stats: { speed: 5, accel: 3, handling: 3 },
      maxSpeed: 12600,
      accel: 5700,
      handling: 2.05
    },
    {
      id: 'prima',
      name: 'Prima',
      tag: 'Ágil & Drift',
      kartColor: '#d946ef',
      trimColor: '#fde047',
      helmetColor: '#ec4899',
      skinColor: '#f7d5b9',
      hairColor: '#6b2d1a',
      accessory: 'star',
      stats: { speed: 3, accel: 5, handling: 5 },
      maxSpeed: 11300,
      accel: 7600,
      handling: 2.75
    }
  ];

  const ITEMS = [
    { id: 'turbo', icon: '🍄', label: 'TURBO' },
    { id: 'casco', icon: '🐢', label: 'CASCO' },
    { id: 'banana', icon: '🍌', label: 'BANANA' }
  ];

  // =========================================================
  // CONSTANTES DO MOTOR PSEUDO-3D
  // =========================================================
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const minimapCanvas = document.getElementById('minimap');
  const mCtx = minimapCanvas.getContext('2d');

  const W = canvas.width;
  const H = canvas.height;
  const ROAD_WIDTH = 2000;
  const SEGMENT_LENGTH = 200;
  const RUMBLE_LENGTH = 3;
  const CAMERA_HEIGHT = 1000;
  const CAMERA_DEPTH = 1 / Math.tan((100 / 2) * Math.PI / 180); // FOV 100
  const DRAW_DISTANCE = 220;
  const TOTAL_LAPS = 3;

  // =========================================================
  // ESTADO GLOBAL
  // =========================================================
  let selectedCharId = 'bernadinho';
  let gameMode = 'single'; // 'single' | 'together'
  let aiDifficulty = 'medium'; // 'easy' | 'medium' | 'hard'
  let continuousMode = true; // true = pista contínua sem fim, false = 3 voltas
  let viewAllInRace = false;

  const AI_PRESETS = {
    easy: { baseSkill: 0.78, rubberUp: 0.96, rubberDown: 0.85, itemChance: 0.008 },
    medium: { baseSkill: 0.88, rubberUp: 1.01, rubberDown: 0.92, itemChance: 0.014 },
    hard: { baseSkill: 0.96, rubberUp: 1.06, rubberDown: 0.96, itemChance: 0.022 }
  };

  const togetherRoles = {
    bernadinho: true, // true = Humano, false = IA
    benicio: false,
    prima: false
  };

  const PLAYER_CONTROLS = [
    {
      badge: 'J1',
      hint: 'WASD • Espaço (Drift) • E (Item)',
      up: ['KeyW'],
      down: ['KeyS'],
      left: ['KeyA'],
      right: ['KeyD'],
      drift: ['Space'],
      item: ['KeyE']
    },
    {
      badge: 'J2',
      hint: 'Setas • Shift Dir (Drift) • Enter (Item)',
      up: ['ArrowUp'],
      down: ['ArrowDown'],
      left: ['ArrowLeft'],
      right: ['ArrowRight'],
      drift: ['ShiftRight', 'Slash'],
      item: ['Enter', 'ControlRight']
    },
    {
      badge: 'J3',
      hint: 'IJKL • O (Drift) • U (Item)',
      up: ['KeyI'],
      down: ['KeyK'],
      left: ['KeyJ'],
      right: ['KeyL'],
      drift: ['KeyO'],
      item: ['KeyU']
    }
  ];

  let gameState = 'select'; // select | countdown | racing | paused | finished
  let segments = [];
  let trackLength = 0;
  let minimapPoints = [];
  let racers = [];
  let projectiles = []; // cascos
  let hazards = [];     // bananas
  let raceTime = 0;
  let countdownTimer = 0;
  let lastCountdownNum = 4;
  let lastTimestamp = 0;
  let animFrameId = null;

  const keys = {};
  const touchKeys = {};
  const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  if (isTouchDevice) {
    document.body.classList.add('touch-device');
  }

  // =========================================================
  // ELEMENTOS DE UI
  // =========================================================
  const selectScreen = document.getElementById('select-screen');
  const pauseScreen = document.getElementById('pause-screen');
  const resultScreen = document.getElementById('result-screen');
  const hud = document.getElementById('hud');
  const charGrid = document.getElementById('character-grid');

  const hudPos = document.getElementById('hud-position');
  const hudLap = document.getElementById('hud-lap');
  const hudTime = document.getElementById('hud-time');
  const hudSpeed = document.getElementById('hud-speed');
  const driftBar = document.getElementById('drift-bar');
  const itemSlot = document.getElementById('item-slot');
  const itemIcon = document.getElementById('item-icon');
  const itemLabel = document.getElementById('item-label');
  const countdownEl = document.getElementById('countdown-overlay');
  const eventBanner = document.getElementById('event-banner');

  // =========================================================
  // DESENHO DE AVATARES & KARTS
  // =========================================================
  function drawAvatarOnCanvas(c, char) {
    const cw = c.width;
    const ch = c.height;
    const g = c.getContext('2d');
    g.clearRect(0, 0, cw, ch);

    const cx = cw / 2;
    const cy = ch * 0.62;

    // Sombra
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath();
    g.ellipse(cx, cy + 20, 36, 10, 0, 0, Math.PI * 2);
    g.fill();

    // Rodas
    g.fillStyle = '#1f2937';
    g.fillRect(cx - 38, cy + 2, 14, 20);
    g.fillRect(cx + 24, cy + 2, 14, 20);

    // Corpo do Kart
    g.fillStyle = char.kartColor;
    g.beginPath();
    g.roundRect(cx - 30, cy - 6, 60, 26, 8);
    g.fill();

    g.fillStyle = char.trimColor;
    g.fillRect(cx - 18, cy - 6, 36, 8);

    // Cabeça / Capacete
    g.fillStyle = char.skinColor;
    g.beginPath();
    g.arc(cx, cy - 20, 17, 0, Math.PI * 2);
    g.fill();

    // Capacete / Boné
    g.fillStyle = char.helmetColor;
    g.beginPath();
    g.arc(cx, cy - 23, 18, Math.PI, 0);
    g.fill();

    if (char.accessory === 'cap') {
      g.fillStyle = char.kartColor;
      g.fillRect(cx - 16, cy - 25, 32, 6);
    } else if (char.accessory === 'goggles') {
      g.fillStyle = '#fde047';
      g.fillRect(cx - 13, cy - 24, 11, 7);
      g.fillRect(cx + 2, cy - 24, 11, 7);
    } else if (char.accessory === 'star') {
      g.fillStyle = '#fde047';
      g.beginPath();
      g.arc(cx, cy - 31, 5, 0, Math.PI * 2);
      g.fill();
    }

    // Olhos
    g.fillStyle = '#111827';
    g.beginPath();
    g.arc(cx - 6, cy - 17, 2.3, 0, Math.PI * 2);
    g.arc(cx + 6, cy - 17, 2.3, 0, Math.PI * 2);
    g.fill();

    // Sorriso
    g.strokeStyle = '#7c2d12';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(cx, cy - 13, 6, 0.15 * Math.PI, 0.85 * Math.PI);
    g.stroke();
  }

  const selectSubtitle = document.getElementById('select-subtitle');
  const controlsHint = document.getElementById('controls-hint');

  function updateControlsHint() {
    if (gameMode === 'single') {
      selectSubtitle.textContent = 'Escolha seu piloto para correr!';
      controlsHint.innerHTML = `
        <span><b>↑/W</b> Acelerar</span>
        <span><b>↓/S</b> Frear/Ré</span>
        <span><b>← → / A D</b> Virar</span>
        <span><b>Espaço/Shift</b> Drift + Turbo</span>
        <span><b>E / Enter</b> Usar Item</span>
      `;
    } else {
      selectSubtitle.textContent = 'Todos os 3 pilotos na tela ao mesmo tempo! Clique para alternar Jogador ou Robô.';
      controlsHint.innerHTML = `
        <span><b>J1 (Bernadinho)</b> WASD + Espaço + E</span>
        <span><b>J2 (Benício)</b> Setas + Shift Dir + Enter</span>
        <span><b>J3 (Prima)</b> IJKL + O + U</span>
      `;
    }
  }

  const btnViewMode = document.getElementById('btn-view-mode');

  function syncViewModeUI() {
    hud.classList.toggle('multi-mode', viewAllInRace);
    btnViewMode.classList.toggle('active', viewAllInRace);
    btnViewMode.title = viewAllInRace ? 'Voltar para Câmera Única (V)' : 'Ver Todos os Pilotos (V)';
  }

  document.querySelectorAll('.lap-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      continuousMode = btn.dataset.laps === 'continuous';
      document.querySelectorAll('.lap-btn').forEach((b) => b.classList.toggle('active', b === btn));
      window.kartAudio.init();
      window.kartAudio.beep(600, 0.08, 'triangle', 0.08);
    });
  });

  document.querySelectorAll('.diff-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      aiDifficulty = btn.dataset.diff;
      document.querySelectorAll('.diff-btn').forEach((b) => b.classList.toggle('active', b === btn));
      window.kartAudio.init();
      window.kartAudio.beep(580, 0.08, 'triangle', 0.08);
    });
  });

  document.querySelectorAll('.mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      gameMode = btn.dataset.mode;
      document.querySelectorAll('.mode-btn').forEach((b) => b.classList.toggle('active', b === btn));
      window.kartAudio.init();
      window.kartAudio.beep(520, 0.08, 'triangle', 0.08);
      updateControlsHint();
      renderCharacterSelect();
    });
  });

  function renderCharacterSelect() {
    charGrid.innerHTML = '';
    CHARACTERS.forEach((char, idx) => {
      const card = document.createElement('div');
      if (gameMode === 'single') {
        card.className = 'char-card' + (char.id === selectedCharId ? ' selected' : '');
        card.onclick = () => {
          selectedCharId = char.id;
          window.kartAudio.init();
          window.kartAudio.beep(620, 0.08, 'triangle', 0.08);
          renderCharacterSelect();
        };
      } else {
        card.className = 'char-card together-active';
        card.onclick = () => {
          togetherRoles[char.id] = !togetherRoles[char.id];
          window.kartAudio.init();
          window.kartAudio.beep(togetherRoles[char.id] ? 660 : 420, 0.08, 'triangle', 0.08);
          renderCharacterSelect();
        };
      }

      const avatarCanvas = document.createElement('canvas');
      avatarCanvas.className = 'char-avatar';
      avatarCanvas.width = 110;
      avatarCanvas.height = 94;
      drawAvatarOnCanvas(avatarCanvas, char);

      const statRow = (label, val) => `
        <div class="stat-row">
          <span>${label}</span>
          <div class="stat-bar-bg">
            <div class="stat-bar-fill" style="width: ${val * 20}%"></div>
          </div>
        </div>
      `;

      card.appendChild(avatarCanvas);
      const info = document.createElement('div');
      info.style.width = '100%';
      const isHuman = togetherRoles[char.id];
      const ctrl = PLAYER_CONTROLS[idx];
      info.innerHTML = `
        <div class="char-name">${char.name}</div>
        <div class="char-tag">${char.tag}</div>
        <div class="stats-list">
          ${statRow('Velocidade', char.stats.speed)}
          ${statRow('Aceleração', char.stats.accel)}
          ${statRow('Curva', char.stats.handling)}
        </div>
        ${gameMode === 'together' ? `
          <button type="button" class="role-toggle ${isHuman ? 'human' : 'ai'}">
            ${isHuman ? `🎮 ${ctrl.badge} JOGADOR` : '🤖 ROBÔ (IA)'}
          </button>
          <div class="control-pill">${isHuman ? ctrl.hint : 'Piloto Automático'}</div>
        ` : ''}
      `;
      card.appendChild(info);
      charGrid.appendChild(card);
    });
  }

  // =========================================================
  // CONSTRUÇÃO DA PISTA
  // =========================================================
  function easeIn(a, b, p) { return a + (b - a) * Math.pow(p, 2); }
  function easeInOut(a, b, p) { return a + (b - a) * ((-Math.cos(p * Math.PI) / 2) + 0.5); }

  function addSegment(curve, y) {
    const n = segments.length;
    const prevY = n > 0 ? segments[n - 1].p2.world.y : 0;
    const rumble = Math.floor(n / RUMBLE_LENGTH) % 2 === 0;
    segments.push({
      index: n,
      p1: { world: { x: 0, y: prevY, z: n * SEGMENT_LENGTH }, camera: {}, screen: {} },
      p2: { world: { x: 0, y: y, z: (n + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
      curve,
      sprites: [],
      boostPad: false,
      itemBoxes: [],
      color: rumble
        ? { road: '#4b5563', grass: '#15803d', rumble: '#ef4444', lane: '#f8fafc' }
        : { road: '#3f4754', grass: '#166534', rumble: '#f8fafc', lane: '#3f4754' }
    });
  }

  function addRoad(enter, hold, leave, curve, y) {
    const startY = segments.length > 0 ? segments[segments.length - 1].p2.world.y : 0;
    const endY = startY + y * SEGMENT_LENGTH;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }

  function buildTrack() {
    segments = [];
    // Circuito Copa Thermas (fechado em loop — pista estendida)
    addRoad(25, 45, 25, 0, 0);          // Reta principal (largada)
    addRoad(25, 65, 25, 2.6, 16);       // Curva longa à direita subindo
    addRoad(20, 40, 20, -3.2, -12);     // S rápido à esquerda descendo
    addRoad(20, 40, 20, 2.8, 10);       // Chicane à direita subindo
    addRoad(20, 55, 20, 0, -14);        // Reta de alta velocidade descendo
    addRoad(25, 65, 25, -3.5, 18);      // Curva longa à esquerda subindo
    addRoad(20, 45, 20, 3.0, -10);      // Cotovelo à direita
    addRoad(25, 55, 25, -2.4, -8);      // Curva em S no vale
    addRoad(20, 50, 20, 0, 10);         // Reta oposta
    addRoad(25, 60, 25, 3.1, -10);      // Curva final à direita

    // Ajustar último Y para fechar exatamente em 0
    const lastSeg = segments[segments.length - 1];
    lastSeg.p2.world.y = 0;

    trackLength = segments.length * SEGMENT_LENGTH;

    // Decoração lateral (palmeiras, guarda-sóis, placas)
    for (let i = 0; i < segments.length; i++) {
      if (i % 7 === 0) {
        segments[i].sprites.push({ type: 'palm', offset: -1.35 - Math.random() * 0.6 });
        segments[i].sprites.push({ type: 'palm', offset: 1.35 + Math.random() * 0.6 });
      }
      if (i % 15 === 4) {
        segments[i].sprites.push({ type: 'umbrella', offset: i % 30 === 4 ? -1.45 : 1.45 });
      }
      if (i % 45 === 10) {
        segments[i].sprites.push({ type: 'banner', offset: -1.25 });
        segments[i].sprites.push({ type: 'banner', offset: 1.25 });
      }
    }

    // Faixas de Turbo na pista
    [55, 195, 345, 470, 620, 770, 895].forEach((idx) => {
      if (segments[idx]) {
        segments[idx].boostPad = true;
        segments[idx].boostOffset = (idx % 2 === 0) ? -0.35 : 0.35;
      }
    });

    // Caixas de Item (?)
    [35, 145, 280, 420, 560, 700, 845].forEach((idx) => {
      if (segments[idx]) {
        [-0.55, 0, 0.55].forEach((off) => {
          segments[idx].itemBoxes.push({ offset: off, respawnTimer: 0 });
        });
      }
    });

    // Pré-calcular coordenadas 2D para o minimapa (com fechamento contínuo)
    minimapPoints = [];
    let mx = 0, my = 0, angle = 0;
    for (let i = 0; i < segments.length; i++) {
      angle += segments[i].curve * 0.0115;
      mx += Math.cos(angle) * 2.2;
      my += Math.sin(angle) * 2.2;
      minimapPoints.push({ x: mx, y: my });
    }
    // Fechar o loop suavemente para o minimapa ser uma pista contínua
    const totalPts = minimapPoints.length || 1;
    const errX = mx;
    const errY = my;
    minimapPoints = minimapPoints.map((p, i) => ({
      x: p.x - errX * ((i + 1) / totalPts),
      y: p.y - errY * ((i + 1) / totalPts)
    }));
    // Normalizar minimapa para caber em 140x140
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    minimapPoints.forEach((p) => {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    });
    const span = Math.max(maxX - minX, maxY - minY) || 1;
    const pad = 18;
    const size = 140 - pad * 2;
    minimapPoints = minimapPoints.map((p) => ({
      x: pad + ((p.x - minX) / span) * size + (size - ((maxX - minX) / span) * size) / 2,
      y: pad + ((p.y - minY) / span) * size + (size - ((maxY - minY) / span) * size) / 2
    }));
  }

  function findSegment(z) {
    const wrapped = ((z % trackLength) + trackLength) % trackLength;
    return segments[Math.floor(wrapped / SEGMENT_LENGTH)];
  }

  // =========================================================
  // INICIALIZAR CORRIDA
  // =========================================================
  function startRace() {
    window.kartAudio.init();
    buildTrack();
    projectiles = [];
    hazards = [];
    raceTime = 0;
    countdownTimer = 3.6;
    lastCountdownNum = 4;

    const aiPreset = AI_PRESETS[aiDifficulty] || AI_PRESETS.medium;
    viewAllInRace = (gameMode === 'together');

    let lineup;
    if (gameMode === 'together') {
      const startOffsets = [
        { x: -0.48, z: trackLength - 400 },
        { x: 0.48, z: trackLength - 700 },
        { x: 0, z: trackLength - 1000 }
      ];
      lineup = CHARACTERS.map((char, idx) => ({
        char,
        isPlayer: !!togetherRoles[char.id],
        inputSlot: idx,
        x: startOffsets[idx].x,
        z: startOffsets[idx].z,
        aiSkill: aiPreset.baseSkill - idx * 0.015
      }));
    } else {
      const playerChar = CHARACTERS.find((c) => c.id === selectedCharId) || CHARACTERS[0];
      const aiChars = CHARACTERS.filter((c) => c.id !== playerChar.id);
      lineup = [
        { char: aiChars[0], isPlayer: false, inputSlot: -1, x: -0.45, z: trackLength - 400, aiSkill: aiPreset.baseSkill },
        { char: aiChars[1], isPlayer: false, inputSlot: -1, x: 0.45, z: trackLength - 700, aiSkill: aiPreset.baseSkill - 0.02 },
        { char: playerChar, isPlayer: true, inputSlot: 0, x: 0, z: trackLength - 1000, aiSkill: 1 }
      ];
    }
    syncViewModeUI();

    racers = lineup.map((entry, idx) => ({
      id: entry.char.id,
      char: entry.char,
      isPlayer: entry.isPlayer,
      inputSlot: entry.inputSlot,
      x: entry.x,
      z: entry.z,
      prevZ: entry.z,
      speed: 0,
      steer: 0,
      lap: 0,
      progress: 0, // z total acumulado para ranking preciso
      finished: false,
      finishTime: 0,
      item: null,
      boostTimer: 0,
      spinTimer: 0,
      driftDir: 0,
      driftCharge: 0,
      aiTargetX: entry.x,
      aiSkill: entry.aiSkill,
      rank: idx + 1
    }));

    selectScreen.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    resultScreen.classList.add('hidden');
    hud.classList.remove('hidden');
    eventBanner.classList.add('hidden');
    countdownEl.classList.remove('hidden');

    updateItemUI(null);
    gameState = 'countdown';

    if (animFrameId) cancelAnimationFrame(animFrameId);
    lastTimestamp = performance.now();
    animFrameId = requestAnimationFrame(gameLoop);
  }

  // =========================================================
  // ITENS E COMBATE
  // =========================================================
  function giveRandomItem(racer) {
    if (racer.item) return;
    const picked = ITEMS[Math.floor(Math.random() * ITEMS.length)];
    racer.item = picked;
    if (racer.isPlayer) {
      window.kartAudio.playItemPickup();
      if (gameMode === 'single') {
        updateItemUI(picked);
        showBanner(`ITEM: ${picked.icon} ${picked.label}!`, '#2563eb');
      } else {
        showBanner(`${racer.char.name}: ${picked.icon} ${picked.label}!`, '#2563eb');
      }
    }
  }

  function useItem(racer) {
    if (!racer.item) return;
    const item = racer.item;
    racer.item = null;
    if (racer.isPlayer && gameMode === 'single') updateItemUI(null);

    if (item.id === 'turbo') {
      racer.boostTimer = 2.2;
      if (racer.isPlayer) {
        window.kartAudio.playBoost();
        showBanner(gameMode === 'single' ? '🚀 TURBO ATIVADO!' : `🚀 ${racer.char.name}: TURBO!`, '#fb8500');
      }
    } else if (item.id === 'casco') {
      projectiles.push({
        ownerId: racer.id,
        x: racer.x,
        z: (racer.z + 260) % trackLength,
        speed: Math.max(racer.speed + 4500, 15500),
        ttl: 5.5
      });
      if (racer.isPlayer) window.kartAudio.playShell();
    } else if (item.id === 'banana') {
      hazards.push({
        ownerId: racer.id,
        x: racer.x,
        z: ((racer.z - 260) % trackLength + trackLength) % trackLength,
        ttl: 25
      });
      if (racer.isPlayer) window.kartAudio.beep(260, 0.1, 'sine', 0.1);
    }
  }

  function updateItemUI(item) {
    if (item) {
      itemIcon.textContent = item.icon;
      itemLabel.textContent = item.label;
      itemSlot.classList.add('has-item');
    } else {
      itemIcon.textContent = '—';
      itemLabel.textContent = 'SEM ITEM';
      itemSlot.classList.remove('has-item');
    }
  }

  let bannerTimeout = null;
  function showBanner(text, bg = '#d62828') {
    eventBanner.textContent = text;
    eventBanner.style.background = bg;
    eventBanner.classList.remove('hidden');
    clearTimeout(bannerTimeout);
    bannerTimeout = setTimeout(() => eventBanner.classList.add('hidden'), 1800);
  }

  // =========================================================
  // ATUALIZAÇÃO DE FÍSICA E IA
  // =========================================================
  function isAnyKey(codes) {
    return codes.some((c) => keys[c]);
  }

  function updateRacer(racer, dt) {
    const seg = findSegment(racer.z);
    const maxSpd = racer.char.maxSpeed;
    const accelRate = racer.char.accel;

    if (racer.spinTimer > 0) {
      racer.spinTimer -= dt;
      racer.speed = Math.max(0, racer.speed - 9500 * dt);
      racer.z = (racer.z + racer.speed * dt) % trackLength;
      return;
    }

    if (racer.boostTimer > 0) {
      racer.boostTimer -= dt;
    }

    if (racer.isPlayer && !racer.finished) {
      let up, down, left, right, driftKey;
      if (gameMode === 'single') {
        up = keys['ArrowUp'] || keys['KeyW'] || touchKeys['ArrowUp'];
        down = keys['ArrowDown'] || keys['KeyS'] || touchKeys['ArrowDown'];
        left = keys['ArrowLeft'] || keys['KeyA'] || touchKeys['ArrowLeft'];
        right = keys['ArrowRight'] || keys['KeyD'] || touchKeys['ArrowRight'];
        driftKey = keys['Space'] || keys['ShiftLeft'] || keys['ShiftRight'] || touchKeys['Space'];
      } else {
        const ctrl = PLAYER_CONTROLS[racer.inputSlot] || PLAYER_CONTROLS[0];
        const firstHuman = racers.find((r) => r.isPlayer);
        const useTouch = racer === firstHuman;
        up = isAnyKey(ctrl.up) || (useTouch && touchKeys['ArrowUp']);
        down = isAnyKey(ctrl.down) || (useTouch && touchKeys['ArrowDown']);
        left = isAnyKey(ctrl.left) || (useTouch && touchKeys['ArrowLeft']);
        right = isAnyKey(ctrl.right) || (useTouch && touchKeys['ArrowRight']);
        driftKey = isAnyKey(ctrl.drift) || (useTouch && touchKeys['Space']);
      }

      const currentMax = racer.boostTimer > 0 ? maxSpd * 1.32 : maxSpd;

      if (racer.boostTimer > 0) {
        racer.speed = Math.min(currentMax, racer.speed + accelRate * 1.8 * dt);
      } else if (up) {
        racer.speed = Math.min(currentMax, racer.speed + accelRate * dt);
      } else if (down) {
        racer.speed = Math.max(-maxSpd * 0.3, racer.speed - accelRate * 1.4 * dt);
      } else {
        racer.speed = Math.max(0, racer.speed - accelRate * 0.55 * dt);
      }

      const speedRatio = Math.abs(racer.speed) / maxSpd;
      const steerInput = (right ? 1 : 0) - (left ? 1 : 0);

      // Drift + Mini-Turbo
      if (driftKey && speedRatio > 0.45 && (steerInput !== 0 || racer.driftDir !== 0)) {
        if (racer.driftDir === 0) racer.driftDir = steerInput;
        racer.driftCharge = Math.min(1, racer.driftCharge + dt * 0.65);
        racer.steer = racer.driftDir * 0.85 + steerInput * 0.45;
      } else {
        if (racer.driftDir !== 0 && racer.driftCharge >= 0.55) {
          racer.boostTimer = Math.max(racer.boostTimer, 1.15);
          window.kartAudio.playBoost();
          showBanner(gameMode === 'single' ? '⚡ MINI-TURBO!' : `⚡ ${racer.char.name}: MINI-TURBO!`, '#06d6a0');
        }
        racer.driftDir = 0;
        racer.driftCharge = Math.max(0, racer.driftCharge - dt * 3);
        racer.steer = steerInput;
      }

      if (gameMode === 'single') {
        driftBar.style.width = `${Math.round(racer.driftCharge * 100)}%`;
      }

      const dx = racer.steer * dt * racer.char.handling * speedRatio;
      racer.x += dx;
      // Força centrífuga na curva
      racer.x -= (dx === 0 ? 0.85 : 0.75) * seg.curve * speedRatio * dt * 0.42;

    } else {
      // IA competitiva com rubber-banding de acordo com a dificuldade
      const aiPreset = AI_PRESETS[aiDifficulty] || AI_PRESETS.medium;
      const humans = racers.filter((r) => r.isPlayer);
      const refRacer = humans.length > 0
        ? humans.reduce((best, r) => (r.progress > best.progress ? r : best), humans[0])
        : racers.reduce((best, r) => (r.progress > best.progress ? r : best), racers[0]);
      const gap = refRacer ? (refRacer.progress - racer.progress) : 0;
      const rubber = gap > 4000 ? aiPreset.rubberUp : gap < -4000 ? aiPreset.rubberDown : 1.0;

      const targetMax = (racer.boostTimer > 0 ? maxSpd * 1.24 : maxSpd * racer.aiSkill * rubber);
      racer.speed = Math.min(targetMax, racer.speed + accelRate * 0.92 * dt);

      if (Math.random() < 0.02) {
        racer.aiTargetX = (Math.random() - 0.5) * 1.1;
      }
      // Desviar de bananas próximas
      for (const h of hazards) {
        const dz = ((h.z - racer.z + trackLength) % trackLength);
        if (dz < 1400 && Math.abs(h.x - racer.x) < 0.35) {
          racer.aiTargetX = h.x > 0 ? -0.55 : 0.55;
        }
      }
      const diffX = racer.aiTargetX - racer.x;
      racer.steer = Math.max(-1, Math.min(1, diffX * 2.5));
      racer.x += racer.steer * dt * 1.6;

      if (racer.item && Math.random() < aiPreset.itemChance) {
        useItem(racer);
      }
    }

    // Limites da pista e desaceleração na grama
    racer.x = Math.max(-2.0, Math.min(2.0, racer.x));
    if (Math.abs(racer.x) > 1.0 && racer.boostTimer <= 0 && racer.speed > maxSpd * 0.52) {
      racer.speed -= accelRate * 1.45 * dt;
    }

    // Avançar Z e checar volta
    racer.prevZ = racer.z;
    const deltaZ = racer.speed * dt;
    racer.z = ((racer.z + deltaZ) % trackLength + trackLength) % trackLength;
    racer.progress += deltaZ;

    // Cruzou linha de chegada?
    if (racer.prevZ > trackLength * 0.85 && racer.z < trackLength * 0.15) {
      racer.lap += 1;
      if (continuousMode) {
        if (racer.isPlayer && racer.lap >= 2) {
          window.kartAudio.playLap();
          const lapMsg = `♾️ VOLTA ${racer.lap}!`;
          showBanner(gameMode === 'single' ? lapMsg : `${racer.char.name}: ${lapMsg}`, '#2563eb');
        }
      } else {
        if (racer.isPlayer && racer.lap >= 2 && racer.lap <= TOTAL_LAPS) {
          window.kartAudio.playLap();
          const lapMsg = racer.lap === TOTAL_LAPS ? '🔥 ÚLTIMA VOLTA!' : `VOLTA ${racer.lap}/${TOTAL_LAPS}`;
          showBanner(gameMode === 'single' ? lapMsg : `${racer.char.name}: ${lapMsg}`, '#2563eb');
        }
        if (racer.lap > TOTAL_LAPS && !racer.finished) {
          racer.finished = true;
          racer.finishTime = raceTime;
          if (gameMode === 'single') {
            if (racer.isPlayer) finishRace();
          } else {
            const humans = racers.filter((r) => r.isPlayer);
            const allHumansFinished = humans.length > 0 ? humans.every((r) => r.finished) : true;
            if (allHumansFinished) {
              finishRace();
            } else if (racer.isPlayer) {
              showBanner(`🏁 ${racer.char.name} CHEGOU EM ${racer.rank}º!`, '#059669');
            }
          }
        }
      }
    }

    // Faixa de Turbo na pista
    const curSeg = findSegment(racer.z);
    if (curSeg.boostPad && Math.abs(racer.x - curSeg.boostOffset) < 0.32) {
      if (racer.boostTimer < 0.8) {
        racer.boostTimer = 1.4;
        if (racer.isPlayer) window.kartAudio.playBoost();
      }
    }

    // Caixas de Item
    for (const box of curSeg.itemBoxes) {
      if (box.respawnTimer <= 0 && Math.abs(racer.x - box.offset) < 0.28) {
        box.respawnTimer = 4.5;
        giveRandomItem(racer);
      }
    }
  }

  function updateWorldObjects(dt) {
    // Respawn de caixas de itens
    for (const seg of segments) {
      for (const box of seg.itemBoxes) {
        if (box.respawnTimer > 0) box.respawnTimer -= dt;
      }
    }

    // Colisão entre karts
    for (let i = 0; i < racers.length; i++) {
      for (let j = i + 1; j < racers.length; j++) {
        const a = racers[i], b = racers[j];
        const dz = Math.abs(a.z - b.z);
        if (dz < 180 && Math.abs(a.x - b.x) < 0.28) {
          const push = a.x < b.x ? -0.06 : 0.06;
          a.x += push;
          b.x -= push;
        }
      }
    }

    // Cascos
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.ttl -= dt;
      p.z = (p.z + p.speed * dt) % trackLength;

      // Leve teleguiado para o kart mais próximo à frente
      let hit = false;
      for (const r of racers) {
        if (r.id === p.ownerId) continue;
        const dz = (r.z - p.z + trackLength) % trackLength;
        if (dz < 900) {
          p.x += Math.sign(r.x - p.x) * dt * 1.4;
        }
        if ((dz < 180 || dz > trackLength - 180) && Math.abs(r.x - p.x) < 0.3) {
          r.spinTimer = 1.3;
          const ownerIsHuman = racers.some((o) => o.id === p.ownerId && o.isPlayer);
          if (r.isPlayer || ownerIsHuman) {
            window.kartAudio.playHit();
            showBanner(`🐢 ${r.char.name} FOI ATINGIDO!`, '#d62828');
          }
          hit = true;
          break;
        }
      }
      if (hit || p.ttl <= 0) projectiles.splice(i, 1);
    }

    // Bananas
    for (let i = hazards.length - 1; i >= 0; i--) {
      const h = hazards[i];
      h.ttl -= dt;
      let hit = false;
      for (const r of racers) {
        const dz = Math.abs(r.z - h.z);
        if (dz < 150 && Math.abs(r.x - h.x) < 0.28 && r.spinTimer <= 0) {
          r.spinTimer = 1.25;
          if (r.isPlayer) {
            window.kartAudio.playHit();
            showBanner(gameMode === 'single' ? '🍌 ESCORREGOU NA BANANA!' : `🍌 ${r.char.name} ESCORREGOU!`, '#ca8a04');
          }
          hit = true;
          break;
        }
      }
      if (hit || h.ttl <= 0) hazards.splice(i, 1);
    }

    // Ranking
    const sorted = [...racers].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    sorted.forEach((r, idx) => { r.rank = idx + 1; });
  }

  // =========================================================
  // RENDERIZAÇÃO PSEUDO-3D
  // =========================================================
  function project(p, cameraX, cameraY, cameraZ, vw = W, vh = H) {
    p.camera.x = (p.world.x || 0) - cameraX;
    p.camera.y = (p.world.y || 0) - cameraY;
    p.camera.z = (p.world.z || 0) - cameraZ;
    p.screen.scale = CAMERA_DEPTH / Math.max(1, p.camera.z);
    p.screen.x = Math.round((vw / 2) + (p.screen.scale * p.camera.x * vw / 2));
    p.screen.y = Math.round((vh / 2) - (p.screen.scale * p.camera.y * vh / 2));
    p.screen.w = Math.round(p.screen.scale * ROAD_WIDTH * vw / 2);
  }

  function drawPoly(x1, y1, x2, y2, x3, y3, x4, y4, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.lineTo(x4, y4);
    ctx.closePath();
    ctx.fill();
  }

  function drawSprite(type, screenX, screenY, scale, extra = {}, viewRatio = 1) {
    const size = scale * 1100 * viewRatio;
    if (size < 2) return;

    if (type === 'palm') {
      const h = size * 1.45;
      const w = size * 0.22;
      ctx.fillStyle = '#78350f';
      ctx.fillRect(screenX - w / 2, screenY - h, w, h);
      ctx.fillStyle = '#16a34a';
      for (let a = -2; a <= 2; a++) {
        ctx.beginPath();
        ctx.ellipse(screenX + a * size * 0.22, screenY - h, size * 0.35, size * 0.12, a * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (type === 'umbrella') {
      ctx.fillStyle = '#e5e7eb';
      ctx.fillRect(screenX - size * 0.04, screenY - size * 0.85, size * 0.08, size * 0.85);
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(screenX, screenY - size * 0.85, size * 0.42, Math.PI, 0);
      ctx.fill();
    } else if (type === 'banner') {
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(screenX - size * 0.4, screenY - size * 0.8, size * 0.8, size * 0.4);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(screenX - size * 0.36, screenY - size * 0.76, size * 0.72, size * 0.32);
    } else if (type === 'itemBox') {
      const s = size * 0.42;
      const bob = Math.sin(performance.now() * 0.006) * s * 0.12;
      ctx.fillStyle = '#06b6d4';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = Math.max(1, s * 0.08);
      ctx.fillRect(screenX - s / 2, screenY - s - bob, s, s);
      ctx.strokeRect(screenX - s / 2, screenY - s - bob, s, s);
      if (s > 12) {
        ctx.fillStyle = '#fff';
        ctx.font = `bold ${Math.round(s * 0.7)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('?', screenX, screenY - s * 0.25 - bob);
      }
    } else if (type === 'casco') {
      const r = Math.max(3.5, size * 0.34);
      const bob = Math.sin(performance.now() * 0.015) * r * 0.12;
      // Sombra no asfalto
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.ellipse(screenX, screenY - r * 0.1, r * 1.15, r * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();

      // Borda branca/amarela e casco verde
      ctx.fillStyle = '#16a34a';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = Math.max(1.5, r * 0.22);
      ctx.beginPath();
      ctx.arc(screenX, screenY - r * 0.9 - bob, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Brilho / detalhe do casco
      if (r > 6) {
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(screenX - r * 0.28, screenY - r * 1.15 - bob, r * 0.32, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (type === 'banana') {
      const s = Math.max(5, size * 0.44);
      // Sombra no asfalto
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.ellipse(screenX, screenY - s * 0.06, s * 0.62, s * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Casca de banana amarela com contorno escuro para destacar no asfalto
      ctx.save();
      ctx.translate(screenX, screenY - s * 0.45);
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#713f12';
      ctx.lineWidth = Math.max(1.5, s * 0.09);
      ctx.beginPath();
      ctx.moveTo(-s * 0.48, s * 0.18);
      ctx.quadraticCurveTo(0, -s * 0.65, s * 0.48, s * 0.18);
      ctx.quadraticCurveTo(0, -s * 0.08, -s * 0.48, s * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cabinhas da banana
      ctx.fillStyle = '#713f12';
      ctx.fillRect(-s * 0.06, -s * 0.48, s * 0.12, s * 0.18);
      ctx.restore();
    } else if (type === 'kart') {
      drawKartSprite(screenX, screenY, size * 0.52, extra.racer);
    }
  }

  function drawKartSprite(cx, bottomY, s, racer) {
    if (s < 4) return;
    const c = racer.char;
    const spinOffset = racer.spinTimer > 0 ? Math.sin(racer.spinTimer * 24) * s * 0.25 : 0;
    const lean = racer.steer * s * 0.12;

    ctx.save();
    ctx.translate(cx + spinOffset, bottomY);

    // Sombra
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.05, s * 0.68, s * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rodas traseiras
    ctx.fillStyle = '#111827';
    ctx.fillRect(-s * 0.65, -s * 0.36, s * 0.22, s * 0.32);
    ctx.fillRect(s * 0.43, -s * 0.36, s * 0.22, s * 0.32);

    // Chassi traseiro
    ctx.fillStyle = c.kartColor;
    ctx.beginPath();
    ctx.roundRect(-s * 0.5, -s * 0.48, s, s * 0.38, s * 0.1);
    ctx.fill();

    // Faixa / Aerofólio
    ctx.fillStyle = c.trimColor;
    ctx.fillRect(-s * 0.42, -s * 0.56, s * 0.84, s * 0.12);

    // Escapamentos + fogo de turbo
    ctx.fillStyle = '#475569';
    ctx.fillRect(-s * 0.26, -s * 0.26, s * 0.12, s * 0.14);
    ctx.fillRect(s * 0.14, -s * 0.26, s * 0.12, s * 0.14);

    if (racer.boostTimer > 0) {
      ctx.fillStyle = Math.random() > 0.5 ? '#fb923c' : '#fde047';
      ctx.beginPath();
      ctx.arc(-s * 0.2, -s * 0.16, s * 0.16, 0, Math.PI * 2);
      ctx.arc(s * 0.2, -s * 0.16, s * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }

    // Faíscas de Drift
    if (racer.driftDir !== 0 && racer.driftCharge > 0.15) {
      ctx.fillStyle = racer.driftCharge > 0.55 ? '#f43f5e' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(-s * 0.55, -s * 0.08, s * 0.14, 0, Math.PI * 2);
      ctx.arc(s * 0.55, -s * 0.08, s * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }

    // Piloto (cabeça + capacete)
    ctx.fillStyle = c.skinColor;
    ctx.beginPath();
    ctx.arc(lean, -s * 0.72, s * 0.26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = c.helmetColor;
    ctx.beginPath();
    ctx.arc(lean, -s * 0.76, s * 0.27, Math.PI * 0.85, Math.PI * 0.15);
    ctx.fill();

    // Nome pequeno acima dos rivais
    if (s > 12 && (!racer.isPlayer || gameMode === 'together')) {
      ctx.fillStyle = 'rgba(0,0,0,0.68)';
      ctx.fillRect(-s * 0.55, -s * 1.25, s * 1.1, s * 0.24);
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${Math.max(9, Math.round(s * 0.18))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(c.name, 0, -s * 1.07);
    }

    ctx.restore();
  }

  function renderViewport(viewRacer, vx, vy, vw, vh, showMiniHud) {
    const baseSegment = findSegment(viewRacer.z);
    const basePercent = (viewRacer.z % SEGMENT_LENGTH) / SEGMENT_LENGTH;
    const racerY = baseSegment.p1.world.y + (baseSegment.p2.world.y - baseSegment.p1.world.y) * basePercent;
    const viewRatio = vw / W;

    ctx.save();
    ctx.beginPath();
    ctx.rect(vx, vy, vw, vh);
    ctx.clip();
    ctx.translate(vx, vy);

    // Céu + Sol
    const skyGrad = ctx.createLinearGradient(0, 0, 0, vh * 0.55);
    skyGrad.addColorStop(0, '#0284c7');
    skyGrad.addColorStop(1, '#bae6fd');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, vw, vh);

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(vw * 0.82, vh * 0.18, 38 * viewRatio, 0, Math.PI * 2);
    ctx.fill();

    // Grama base
    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, vh / 2, vw, vh / 2);

    let maxY = vh;
    let x = 0;
    let dx = -(baseSegment.curve * basePercent);

    const visibleSprites = [];

    for (let n = 0; n < DRAW_DISTANCE; n++) {
      const segIndex = (baseSegment.index + n) % segments.length;
      const seg = segments[segIndex];
      const looped = segIndex < baseSegment.index;
      const camZ = viewRacer.z - (looped ? trackLength : 0);

      project(seg.p1, viewRacer.x * ROAD_WIDTH - x, racerY + CAMERA_HEIGHT, camZ, vw, vh);
      project(seg.p2, viewRacer.x * ROAD_WIDTH - x - dx, racerY + CAMERA_HEIGHT, camZ, vw, vh);

      x += dx;
      dx += seg.curve;

      if (seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= maxY || seg.p2.screen.y >= seg.p1.screen.y) {
        continue;
      }

      const p1 = seg.p1.screen;
      const p2 = seg.p2.screen;

      // Grama
      ctx.fillStyle = seg.color.grass;
      ctx.fillRect(0, p2.y, vw, p1.y - p2.y);

      // Zebra / Rumble
      const r1 = p1.w * 1.18, r2 = p2.w * 1.18;
      drawPoly(p1.x - r1, p1.y, p1.x + r1, p1.y, p2.x + r2, p2.y, p2.x - r2, p2.y, seg.color.rumble);

      // Asfalto (ou linha de chegada quadriculada nos primeiros 3 segmentos)
      const isFinish = segIndex < 3;
      const roadColor = isFinish ? (segIndex % 2 === 0 ? '#f8fafc' : '#111827') : seg.color.road;
      drawPoly(p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, roadColor);

      // Faixa central
      if (!isFinish && seg.color.lane !== seg.color.road) {
        const l1 = p1.w * 0.04, l2 = p2.w * 0.04;
        drawPoly(p1.x - l1, p1.y, p1.x + l1, p1.y, p2.x + l2, p2.y, p2.x - l2, p2.y, seg.color.lane);
      }

      // Boost pad na pista
      if (seg.boostPad) {
        const bx1 = p1.x + seg.boostOffset * p1.w;
        const bx2 = p2.x + seg.boostOffset * p2.w;
        const bw1 = p1.w * 0.22, bw2 = p2.w * 0.22;
        drawPoly(bx1 - bw1, p1.y, bx1 + bw1, p1.y, bx2 + bw2, p2.y, bx2 - bw2, p2.y, '#06d6a0');
      }

      // Coletar sprites deste segmento para desenhar de trás para frente
      for (const sp of seg.sprites) {
        visibleSprites.push({
          type: sp.type,
          x: p1.x + sp.offset * p1.w,
          y: p1.y,
          scale: p1.scale
        });
      }
      for (const box of seg.itemBoxes) {
        if (box.respawnTimer <= 0) {
          visibleSprites.push({
            type: 'itemBox',
            x: p1.x + box.offset * p1.w,
            y: p1.y,
            scale: p1.scale
          });
        }
      }

      // Outros corredores neste segmento
      for (const r of racers) {
        if (r.id !== viewRacer.id && Math.floor(r.z / SEGMENT_LENGTH) === segIndex) {
          visibleSprites.push({
            type: 'kart',
            x: p1.x + r.x * p1.w,
            y: p1.y,
            scale: p1.scale,
            extra: { racer: r }
          });
        }
      }

      // Cascos e Bananas
      for (const pr of projectiles) {
        if (Math.floor(pr.z / SEGMENT_LENGTH) === segIndex) {
          visibleSprites.push({ type: 'casco', x: p1.x + pr.x * p1.w, y: p1.y, scale: p1.scale });
        }
      }
      for (const hz of hazards) {
        if (Math.floor(hz.z / SEGMENT_LENGTH) === segIndex) {
          visibleSprites.push({ type: 'banana', x: p1.x + hz.x * p1.w, y: p1.y, scale: p1.scale });
        }
      }

      maxY = p2.y;
    }

    // Desenhar sprites do mais distante para o mais próximo
    for (let i = visibleSprites.length - 1; i >= 0; i--) {
      const sp = visibleSprites[i];
      drawSprite(sp.type, sp.x, sp.y, sp.scale, sp.extra, viewRatio);
    }

    // Desenhar o kart do piloto desta câmera em primeiro plano
    const bounce = (viewRacer.speed > 100 && Math.abs(viewRacer.x) > 1.0) ? (Math.random() - 0.5) * 6 * viewRatio : 0;
    drawKartSprite(vw / 2, vh - 16 * viewRatio + bounce, 145 * viewRatio, viewRacer);

    // Mini-HUD do quadrante no modo Todos Juntos
    if (showMiniHud) {
      const ctrl = PLAYER_CONTROLS[viewRacer.inputSlot];
      const roleTag = viewRacer.isPlayer ? (ctrl ? ctrl.badge : 'J') : 'IA';

      // Tarja superior esquerda: Posição + Nome + Badge
      ctx.fillStyle = 'rgba(10, 16, 34, 0.78)';
      ctx.beginPath();
      ctx.roundRect(8, 8, 198, 28, 8);
      ctx.fill();
      ctx.strokeStyle = viewRacer.char.kartColor;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${viewRacer.rank}º`, 16, 27);

      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(viewRacer.char.name, 42, 27);

      ctx.fillStyle = viewRacer.isPlayer ? '#06d6a0' : '#94a3b8';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(roleTag, 198, 26);

      // Tarja superior direita: Volta + Item
      ctx.fillStyle = 'rgba(10, 16, 34, 0.78)';
      ctx.beginPath();
      ctx.roundRect(vw - 116, 8, 108, 28, 8);
      ctx.fill();

      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'left';
      const curLap = continuousMode ? Math.max(1, viewRacer.lap) : Math.max(1, Math.min(TOTAL_LAPS, viewRacer.lap));
      ctx.fillText(continuousMode ? `V ${curLap}` : `V ${curLap}/${TOTAL_LAPS}`, vw - 108, 26);

      ctx.font = '15px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(viewRacer.item ? viewRacer.item.icon : '—', vw - 16, 27);

      // Velocímetro + Barra de Drift no canto inferior direito
      const kmh = Math.round((Math.abs(viewRacer.speed) / 12600) * 185);
      ctx.fillStyle = 'rgba(10, 16, 34, 0.78)';
      ctx.beginPath();
      ctx.roundRect(vw - 92, vh - 38, 84, 30, 8);
      ctx.fill();

      ctx.fillStyle = '#06d6a0';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${kmh} km/h`, vw - 14, vh - 19);

      if (viewRacer.driftCharge > 0.05) {
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(vw - 92, vh - 44, 84, 4);
        ctx.fillStyle = viewRacer.driftCharge >= 0.55 ? '#ff006e' : '#4cc9f0';
        ctx.fillRect(vw - 92, vh - 44, 84 * viewRacer.driftCharge, 4);
      }

      if (viewRacer.finished) {
        ctx.fillStyle = 'rgba(10, 16, 34, 0.65)';
        ctx.fillRect(0, vh / 2 - 22, vw, 44);
        ctx.fillStyle = '#ffd166';
        ctx.font = 'bold 20px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`🏁 CHEGOU EM ${viewRacer.rank}º!`, vw / 2, vh / 2 + 7);
      }

      // Borda da câmera
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, vw - 2, vh - 2);
    }

    ctx.restore();
  }

  function renderTogetherDashboard(vx, vy, vw, vh) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(vx, vy, vw, vh);
    ctx.clip();
    ctx.translate(vx, vy);

    const bgGrad = ctx.createLinearGradient(0, 0, vw, vh);
    bgGrad.addColorStop(0, '#0f172a');
    bgGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, vw, vh);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, vw - 2, vh - 2);

    // Cabeçalho
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('🏆 COPA THERMAS — AO VIVO', 16, 28);

    ctx.fillStyle = '#90e0ef';
    ctx.font = 'bold 14px Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(formatTime(raceTime), vw - 16, 28);

    // Ranking ao vivo à esquerda
    const sorted = [...racers].sort((a, b) => a.rank - b.rank);
    sorted.forEach((r, idx) => {
      const ry = 48 + idx * 54;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.beginPath();
      ctx.roundRect(16, ry, 252, 44, 10);
      ctx.fill();
      ctx.strokeStyle = r.char.kartColor;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = idx === 0 ? '#ffd166' : '#cbd5e1';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${r.rank}º`, 26, ry + 28);

      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(r.char.name, 58, ry + 21);

      const ctrl = PLAYER_CONTROLS[r.inputSlot];
      const tag = r.isPlayer ? (ctrl ? ctrl.badge : 'J') : 'IA';
      ctx.fillStyle = r.isPlayer ? '#06d6a0' : '#94a3b8';
      ctx.font = 'bold 11px sans-serif';
      const curLap = continuousMode ? Math.max(1, r.lap) : Math.max(1, Math.min(TOTAL_LAPS, r.lap));
      ctx.fillText(continuousMode ? `${tag} • Volta ${curLap}` : `${tag} • Volta ${curLap}/${TOTAL_LAPS}`, 58, ry + 36);

      if (r.item) {
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(r.item.icon, 256, ry + 29);
      }
    });

    // Dica de controles no rodapé esquerdo
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('J1: WASD+Espaço+E | J2: Setas+Shift+Enter | J3: IJKL+O+U', 16, vh - 16);

    // Minimapa grande à direita
    const mapSize = 180;
    const mapX = vw - mapSize - 16;
    const mapY = 46;
    ctx.fillStyle = 'rgba(10, 16, 34, 0.72)';
    ctx.beginPath();
    ctx.roundRect(mapX, mapY, mapSize, mapSize, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const scaleMap = mapSize / 140;
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    minimapPoints.forEach((p, idx) => {
      const px = mapX + p.x * scaleMap;
      const py = mapY + p.y * scaleMap;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();

    racers.forEach((r) => {
      const idx = Math.floor((r.z / trackLength) * minimapPoints.length) % minimapPoints.length;
      const pt = minimapPoints[idx];
      if (!pt) return;
      const px = mapX + pt.x * scaleMap;
      const py = mapY + pt.y * scaleMap;
      ctx.fillStyle = r.char.kartColor;
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#fff';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(r.char.name[0], px, py + 3);
    });

    ctx.restore();
  }

  function renderScene() {
    if (viewAllInRace) {
      const hw = W / 2;
      const hh = H / 2;
      if (racers[0]) renderViewport(racers[0], 0, 0, hw, hh, true);
      if (racers[1]) renderViewport(racers[1], hw, 0, hw, hh, true);
      if (racers[2]) renderViewport(racers[2], 0, hh, hw, hh, true);
      renderTogetherDashboard(hw, hh, hw, hh);
    } else {
      const focusRacer = racers.find((r) => r.isPlayer) || racers[0];
      if (focusRacer) renderViewport(focusRacer, 0, 0, W, H, false);
    }
  }

  function renderMinimap() {
    mCtx.clearRect(0, 0, 140, 140);
    mCtx.strokeStyle = 'rgba(255,255,255,0.45)';
    mCtx.lineWidth = 6;
    mCtx.beginPath();
    minimapPoints.forEach((p, idx) => {
      if (idx === 0) mCtx.moveTo(p.x, p.y);
      else mCtx.lineTo(p.x, p.y);
    });
    mCtx.closePath();
    mCtx.stroke();

    racers.forEach((r) => {
      const idx = Math.floor((r.z / trackLength) * minimapPoints.length) % minimapPoints.length;
      const pt = minimapPoints[idx];
      if (!pt) return;
      mCtx.fillStyle = r.char.kartColor;
      mCtx.beginPath();
      mCtx.arc(pt.x, pt.y, r.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
      mCtx.fill();
      mCtx.strokeStyle = '#fff';
      mCtx.lineWidth = r.isPlayer ? 2 : 1;
      mCtx.stroke();
    });
  }

  function formatTime(sec) {
    const mins = Math.floor(sec / 60);
    const secs = Math.floor(sec % 60);
    const ms = Math.floor((sec % 1) * 100);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
  }

  function updateHUD() {
    const player = racers.find((r) => r.isPlayer) || racers[0];
    if (!player) return;
    hudPos.textContent = `${player.rank}º`;
    const curLap = continuousMode ? Math.max(1, player.lap) : Math.max(1, Math.min(TOTAL_LAPS, player.lap));
    hudLap.textContent = continuousMode ? `${curLap} ♾️` : `${curLap}/${TOTAL_LAPS}`;
    hudTime.textContent = formatTime(raceTime);
    const kmh = Math.round((Math.abs(player.speed) / 12600) * 185);
    hudSpeed.textContent = kmh;
  }

  // =========================================================
  // LOOP PRINCIPAL
  // =========================================================
  function gameLoop(timestamp) {
    const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
    lastTimestamp = timestamp;

    if (gameState === 'countdown') {
      countdownTimer -= dt;
      const num = Math.ceil(countdownTimer - 0.5);
      if (num > 0 && num !== lastCountdownNum) {
        lastCountdownNum = num;
        countdownEl.textContent = num;
        window.kartAudio.playCountdown(false);
      } else if (countdownTimer <= 0.5 && lastCountdownNum !== 0) {
        lastCountdownNum = 0;
        countdownEl.textContent = 'VAI!';
        window.kartAudio.playCountdown(true);
        window.kartAudio.startEngine();
      }
      if (countdownTimer <= 0) {
        countdownEl.classList.add('hidden');
        gameState = 'racing';
      }
      renderScene();
      if (!viewAllInRace) {
        renderMinimap();
        updateHUD();
      }
    } else if (gameState === 'racing') {
      raceTime += dt;
      racers.forEach((r) => updateRacer(r, dt));
      updateWorldObjects(dt);

      const audioRef = racers.find((r) => r.isPlayer && !r.finished) || racers[0];
      if (audioRef) {
        window.kartAudio.updateEngine(Math.abs(audioRef.speed) / audioRef.char.maxSpeed, audioRef.boostTimer > 0);
      }

      renderScene();
      if (!viewAllInRace) {
        renderMinimap();
        updateHUD();
      }
    }

    if (gameState !== 'select' && gameState !== 'finished') {
      animFrameId = requestAnimationFrame(gameLoop);
    }
  }

  function finishRace() {
    gameState = 'finished';
    window.kartAudio.stopEngine();
    window.kartAudio.playVictory();

    const sorted = [...racers].sort((a, b) => a.rank - b.rank);
    const winner = sorted[0];

    if (gameMode === 'together') {
      document.getElementById('result-trophy').textContent = '🏆';
      document.getElementById('result-title').textContent = `${winner.char.name.toUpperCase()} VENCEU!`;
      document.getElementById('result-subtitle').textContent = `Copa Thermas (Todos Juntos) • Tempo: ${formatTime(raceTime)}`;

      const podiumList = document.getElementById('podium-list');
      podiumList.innerHTML = sorted.map((r, i) => {
        const ctrl = PLAYER_CONTROLS[r.inputSlot];
        const tag = r.isPlayer ? `(${ctrl ? ctrl.badge : 'Jogador'})` : '(Robô)';
        return `
          <div class="podium-row ${r.isPlayer ? 'player-row' : ''}">
            <span>${i + 1}º Lugar — ${r.char.name} ${tag}</span>
            <span>${r.finished ? formatTime(r.finishTime) : 'Na pista'}</span>
          </div>
        `;
      }).join('');
    } else {
      const player = racers.find((r) => r.isPlayer);
      document.getElementById('result-trophy').textContent =
        player.rank === 1 ? '🏆' : player.rank === 2 ? '🥈' : '🥉';
      document.getElementById('result-title').textContent =
        player.rank === 1 ? 'CAMPEÃO DA COPA THERMAS!' : `${player.rank}º LUGAR!`;
      document.getElementById('result-subtitle').textContent =
        `Piloto: ${player.char.name} • Tempo: ${formatTime(raceTime)}`;

      const podiumList = document.getElementById('podium-list');
      podiumList.innerHTML = sorted.map((r, i) => `
        <div class="podium-row ${r.isPlayer ? 'player-row' : ''}">
          <span>${i + 1}º Lugar — ${r.char.name} ${r.isPlayer ? '(Você)' : ''}</span>
          <span>${r.finished ? formatTime(r.finishTime) : 'Na pista'}</span>
        </div>
      `).join('');
    }

    resultScreen.classList.remove('hidden');
  }

  // =========================================================
  // EVENTOS E CONTROLES
  // =========================================================
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (gameState === 'racing') {
      if (gameMode === 'single') {
        if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'ControlLeft' || e.code === 'ControlRight') {
          const player = racers.find((r) => r.isPlayer);
          if (player) useItem(player);
        }
      } else {
        racers.forEach((r) => {
          if (r.isPlayer && !r.finished) {
            const ctrl = PLAYER_CONTROLS[r.inputSlot];
            if (ctrl && ctrl.item.includes(e.code)) {
              useItem(r);
            }
          }
        });
      }
      if (e.code === 'KeyP' || e.code === 'Escape') {
        togglePause();
      }
    } else if (gameState === 'paused' && (e.code === 'KeyP' || e.code === 'Escape')) {
      togglePause();
    }
    if (e.code === 'KeyV' && (gameState === 'racing' || gameState === 'countdown')) {
      viewAllInRace = !viewAllInRace;
      syncViewModeUI();
    }
    if (e.code === 'KeyM') {
      const m = window.kartAudio.toggleMute();
      document.getElementById('btn-mute').textContent = m ? '🔇' : '🔊';
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  // Touch / Pointer buttons (multi-touch seguro, sem travar tecla)
  document.querySelectorAll('.t-btn').forEach((btn) => {
    const code = btn.dataset.key;
    const press = (e) => {
      e.preventDefault();
      if (btn.setPointerCapture && e.pointerId !== undefined) {
        try { btn.setPointerCapture(e.pointerId); } catch (_) {}
      }
      touchKeys[code] = true;
      btn.classList.add('pressed');
      if (code === 'KeyE' && gameState === 'racing') {
        const player = racers.find((r) => r.isPlayer);
        if (player) useItem(player);
      }
    };
    const release = (e) => {
      if (e) e.preventDefault();
      touchKeys[code] = false;
      btn.classList.remove('pressed');
    };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  // Tela Cheia (ideal para celular)
  const gameWrapper = document.getElementById('game-wrapper');
  document.getElementById('btn-fullscreen').onclick = async () => {
    try {
      if (!document.fullscreenElement) {
        await (gameWrapper.requestFullscreen ? gameWrapper.requestFullscreen() : document.documentElement.requestFullscreen());
        if (screen.orientation && screen.orientation.lock) {
          screen.orientation.lock('landscape').catch(() => {});
        }
      } else {
        await document.exitFullscreen();
      }
    } catch (_) {}
  };

  function togglePause() {
    if (gameState === 'racing') {
      gameState = 'paused';
      window.kartAudio.stopEngine();
      pauseScreen.classList.remove('hidden');
    } else if (gameState === 'paused') {
      pauseScreen.classList.add('hidden');
      window.kartAudio.startEngine();
      lastTimestamp = performance.now();
      gameState = 'racing';
    }
  }

  btnViewMode.onclick = () => {
    viewAllInRace = !viewAllInRace;
    syncViewModeUI();
  };

  document.getElementById('btn-start-race').onclick = startRace;
  document.getElementById('btn-pause').onclick = togglePause;
  document.getElementById('btn-resume').onclick = togglePause;
  document.getElementById('btn-restart').onclick = startRace;
  document.getElementById('btn-play-again').onclick = startRace;

  const backToSelect = () => {
    gameState = 'select';
    window.kartAudio.stopEngine();
    hud.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    resultScreen.classList.add('hidden');
    selectScreen.classList.remove('hidden');
  };

  document.getElementById('btn-change-char').onclick = backToSelect;
  document.getElementById('btn-back-select').onclick = backToSelect;
  document.getElementById('btn-mute').onclick = () => {
    const m = window.kartAudio.toggleMute();
    document.getElementById('btn-mute').textContent = m ? '🔇' : '🔊';
  };

  // Inicializar tela de seleção
  renderCharacterSelect();
})();
