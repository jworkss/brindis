/* ==========================================================================
   Brindis — Fernet, Shot de Tequila & Leo Mattioli (Rama tragos-y-mejoras)
   - Menú desplegable escalable de bebidas + alerta al mezclar bebidas
   - Vasito caballito de Tequila mucho más chico que el vaso de Fernet
   - Encendedor del viajero ubicado en la punta izquierda de la mesa
   - Hielos: nunca bajan de 2 por derretimiento pasivo; al tomar 2 veces sin
     agregar hielo nuevo se derrite todo y es obligatorio reponer hielo
   - Música en tiempo real para toda la sala al 10% de volumen base + mute individual
   ========================================================================== */

(() => {
  'use strict';

  // ---------- Catálogo Escalable de Bebidas (agregá futuros tragos acá) ----------
  const DRINKS_CATALOG = [
    {
      id: 'fernet',
      label: '🥃 Fernet con Coca',
      desc: 'Vaso trago largo o viajero · Hielo, Branca y Coca',
      metrics: { topW: 92, bottomW: 68, height: 148 }
    },
    {
      id: 'tequila',
      label: '🍋‍🟩 Shot de Tequila',
      desc: 'Vasito caballito chico · Sal, Tequila y Limón',
      metrics: { topW: 36, bottomW: 25, height: 56 }
    }
  ];

  // ---------- Referencias DOM ----------
  const ambientCanvas = document.getElementById('ambientCanvas');
  const ambientCtx = ambientCanvas.getContext('2d');
  const canvas = document.getElementById('fernetCanvas');
  const ctx = canvas.getContext('2d');

  const roomPill = document.getElementById('roomPill');
  const btnCopyRoom = document.getElementById('btnCopyRoom');
  const btnOpenRoomModal = document.getElementById('btnOpenRoomModal');
  const btnSoundToggle = document.getElementById('btnSoundToggle');

  const drinkDropdown = document.getElementById('drinkDropdown');
  const drinkDropdownBtn = document.getElementById('drinkDropdownBtn');
  const currentDrinkLabel = document.getElementById('currentDrinkLabel');
  const drinkDropdownMenu = document.getElementById('drinkDropdownMenu');
  const mixWarningBanner = document.getElementById('mixWarningBanner');

  const btnDrink = document.getElementById('btnDrink');
  const btnToast = document.getElementById('btnToast');
  const btnTiltGlass = document.getElementById('btnTiltGlass');
  const btnVesselMode = document.getElementById('btnVesselMode');
  const btnQuickSalt = document.getElementById('btnQuickSalt');
  const btnQuickLime = document.getElementById('btnQuickLime');
  const btnReset = document.getElementById('btnReset');

  const roomModal = document.getElementById('roomModal');
  const btnCloseModal = document.getElementById('btnCloseModal');
  const nameForm = document.getElementById('nameForm');
  const inputGlassName = document.getElementById('inputGlassName');
  const inputCustomRoom = document.getElementById('inputCustomRoom');
  const btnJoinKnownRoom = document.getElementById('btnJoinKnownRoom');
  const btnCreateNewRoom = document.getElementById('btnCreateNewRoom');
  const btnGoCommunity = document.getElementById('btnGoCommunity');
  const modalError = document.getElementById('modalError');

  const greetingTitle = document.getElementById('greetingTitle');
  const statusSubtitle = document.getElementById('statusSubtitle');
  const ratioNumbers = document.getElementById('ratioNumbers');
  const verdictText = document.getElementById('verdictText');
  const floatingQuote = document.getElementById('floatingQuote');

  const ytSourceBadge = document.getElementById('ytSourceBadge');
  const ytSearchForm = document.getElementById('ytSearchForm');
  const ytSearchInput = document.getElementById('ytSearchInput');
  const trackListEl = document.getElementById('trackList');
  const playerOverlayHint = document.getElementById('playerOverlayHint');
  const eqBars = document.getElementById('eqBars');
  const nowPlayingLabel = document.getElementById('nowPlayingLabel');
  const nowPlayingTitle = document.getElementById('nowPlayingTitle');
  const nowPlayingChannel = document.getElementById('nowPlayingChannel');
  const btnPrevTrack = document.getElementById('btnPrevTrack');
  const btnPlayPause = document.getElementById('btnPlayPause');
  const btnNextTrack = document.getElementById('btnNextTrack');
  const btnShuffle = document.getElementById('btnShuffle');
  const btnOpenYoutube = document.getElementById('btnOpenYoutube');
  const btnMuteToggle = document.getElementById('btnMuteToggle');
  const volumeSlider = document.getElementById('volumeSlider');
  const volumeLabel = document.getElementById('volumeLabel');

  // ---------- Constantes del escenario ----------
  const W = 840;
  const H = 340;
  const LEDGE_Y = 292;
  const MIN_PROTECTED_ICE_SIZE = 17;

  // Encendedor ubicado bien en la punta izquierda de la mesa (x = 40)
  const TOOL_HOMES = {
    lighter: { x: 40, y: LEDGE_Y, w: 22, h: 56 },
    salt: { x: 106, y: LEDGE_Y, w: 36, h: 66 },
    fernet: { x: 632, y: LEDGE_Y, w: 50, h: 158 },
    tequila: { x: 688, y: LEDGE_Y, w: 52, h: 154 },
    coca: { x: 742, y: LEDGE_Y, w: 54, h: 164 }
  };

  // ---------- Sintetizador Web Audio ----------
  class BarSoundFX {
    constructor() {
      this.enabled = true;
      this.ctx = null;
      this.pourNode = null;
      this.pourGain = null;
      this.pourFilter = null;
      this.lastClink = 0;
    }

    ensure() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    playClink(intensity = 0.6) {
      const nowMs = performance.now();
      if (nowMs - this.lastClink < 75) return;
      this.lastClink = nowMs;

      const ac = this.ensure();
      if (!ac) return;
      const t = ac.currentTime;
      const freqs = [1720 + Math.random() * 260, 2680 + Math.random() * 340];
      freqs.forEach((f, idx) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.96, t + 0.11);
        gain.gain.setValueAtTime(Math.min(0.17, 0.075 * intensity), t);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + (idx === 0 ? 0.12 : 0.07));
        osc.connect(gain).connect(ac.destination);
        osc.start(t);
        osc.stop(t + 0.13);
      });
    }

    playToastCheer() {
      this.playClink(0.95);
      setTimeout(() => this.playClink(0.8), 95);
    }

    playPop() {
      const ac = this.ensure();
      if (!ac) return;
      const t = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(280, t);
      osc.frequency.exponentialRampToValueAtTime(620, t + 0.055);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(gain).connect(ac.destination);
      osc.start(t);
      osc.stop(t + 0.075);
    }

    playSaltShake() {
      const ac = this.ensure();
      if (!ac) return;
      const t = ac.currentTime;
      const bufSize = Math.floor(ac.sampleRate * 0.07);
      const buf = ac.createBuffer(1, bufSize, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.4));
      }
      const src = ac.createBufferSource();
      src.buffer = buf;
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 3400;
      const gain = ac.createGain();
      gain.gain.value = 0.12;
      src.connect(filter).connect(gain).connect(ac.destination);
      src.start(t);
    }

    playLighter() {
      const ac = this.ensure();
      if (!ac) return;
      const t = ac.currentTime;
      const bufSize = Math.floor(ac.sampleRate * 0.09);
      const buf = ac.createBuffer(1, bufSize, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.35));
      }
      const src = ac.createBufferSource();
      src.buffer = buf;
      const filter = ac.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 1800;
      const gain = ac.createGain();
      gain.gain.value = 0.15;
      src.connect(filter).connect(gain).connect(ac.destination);
      src.start(t);
    }

    playDrink() {
      const ac = this.ensure();
      if (!ac) return;
      const t = ac.currentTime;
      [0, 0.18].forEach((offset) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(210, t + offset);
        osc.frequency.exponentialRampToValueAtTime(115, t + offset + 0.13);
        gain.gain.setValueAtTime(0.13, t + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.15);
        osc.connect(gain).connect(ac.destination);
        osc.start(t + offset);
        osc.stop(t + offset + 0.16);
      });
    }

    setPouring(type) {
      if (!this.enabled || !type) {
        if (this.pourGain && this.ctx) {
          this.pourGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.04);
        }
        return;
      }
      const ac = this.ensure();
      if (!ac) return;

      if (!this.pourNode) {
        const len = ac.sampleRate * 2;
        const buf = ac.createBuffer(1, len, ac.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;

        const src = ac.createBufferSource();
        src.buffer = buf;
        src.loop = true;

        const filter = ac.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.value = 1.8;

        const gain = ac.createGain();
        gain.gain.value = 0.0001;

        src.connect(filter).connect(gain).connect(ac.destination);
        src.start();
        this.pourNode = src;
        this.pourFilter = filter;
        this.pourGain = gain;
      }

      const now = ac.currentTime;
      if (type === 'fernet' || type === 'tequila') {
        this.pourFilter.frequency.setTargetAtTime(560 + Math.sin(now * 16) * 85, now, 0.05);
        this.pourGain.gain.setTargetAtTime(0.052, now, 0.05);
      } else if (type === 'coca') {
        this.pourFilter.frequency.setTargetAtTime(1450, now, 0.05);
        this.pourGain.gain.setTargetAtTime(0.064, now, 0.05);
      }
    }
  }

  const sfx = new BarSoundFX();

  // ---------- Configuración DPI del Canvas ----------
  function setupHiDPICanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPICanvas();
  window.addEventListener('resize', setupHiDPICanvas);

  // ---------- Estado Principal ----------
  const state = {
    myId: null,
    myName: 'Tu vaso',
    roomId: 'comunitaria-1',
    isCommunity: true,
    roomMax: 10,

    drinkType: 'fernet', // 'fernet' | 'tequila'
    vesselMode: 'glass', // 'glass' | 'viajero'
    rimBurned: false,
    manualTilt: false,
    autoTilt: false,
    musicPlaying: false,
    toastingUntil: 0,

    // Regla de hielos: mínimo 2 hielos en derretimiento pasivo; a los 2 tragos sin agregar hielo nuevo se derrite todo y exige hielo
    drinksSinceNewIce: 0,
    needsMoreIce: false,
    meltingAllIce: false,

    glass: {
      x: 385,
      y: LEDGE_Y,
      vx: 0,
      vy: 0,
      bottomW: 68,
      topW: 92,
      height: 148,
      angle: 0,
      targetAngle: 0,
      // Fernet
      fernet: 0,
      coca: 0,
      foam: 0,
      mix: 0.25,
      foamRings: [],
      // Tequila (vasito caballito chico)
      tequila: 0,
      hasSalt: false,
      hasLime: false,
      limeBiteAnim: 0,
      tippingAnim: 0,
      drinkingAnim: 0
    },

    iceBucket: {
      x: 134,
      y: LEDGE_Y,
      grabbedOnce: false
    },

    limePlate: {
      x: 206,
      y: LEDGE_Y
    },

    saltShaker: {
      id: 'salt',
      x: TOOL_HOMES.salt.x,
      y: TOOL_HOMES.salt.y,
      homeX: TOOL_HOMES.salt.x,
      homeY: TOOL_HOMES.salt.y,
      w: TOOL_HOMES.salt.w,
      h: TOOL_HOMES.salt.h,
      angle: 0,
      shaking: false
    },

    lighter: {
      id: 'lighter',
      x: TOOL_HOMES.lighter.x,
      y: TOOL_HOMES.lighter.y,
      homeX: TOOL_HOMES.lighter.x,
      homeY: TOOL_HOMES.lighter.y,
      lit: false,
      burnProgress: 0
    },

    bottles: {
      fernet: {
        id: 'fernet',
        x: TOOL_HOMES.fernet.x,
        y: TOOL_HOMES.fernet.y,
        homeX: TOOL_HOMES.fernet.x,
        homeY: TOOL_HOMES.fernet.y,
        w: TOOL_HOMES.fernet.w,
        h: TOOL_HOMES.fernet.h,
        angle: 0,
        targetAngle: 0,
        pouring: false
      },
      coca: {
        id: 'coca',
        x: TOOL_HOMES.coca.x,
        y: TOOL_HOMES.coca.y,
        homeX: TOOL_HOMES.coca.x,
        homeY: TOOL_HOMES.coca.y,
        w: TOOL_HOMES.coca.w,
        h: TOOL_HOMES.coca.h,
        angle: 0,
        targetAngle: 0,
        pouring: false
      },
      tequila: {
        id: 'tequila',
        x: TOOL_HOMES.tequila.x,
        y: TOOL_HOMES.tequila.y,
        homeX: TOOL_HOMES.tequila.x,
        homeY: TOOL_HOMES.tequila.y,
        w: TOOL_HOMES.tequila.w,
        h: TOOL_HOMES.tequila.h,
        angle: 0,
        targetAngle: 0,
        pouring: false
      }
    },

    iceCubes: [],
    looseLimes: [],
    saltGrains: [],
    streamDrops: [],
    foamBubbles: [],
    ledgeDrips: [],
    sparkles: [],
    waveCols: new Array(19).fill(0),
    waveVels: new Array(19).fill(0),

    peers: new Map(),
    remoteBottles: new Map(),

    syncDirty: false,
    lastSyncEmit: 0,
    lastMoveEmit: 0,
    lastBottleEmit: 0,
    lastBumpClink: 0,

    pointer: {
      x: 0,
      y: 0,
      prevX: 0,
      prevY: 0,
      down: false,
      rightDown: false,
      inStirPosition: false,
      dragging: null,
      stirToastCooldown: 0
    }
  };

  const bucketDisplayCubes = [
    { dx: -26, dy: -26, r: -0.18, s: 21 },
    { dx: -5, dy: -31, r: 0.14, s: 22 },
    { dx: 18, dy: -25, r: -0.09, s: 21 },
    { dx: -15, dy: -45, r: 0.24, s: 20 },
    { dx: 9, dy: -46, r: -0.22, s: 20 },
    { dx: -2, dy: -59, r: 0.05, s: 19 }
  ];

  // ---------- Menú Desplegable de Bebidas ----------
  function getActiveVesselMetrics(drinkType = state.drinkType) {
    const found = DRINKS_CATALOG.find((d) => d.id === drinkType);
    return found ? found.metrics : DRINKS_CATALOG[0].metrics;
  }

  function syncMyVesselDimensions() {
    const m = getActiveVesselMetrics(state.drinkType);
    state.glass.topW = m.topW;
    state.glass.bottomW = m.bottomW;
    state.glass.height = m.height;
  }

  function renderDrinkDropdownOptions() {
    drinkDropdownMenu.innerHTML = '';
    DRINKS_CATALOG.forEach((drink) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.role = 'option';
      btn.className = `drink-option-btn${drink.id === state.drinkType ? ' selected' : ''}`;
      btn.setAttribute('aria-selected', String(drink.id === state.drinkType));
      btn.innerHTML = `
        <span class="drink-opt-title">${drink.label}</span>
        <span class="drink-opt-desc">${drink.desc}</span>
      `;
      btn.addEventListener('click', () => {
        closeDrinkDropdown();
        switchDrinkType(drink.id);
      });
      drinkDropdownMenu.appendChild(btn);
    });
  }

  function toggleDrinkDropdown() {
    const isOpen = !drinkDropdownMenu.classList.contains('hidden');
    if (isOpen) closeDrinkDropdown();
    else {
      renderDrinkDropdownOptions();
      drinkDropdownMenu.classList.remove('hidden');
      drinkDropdown.classList.add('open');
      drinkDropdownBtn.setAttribute('aria-expanded', 'true');
    }
  }

  function closeDrinkDropdown() {
    drinkDropdownMenu.classList.add('hidden');
    drinkDropdown.classList.remove('open');
    drinkDropdownBtn.setAttribute('aria-expanded', 'false');
  }

  drinkDropdownBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleDrinkDropdown();
  });

  window.addEventListener('click', (e) => {
    if (!drinkDropdown.contains(e.target)) {
      closeDrinkDropdown();
    }
  });

  let mixWarnTimer = null;

  function switchDrinkType(nextType) {
    if (state.drinkType === nextType) return;

    state.drinkType = nextType;
    syncMyVesselDimensions();

    const selectedMeta = DRINKS_CATALOG.find((d) => d.id === nextType) || DRINKS_CATALOG[0];
    currentDrinkLabel.textContent = selectedMeta.label;
    renderDrinkDropdownOptions();

    mixWarningBanner.textContent = '⚠️ Ten cuidado al mezclar bebidas';
    mixWarningBanner.classList.remove('hidden');
    if (mixWarnTimer) clearTimeout(mixWarnTimer);
    mixWarnTimer = setTimeout(() => {
      mixWarningBanner.classList.add('hidden');
    }, 7000);

    const isTequila = nextType === 'tequila';
    document.querySelectorAll('.fernet-only-btn').forEach((el) => el.classList.toggle('hidden', isTequila));
    document.querySelectorAll('.tequila-only-btn').forEach((el) => el.classList.toggle('hidden', !isTequila));

    if (isTequila) {
      state.manualTilt = false;
      canvas.classList.remove('stir-finger-cursor');
      btnDrink.textContent = '🥃 ¡Fondo blanco!';
      setSubtitle('Ten cuidado al mezclar bebidas · Vasito de tequila listo con sal y limón.');
    } else {
      btnDrink.textContent = '🥃 Tomar trago';
      setSubtitle('Ten cuidado al mezclar bebidas · De vuelta al clásico Fernet con Coca.');
    }

    sfx.playClink(0.7);
    state.syncDirty = true;
    updateHUD();
  }

  renderDrinkDropdownOptions();

  // ---------- Socket.IO ----------
  const socket = window.io();
  let hasJoinedOnce = false;
  const urlParams = new URLSearchParams(window.location.search);
  const initialUrlRoom = (urlParams.get('sala') || '').trim();

  function updateRoomBadgeUI() {
    const totalCount = 1 + state.peers.size;
    const prefix = state.isCommunity ? '🌐' : '🔑';
    roomPill.textContent = `${prefix} Sala: ${state.roomId} (${totalCount}/${state.roomMax})`;
  }

  function applyServerRoom(roomSnap, initialPlacement = false) {
    state.roomId = roomSnap.id;
    state.isCommunity = Boolean(roomSnap.isCommunity);
    state.roomMax = roomSnap.maxPlayers || 10;

    const activeIds = new Set();
    (roomSnap.players || []).forEach((p) => {
      if (p.id === state.myId) {
        state.myName = p.name;
        if (initialPlacement) {
          state.glass.x = p.nx * W;
          state.glass.y = p.ny * H;
        }
        return;
      }
      activeIds.add(p.id);
      const existing = state.peers.get(p.id);
      if (existing) {
        Object.assign(existing, p);
        existing.targetX = p.nx * W;
        existing.targetY = p.ny * H;
      } else {
        state.peers.set(p.id, {
          ...p,
          x: p.nx * W,
          y: p.ny * H,
          targetX: p.nx * W,
          targetY: p.ny * H
        });
      }
    });

    for (const id of state.peers.keys()) {
      if (!activeIds.has(id)) state.peers.delete(id);
    }

    if (roomSnap.jukebox) {
      syncJukeboxFromServer(roomSnap.jukebox, initialPlacement);
    }

    updateRoomBadgeUI();
  }

  function requestJoinRoom(opts = {}) {
    const savedName = (localStorage.getItem('fernet_glass_name') || '').trim();
    const desiredName = opts.playerName !== undefined ? opts.playerName : savedName;

    socket.emit(
      'room:join',
      {
        autoCommunity: Boolean(opts.autoCommunity),
        roomId: opts.roomId || '',
        createNew: Boolean(opts.createNew),
        joinExistingOnly: Boolean(opts.joinExistingOnly),
        playerName: desiredName,
        explicitName: Boolean(opts.explicitName)
      },
      (res) => {
        if (!res || !res.ok) {
          modalError.textContent = (res && res.error) || 'No se pudo ingresar a esa sala.';
          modalError.classList.remove('hidden');
          roomModal.classList.remove('hidden');
          return;
        }

        hasJoinedOnce = true;
        state.myId = res.meId;
        state.myName = res.myName;
        state.peers.clear();
        state.remoteBottles.clear();
        applyServerRoom(res.room, true);
        state.syncDirty = true;

        modalError.classList.add('hidden');
        roomModal.classList.add('hidden');

        if (res.nameFiltered) {
          localStorage.removeItem('fernet_glass_name');
          setSubtitle('⚠️ Se asignó un nombre neutro a tu vaso (filtro activo en salas comunitarias).');
        } else if (res.overflowedCommunity) {
          setSubtitle(`🍻 La sala comunitaria anterior se llenó (10/10) — pasaste a ${res.room.id}.`);
        }

        const nextUrl = res.room.isCommunity
          ? window.location.pathname
          : `${window.location.pathname}?sala=${encodeURIComponent(res.room.id)}`;
        window.history.replaceState(null, '', nextUrl);
      }
    );
  }

  socket.on('connect', () => {
    if (!hasJoinedOnce) {
      if (initialUrlRoom) requestJoinRoom({ autoCommunity: false, roomId: initialUrlRoom });
      else requestJoinRoom({ autoCommunity: true });
    } else {
      requestJoinRoom({ autoCommunity: state.isCommunity, roomId: state.roomId });
    }
  });

  socket.on('room:state', (snap) => applyServerRoom(snap, false));

  socket.on('glass:moved', ({ id, nx, ny }) => {
    const peer = state.peers.get(id);
    if (peer) {
      peer.targetX = nx * W;
      peer.targetY = ny * H;
    }
  });

  socket.on('glass:updated', (p) => {
    if (p.id === state.myId) return;
    const peer = state.peers.get(p.id);
    if (peer) {
      const wasToasting = Date.now() < (peer.toastingUntil || 0);
      const tx = peer.targetX;
      const ty = peer.targetY;
      const cx = peer.x;
      const cy = peer.y;
      Object.assign(peer, p);
      peer.x = cx;
      peer.y = cy;
      peer.targetX = tx;
      peer.targetY = ty;
      if (!wasToasting && Date.now() < (p.toastingUntil || 0)) {
        sfx.playToastCheer();
      }
    }
  });

  socket.on('bar:bottleMoved', (data) => {
    if (!data || data.actorId === state.myId) return;
    const home = TOOL_HOMES[data.tool];
    if (!home) return;

    const key = `${data.actorId}:${data.tool}`;
    const existing = state.remoteBottles.get(key);
    if (existing) {
      existing.actorName = data.actorName;
      existing.targetX = data.nx * W;
      existing.targetY = data.ny * H;
      existing.targetAngle = data.angle;
      existing.pouring = Boolean(data.pouring);
      existing.returning = false;
      existing.updatedAt = performance.now();
    } else {
      state.remoteBottles.set(key, {
        actorId: data.actorId,
        actorName: data.actorName,
        tool: data.tool,
        x: home.x,
        y: home.y,
        homeX: home.x,
        homeY: home.y,
        targetX: data.nx * W,
        targetY: data.ny * H,
        angle: 0,
        targetAngle: data.angle,
        pouring: Boolean(data.pouring),
        returning: false,
        updatedAt: performance.now()
      });
    }
  });

  socket.on('bar:bottleReleased', ({ actorId, tool }) => {
    for (const rb of state.remoteBottles.values()) {
      if (rb.actorId === actorId && (!tool || rb.tool === tool)) {
        rb.returning = true;
        rb.pouring = false;
        rb.targetX = rb.homeX;
        rb.targetY = rb.homeY;
        rb.targetAngle = 0;
        rb.updatedAt = performance.now();
      }
    }
  });

  socket.on('bar:bottleGone', ({ actorId }) => {
    for (const rb of state.remoteBottles.values()) {
      if (rb.actorId === actorId) {
        rb.returning = true;
        rb.pouring = false;
        rb.targetX = rb.homeX;
        rb.targetY = rb.homeY;
        rb.targetAngle = 0;
      }
    }
  });

  // Modal de Nombre / Salas
  btnOpenRoomModal.addEventListener('click', () => {
    const saved = localStorage.getItem('fernet_glass_name') || '';
    inputGlassName.value = saved || (!/^Vaso \d+$/i.test(state.myName) ? state.myName : '');
    inputCustomRoom.value = state.isCommunity ? '' : state.roomId;
    modalError.classList.add('hidden');
    roomModal.classList.remove('hidden');
    inputGlassName.focus();
  });

  btnCloseModal.addEventListener('click', () => roomModal.classList.add('hidden'));
  roomModal.addEventListener('click', (e) => {
    if (e.target === roomModal) roomModal.classList.add('hidden');
  });

  nameForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const desired = inputGlassName.value.trim();
    socket.emit('player:setName', { playerName: desired }, (res) => {
      if (!res || !res.ok) {
        modalError.textContent = (res && res.error) || 'No se pudo cambiar el nombre.';
        modalError.classList.remove('hidden');
        return;
      }
      if (desired) localStorage.setItem('fernet_glass_name', desired);
      else localStorage.removeItem('fernet_glass_name');
      state.myName = res.name;
      modalError.classList.add('hidden');
      roomModal.classList.add('hidden');
      setSubtitle(`✏️ Tu vaso ahora dice "${res.name}".`);
    });
  });

  btnJoinKnownRoom.addEventListener('click', () => {
    const slug = inputCustomRoom.value.trim();
    if (!slug) {
      modalError.textContent = 'Escribí el nombre de la sala a la que querés ingresar.';
      modalError.classList.remove('hidden');
      inputCustomRoom.focus();
      return;
    }
    requestJoinRoom({
      autoCommunity: false,
      roomId: slug,
      joinExistingOnly: true,
      playerName: inputGlassName.value.trim(),
      explicitName: Boolean(inputGlassName.value.trim())
    });
  });

  btnCreateNewRoom.addEventListener('click', () => {
    const slug = inputCustomRoom.value.trim();
    requestJoinRoom({
      autoCommunity: false,
      roomId: slug,
      createNew: true,
      playerName: inputGlassName.value.trim(),
      explicitName: Boolean(inputGlassName.value.trim())
    });
  });

  btnGoCommunity.addEventListener('click', () => {
    requestJoinRoom({
      autoCommunity: true,
      playerName: inputGlassName.value.trim(),
      explicitName: Boolean(inputGlassName.value.trim())
    });
  });

  btnCopyRoom.addEventListener('click', async () => {
    const shareUrl = `${window.location.origin}/?sala=${encodeURIComponent(state.roomId)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      btnCopyRoom.textContent = '✅ Copiado';
      setTimeout(() => {
        btnCopyRoom.textContent = '🔗 Invitar';
      }, 2200);
    } catch {
      window.prompt('Compartí este enlace o el nombre de la sala:', shareUrl);
    }
  });

  // ---------- Utilidades Geométricas ----------
  function getGlassTransform() {
    const g = state.glass;
    return {
      cx: g.x,
      cy: g.y - g.height * 0.5,
      angle: g.angle,
      h: g.height,
      topW: g.topW,
      bottomW: g.bottomW
    };
  }

  function worldToGlassLocal(wx, wy) {
    const t = getGlassTransform();
    const dx = wx - t.cx;
    const dy = wy - t.cy;
    const cos = Math.cos(-t.angle);
    const sin = Math.sin(-t.angle);
    return {
      lx: dx * cos - dy * sin,
      ly: dx * sin + dy * cos
    };
  }

  function glassLocalToWorld(lx, ly) {
    const t = getGlassTransform();
    const cos = Math.cos(t.angle);
    const sin = Math.sin(t.angle);
    return {
      wx: t.cx + lx * cos - ly * sin,
      wy: t.cy + lx * sin + ly * cos
    };
  }

  function glassWidthAtLocalY(ly) {
    const g = state.glass;
    const norm = Math.max(0, Math.min(1, (ly + g.height * 0.5) / g.height));
    return g.topW + (g.bottomW - g.topW) * norm;
  }

  function getBottleNozzleWorld(b) {
    const pivotX = b.x;
    const pivotY = b.y - b.h * 0.52;
    const localNozzleY = -b.h * 0.52;
    const cos = Math.cos(b.angle);
    const sin = Math.sin(b.angle);
    return {
      x: pivotX - localNozzleY * sin,
      y: pivotY + localNozzleY * cos
    };
  }

  // ---------- Mensajes y Veredictos ----------
  function setSubtitle(msg) {
    statusSubtitle.textContent = msg;
  }

  function getMyIceCount() {
    return state.iceCubes.filter((c) => c.inGlass).length;
  }

  function updateHUD() {
    const g = state.glass;

    if (state.drinkType === 'tequila') {
      btnDrink.textContent = '🥃 ¡Fondo blanco!';
      btnDrink.disabled = g.tequila < 0.1;
      btnQuickSalt.classList.toggle('active', g.hasSalt);
      btnQuickLime.classList.toggle('active', g.hasLime);

      const saltTxt = g.hasSalt ? '🧂 Sal lista' : 'Sin sal';
      const limeTxt = g.hasLime ? '🍋‍🟩 Limón listo' : 'Sin limón';
      const pct = Math.round(g.tequila * 100);
      ratioNumbers.textContent = `${saltTxt} · 🥃 ${pct}% Tequila · ${limeTxt}`;

      if (g.tequila < 0.08) {
        if (!g.hasSalt) {
          verdictText.textContent = '1° Escarchá con sal el vasito · 2° Serví Tequila · 3° Limón';
        } else {
          verdictText.textContent = '¡Borde con sal listo! Levantá la botella de Tequila para servir';
        }
      } else if (g.hasSalt && g.hasLime && g.tequila >= 0.65) {
        verdictText.textContent = '🇲🇽🔥 ¡Shot completo con sal y limón! Listo para fondo blanco';
      } else if (!g.hasSalt || !g.hasLime) {
        verdictText.textContent = '🥃 Tequila servido (podés sumarle sal y limón o mandarle a lo guapo)';
      } else {
        verdictText.textContent = '🥃 Un chorrito más y sale ese shot';
      }
      return;
    }

    // Modo Fernet
    const iceCount = getMyIceCount();
    const liquid = g.fernet + g.coca;

    if (state.needsMoreIce) {
      btnDrink.disabled = true;
      btnDrink.textContent = '🧊 Agregá más hielo';
      ratioNumbers.textContent = `🧊 0 hielos · ${
        liquid > 0.02 ? 'Trago sin hielo' : 'Vaso vacío'
      }`;
      verdictText.textContent =
        '🧊 Tomaste 2 veces y se derritió todo el hielo. ¡Agregá hielo nuevo para seguir!';
      return;
    }

    btnDrink.textContent = '🥃 Tomar trago';
    btnDrink.disabled = liquid < 0.08;

    if (liquid < 0.02) {
      ratioNumbers.textContent = `🧊 ${iceCount} ${iceCount === 1 ? 'rolito' : 'rolitos'} · Vaso vacío`;
      if (state.vesselMode === 'viajero' && !state.rimBurned) {
        verdictText.textContent = 'Pasale el encendedor de la punta izquierda al borde cortado 🔥';
      } else if (iceCount === 0) {
        verdictText.textContent = 'Arrastrá 3 o 4 hielos de la hielera a tu vaso';
      } else if (iceCount < 2) {
        verdictText.textContent = 'Metele al menos un rolito más que hace calor';
      } else {
        verdictText.textContent = '¡Hielo listo! Ahora agarrá el Fernet (30%)';
      }
      return;
    }

    const fPct = Math.round((g.fernet / liquid) * 100);
    const cPct = 100 - fPct;
    ratioNumbers.textContent = `🧊 ${iceCount} · 🌿 ${fPct}% Fernet / 🥤 ${cPct}% Coca`;

    let verdict = '';
    if (iceCount === 0) {
      verdict = '⚠️ ¡Sin hielo no, criminal! Todavía estás a tiempo';
    } else if (g.coca < 0.03) {
      if (g.fernet < 0.23) {
        verdict = 'Serví un chorrito más hasta la marca del 30%...';
      } else if (g.fernet <= 0.36) {
        verdict = '👌 Medida justa de Fernet. ¡Mandale Coca inclinándolo!';
      } else {
        verdict = '😮‍💨 Cargadito de Fernet... va a pegar como padrastro';
      }
    } else if (fPct >= 25 && fPct <= 35) {
      if (g.foam >= 0.05 && g.foam <= 0.2) {
        verdict = '🦁 ¡70/30 LEGENDARIO! Dos dedos de espuma, un elissir';
      } else if (g.foam > 0.2) {
        verdict = '🍺 Buen 70/30 pero pura espuma (incliná el vaso a 45°)';
      } else {
        verdict = '✨ 70/30 Clásico Cordobés — Leo estaría orgulloso';
      }
    } else if (fPct > 35 && fPct <= 52) {
      verdict = '🔥 50/50 Viajero Picante — Para olvidar a la tramposa';
    } else if (fPct > 52) {
      verdict = '💀 Puro veneno — Poné "Llorarás más de diez veces" urgente';
    } else if (fPct >= 14) {
      verdict = '🥤 Suavecito (80/20) — Fernet de domingo al mediodía';
    } else {
      verdict = '👀 Che, eso es una Coca asustada... tirale más Branca';
    }

    verdictText.textContent = verdict;
  }

  // ---------- Eventos Mouse / Touch ----------
  function getCanvasPos(evt) {
    const rect = canvas.getBoundingClientRect();
    const touch = (evt.touches && evt.touches[0]) || (evt.changedTouches && evt.changedTouches[0]);
    const clientX = touch ? touch.clientX : evt.clientX;
    const clientY = touch ? touch.clientY : evt.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * W,
      y: ((clientY - rect.top) / rect.height) * H,
      isTouch: Boolean(touch)
    };
  }

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function checkCursorStirState(pos) {
    if (state.pointer.dragging || state.drinkType !== 'fernet') {
      state.pointer.inStirPosition = false;
      canvas.classList.remove('stir-finger-cursor');
      return false;
    }
    const g = state.glass;
    if (g.fernet + g.coca <= 0.1) {
      state.pointer.inStirPosition = false;
      canvas.classList.remove('stir-finger-cursor');
      return false;
    }
    const local = worldToGlassLocal(pos.x, pos.y);
    const inside =
      Math.abs(local.lx) < g.topW * 0.44 &&
      local.ly > -g.height * 0.48 &&
      local.ly < g.height * 0.44;

    state.pointer.inStirPosition = inside;
    canvas.classList.toggle('stir-finger-cursor', inside);
    return inside;
  }

  function onPointerDown(evt) {
    unlockRoomAudioOnGesture();

    if (evt.button === 2) {
      state.pointer.rightDown = true;
      updateTiltButtonUI();
      state.syncDirty = true;
      return;
    }

    sfx.ensure();
    const pos = getCanvasPos(evt);
    const pad = pos.isTouch ? 16 : 0;

    state.pointer.down = true;
    state.pointer.x = pos.x;
    state.pointer.y = pos.y;
    state.pointer.prevX = pos.x;
    state.pointer.prevY = pos.y;
    canvas.classList.remove('stir-finger-cursor');

    if (state.drinkType === 'fernet') {
      for (const key of ['coca', 'fernet']) {
        const b = state.bottles[key];
        if (
          pos.x >= b.x - b.w * 0.65 - pad &&
          pos.x <= b.x + b.w * 0.65 + pad &&
          pos.y >= b.y - b.h - 12 - pad &&
          pos.y <= b.y + 10 + pad
        ) {
          state.pointer.dragging = {
            kind: 'bottle',
            ref: b,
            offsetX: pos.x - b.x,
            offsetY: pos.y - (b.y - b.h * 0.55)
          };
          sfx.playPop();
          setSubtitle(
            key === 'fernet'
              ? 'Sostené la botella arriba de tu vaso para servir el 30% de Fernet...'
              : 'Acercá la Coca al borde de tu vaso para colarla a 45° sin que rebalse la espuma...'
          );
          return;
        }
      }

      // Encendedor en la punta izquierda de la mesa
      if (state.vesselMode === 'viajero') {
        const l = state.lighter;
        if (
          pos.x >= l.x - 24 - pad &&
          pos.x <= l.x + 24 + pad &&
          pos.y >= l.y - 68 - pad &&
          pos.y <= l.y + 8 + pad
        ) {
          l.lit = true;
          sfx.playLighter();
          state.pointer.dragging = {
            kind: 'lighter',
            ref: l,
            offsetX: pos.x - l.x,
            offsetY: pos.y - (l.y - 28)
          };
          setSubtitle('🔥 Pasá la llamita por el borde cortado de tu botella...');
          return;
        }
      }

      for (let i = state.iceCubes.length - 1; i >= 0; i--) {
        const c = state.iceCubes[i];
        if (!c.inGlass && Math.hypot(pos.x - c.x, pos.y - c.y) < c.size * 0.9 + pad) {
          state.pointer.dragging = { kind: 'ice', ref: c, offsetX: 0, offsetY: 0 };
          sfx.playClink(0.45);
          return;
        }
      }

      const ib = state.iceBucket;
      if (
        pos.x >= ib.x - 56 - pad &&
        pos.x <= ib.x + 56 + pad &&
        pos.y >= ib.y - 84 - pad &&
        pos.y <= ib.y + 10 + pad
      ) {
        ib.grabbedOnce = true;
        const cube = {
          x: pos.x,
          y: pos.y,
          vx: 0,
          vy: 0,
          size: 22 + Math.random() * 3.5,
          rot: (Math.random() - 0.5) * 0.5,
          vrot: 0,
          inGlass: false,
          relX: 0,
          relY: 0,
          alpha: 1
        };
        state.iceCubes.push(cube);
        state.pointer.dragging = { kind: 'ice', ref: cube, offsetX: 0, offsetY: 0 };
        sfx.playClink(0.6);
        setSubtitle('¡Eso! Soltá el rolito adentro de tu vaso.');
        return;
      }
    } else {
      // Tequila
      const tb = state.bottles.tequila;
      if (
        pos.x >= tb.x - tb.w * 0.68 - pad &&
        pos.x <= tb.x + tb.w * 0.68 + pad &&
        pos.y >= tb.y - tb.h - 12 - pad &&
        pos.y <= tb.y + 10 + pad
      ) {
        state.pointer.dragging = {
          kind: 'bottle',
          ref: tb,
          offsetX: pos.x - tb.x,
          offsetY: pos.y - (tb.y - tb.h * 0.55)
        };
        sfx.playPop();
        setSubtitle('Sostené la botella de Tequila arriba de tu vasito...');
        return;
      }

      const ss = state.saltShaker;
      if (
        pos.x >= ss.x - 28 - pad &&
        pos.x <= ss.x + 28 + pad &&
        pos.y >= ss.y - ss.h - 10 - pad &&
        pos.y <= ss.y + 10 + pad
      ) {
        state.pointer.dragging = {
          kind: 'salt',
          ref: ss,
          offsetX: pos.x - ss.x,
          offsetY: pos.y - (ss.y - 30)
        };
        sfx.playSaltShake();
        setSubtitle('🧂 Sacudí el salero arriba del borde de tu vasito...');
        return;
      }

      const lp = state.limePlate;
      if (
        pos.x >= lp.x - 46 - pad &&
        pos.x <= lp.x + 46 + pad &&
        pos.y >= lp.y - 44 - pad &&
        pos.y <= lp.y + 10 + pad
      ) {
        const wedge = { x: pos.x, y: pos.y, vx: 0, vy: 0, rot: -0.2 };
        state.looseLimes.push(wedge);
        state.pointer.dragging = { kind: 'lime', ref: wedge, offsetX: 0, offsetY: 0 };
        sfx.playPop();
        setSubtitle('🍋‍🟩 Apoyá el limón en el borde del vasito.');
        return;
      }
    }

    // Agarrar TU vaso / caballito (hitbox generosa aunque el vasito de tequila sea bien chico)
    const local = worldToGlassLocal(pos.x, pos.y);
    const g = state.glass;
    const grabHalfW = Math.max(30, g.topW * 0.62) + pad;
    const grabHalfH = Math.max(40, g.height * 0.58) + pad;
    if (Math.abs(local.lx) <= grabHalfW && Math.abs(local.ly) <= grabHalfH) {
      state.pointer.dragging = {
        kind: 'glass',
        ref: g,
        offsetX: pos.x - g.x,
        offsetY: pos.y - g.y
      };
    }
  }

  function onPointerMove(evt) {
    const pos = getCanvasPos(evt);
    const p = state.pointer;
    p.prevX = p.x;
    p.prevY = p.y;
    p.x = pos.x;
    p.y = pos.y;

    if (evt.touches && p.dragging) {
      evt.preventDefault();
    }

    if (p.dragging) {
      const d = p.dragging;
      const now = performance.now();

      if (d.kind === 'ice') {
        d.ref.x = pos.x;
        d.ref.y = Math.min(H - d.ref.size * 0.5, pos.y);
        d.ref.vx = (p.x - p.prevX) * 0.65;
        d.ref.vy = (p.y - p.prevY) * 0.65;
      } else if (d.kind === 'lime') {
        d.ref.x = pos.x;
        d.ref.y = Math.min(H - 12, pos.y);
        d.ref.vx = (p.x - p.prevX) * 0.5;
        d.ref.vy = (p.y - p.prevY) * 0.5;
      } else if (d.kind === 'bottle') {
        d.ref.x = Math.max(45, Math.min(W - 40, pos.x - d.offsetX));
        d.ref.y = Math.max(58, Math.min(H - 6, pos.y - d.offsetY + d.ref.h * 0.55));
      } else if (d.kind === 'salt') {
        d.ref.x = Math.max(35, Math.min(W - 35, pos.x - d.offsetX));
        d.ref.y = Math.max(55, Math.min(H - 6, pos.y - d.offsetY + 30));
      } else if (d.kind === 'lighter') {
        d.ref.x = Math.max(25, Math.min(W - 25, pos.x - d.offsetX));
        d.ref.y = Math.max(50, Math.min(H - 6, pos.y - d.offsetY + 28));
      } else if (d.kind === 'glass') {
        const prevX = d.ref.x;
        const prevY = d.ref.y;
        d.ref.x = Math.max(48, Math.min(W - 48, pos.x - d.offsetX));
        d.ref.y = Math.max(115, Math.min(H - 12, pos.y - d.offsetY));
        d.ref.vx = d.ref.x - prevX;
        d.ref.vy = d.ref.y - prevY;
        sloshWaves(d.ref.vx * 0.22);

        if (Math.abs(d.ref.vx) > 5.2 && state.drinkType === 'fernet' && getMyIceCount() > 0 && Math.random() < 0.25) {
          sfx.playClink(0.4);
        }

        if (now - state.lastBumpClink > 650 && Math.hypot(d.ref.vx, d.ref.vy) > 3.5) {
          for (const peer of state.peers.values()) {
            if (Math.hypot(d.ref.x - peer.x, d.ref.y - peer.y) < 62) {
              state.lastBumpClink = now;
              sfx.playToastCheer();
              for (let s = 0; s < 7; s++) {
                state.sparkles.push({
                  x: (d.ref.x + peer.x) * 0.5 + (Math.random() - 0.5) * 18,
                  y: Math.min(d.ref.y, peer.y) - 85,
                  vx: (Math.random() - 0.5) * 3,
                  vy: -1.5 - Math.random() * 2.4,
                  life: 1,
                  color: '#ffd27d'
                });
              }
              break;
            }
          }
        }

        if (now - state.lastMoveEmit > 40) {
          state.lastMoveEmit = now;
          socket.emit('glass:move', { nx: d.ref.x / W, ny: d.ref.y / H });
        }
      }
      return;
    }

    const canStir = checkCursorStirState(pos);
    if (canStir) {
      const g = state.glass;
      const speed = Math.hypot(p.x - p.prevX, p.y - p.prevY);
      if (speed > 3) {
        g.mix = Math.min(1, g.mix + 0.025);
        if (g.foam > 0.08) g.foam = Math.max(0.08, g.foam - 0.0025);
        sloshWaves((p.x - p.prevX) * 0.16);
        state.syncDirty = true;

        if (Math.random() < 0.2 && getMyIceCount() > 0) {
          sfx.playClink(0.3);
        }
        if (p.stirToastCooldown <= 0) {
          setSubtitle('👇 ¡Revolviendo el fernet con el dedito como manda la tradición!');
          p.stirToastCooldown = 140;
        }
      }
    }
  }

  function onPointerUp(evt) {
    if (evt && evt.button === 2) {
      state.pointer.rightDown = false;
      updateTiltButtonUI();
      state.syncDirty = true;
      return;
    }

    state.pointer.down = false;
    if (state.pointer.dragging) {
      const d = state.pointer.dragging;
      if (d.kind === 'bottle') {
        socket.emit('bar:bottleRelease', { tool: d.ref.id });
      } else if (d.kind === 'salt') {
        socket.emit('bar:bottleRelease', { tool: 'salt' });
      } else if (d.kind === 'lighter') {
        d.ref.lit = false;
        socket.emit('bar:bottleRelease', { tool: 'lighter' });
      } else if (d.kind === 'glass') {
        socket.emit('glass:move', { nx: state.glass.x / W, ny: state.glass.y / H });
      }
      state.pointer.dragging = null;
    }
    checkCursorStirState(state.pointer);
  }

  canvas.addEventListener('mousedown', onPointerDown);
  window.addEventListener('mousemove', onPointerMove);
  window.addEventListener('mouseup', onPointerUp);

  canvas.addEventListener('touchstart', onPointerDown, { passive: false });
  canvas.addEventListener('touchmove', onPointerMove, { passive: false });
  window.addEventListener('touchend', onPointerUp);

  window.addEventListener('keydown', (e) => {
    if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    if (state.drinkType === 'fernet' && (e.key === 'Shift' || e.key === 'r' || e.key === 'R')) {
      state.pointer.rightDown = true;
      updateTiltButtonUI();
      state.syncDirty = true;
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'Shift' || e.key === 'r' || e.key === 'R') {
      state.pointer.rightDown = false;
      updateTiltButtonUI();
      state.syncDirty = true;
    }
  });

  // ---------- Controles de la Botonera ----------
  function updateTiltButtonUI() {
    const tilted =
      state.drinkType === 'fernet' && (state.manualTilt || state.pointer.rightDown || state.autoTilt);
    btnTiltGlass.classList.toggle('active', tilted);
    btnTiltGlass.textContent = tilted ? '📐 Vaso a 45°: SÍ' : '📐 Inclinar 45°';
  }

  btnTiltGlass.addEventListener('click', () => {
    if (state.drinkType !== 'fernet') return;
    state.manualTilt = !state.manualTilt;
    state.syncDirty = true;
    updateTiltButtonUI();
    setSubtitle(
      state.manualTilt
        ? '📐 Vaso inclinado a 45°: ahora la Coca resbala suave y arma espuma cremosa sin rebalsar.'
        : 'Vaso derecho: ¡ojo si tirás la Coca desde arriba que hace un espumón!'
    );
  });

  btnVesselMode.addEventListener('click', () => {
    if (state.drinkType !== 'fernet') return;
    state.vesselMode = state.vesselMode === 'glass' ? 'viajero' : 'glass';
    if (state.vesselMode === 'viajero') {
      state.rimBurned = false;
      state.lighter.burnProgress = 0;
      btnVesselMode.textContent = '🧴 Viajero: SÍ';
      btnVesselMode.classList.add('active');
      setSubtitle('✂️ ¡Modo Viajero! Agarrá el encendedor azul en la punta izquierda de la mesa para quemar el borde.');
    } else {
      btnVesselMode.textContent = '🧴 Modo Viajero';
      btnVesselMode.classList.remove('active');
      setSubtitle('🥃 Vaso de vidrio listo en la barra.');
    }
    state.syncDirty = true;
    updateHUD();
  });

  btnQuickSalt.addEventListener('click', () => {
    if (state.drinkType !== 'tequila') return;
    state.glass.hasSalt = true;
    sfx.playSaltShake();
    for (let i = 0; i < 10; i++) {
      state.saltGrains.push({
        x: state.glass.x + (Math.random() - 0.5) * 28,
        y: state.glass.y - state.glass.height - 14 - Math.random() * 12,
        vy: 1.5 + Math.random() * 1.4
      });
    }
    setSubtitle('🧂 ¡Borde del vasito escarchado con sal!');
    state.syncDirty = true;
    updateHUD();
  });

  btnQuickLime.addEventListener('click', () => {
    if (state.drinkType !== 'tequila') return;
    const g = state.glass;
    if (!g.hasLime) {
      g.hasLime = true;
      sfx.playPop();
      setSubtitle('🍋‍🟩 ¡Limón listo en el borde del vasito!');
    } else {
      g.limeBiteAnim = 1;
      sfx.playPop();
      for (let i = 0; i < 7; i++) {
        state.sparkles.push({
          x: g.x - g.topW * 0.42,
          y: g.y - g.height,
          vx: (Math.random() - 0.5) * 3.2,
          vy: -1.5 - Math.random() * 2.2,
          life: 1,
          color: '#b9f668'
        });
      }
      setSubtitle('😖🍋‍🟩 ¡Ufff qué ácido ese mordiscón de limón!');
    }
    state.syncDirty = true;
    updateHUD();
  });

  btnSoundToggle.addEventListener('click', () => {
    sfx.enabled = !sfx.enabled;
    btnSoundToggle.classList.toggle('active', sfx.enabled);
    btnSoundToggle.textContent = sfx.enabled ? '🔊 Sonidos' : '🔇 Silencio';
    if (!sfx.enabled) sfx.setPouring(null);
  });

  btnToast.addEventListener('click', () => {
    unlockRoomAudioOnGesture();
    state.toastingUntil = Date.now() + 3600;
    sfx.playToastCheer();
    socket.emit('glass:toast');
    greetingTitle.textContent = '¡Salud!';
    setSubtitle('🥂 Brindando con toda la sala. ¡Felices fiestas!');
  });

  btnDrink.addEventListener('click', () => {
    unlockRoomAudioOnGesture();
    const g = state.glass;

    if (state.drinkType === 'tequila') {
      if (g.tequila < 0.08) return;
      sfx.playDrink();
      g.drinkingAnim = 1;
      const hadFullRitual = g.hasSalt && g.hasLime;
      g.tequila = 0;
      g.hasSalt = false;
      if (g.hasLime) {
        g.limeBiteAnim = 1;
        g.hasLime = false;
      }
      sloshWaves(1.1);
      state.syncDirty = true;

      if (hadFullRitual) {
        greetingTitle.textContent = '¡Arriba!';
        setSubtitle('🧂🥃🍋‍🟩 ¡Sal, shot de Tequila al fondo blanco y limón! Impecable.');
      } else {
        greetingTitle.textContent = '¡Fuerte!';
        setSubtitle('🔥 ¡Fondo blanco de Tequila puro a lo guapo!');
      }
      updateHUD();
      return;
    }

    // ---------- Tomar trago de Fernet (con regla de 2 tragos sin nuevo hielo) ----------
    if (state.needsMoreIce) {
      setSubtitle('🧊 ¡Se derritió todo el hielo! Agregá hielo nuevo de la hielera para seguir tomando.');
      updateHUD();
      return;
    }

    const total = g.fernet + g.coca;
    if (total < 0.05) return;

    sfx.playDrink();
    g.drinkingAnim = 1;

    if (g.foam > 0.02) {
      g.foamRings.push(Math.min(0.92, total + g.foam * 0.5));
      if (g.foamRings.length > 4) g.foamRings.shift();
    }

    const factor = total < 0.28 ? 0 : 0.62;
    g.fernet *= factor;
    g.coca *= factor;
    g.foam *= factor * 0.85;
    if (g.fernet + g.coca < 0.04) {
      g.fernet = 0;
      g.coca = 0;
      g.foam = 0;
    }

    const hadIce = getMyIceCount() > 0;
    if (hadIce) {
      state.drinksSinceNewIce += 1;

      if (state.drinksSinceNewIce >= 2) {
        // Tomó 2 veces sin agregar hielo nuevo -> ahora SÍ derretir todo el hielo y exigir reponer hielo
        state.meltingAllIce = true;
        state.needsMoreIce = true;
        greetingTitle.textContent = '¡Falta hielo!';
        setSubtitle('🧊 Tomaste 2 veces sin agregar hielo: se derritió todo. ¡Agregá más hielo al vaso!');
      } else {
        // Primer trago: achicar apenas los hielos extra pero conservar siempre mínimo 2 hielos enteros
        let protectedSeen = 0;
        state.iceCubes.forEach((c) => {
          if (c.inGlass) {
            if (protectedSeen < 2) {
              c.size = Math.max(MIN_PROTECTED_ICE_SIZE, c.size - 1.2);
              protectedSeen++;
            } else {
              c.size = Math.max(12, c.size - 2.0);
            }
          }
        });

        if (state.vesselMode === 'viajero' && !state.rimBurned) {
          setSubtitle('😬 ¡Ufff qué rico, pero casi te cortás! Quemale el borde con el encendedor.');
        } else if (g.fernet + g.coca === 0) {
          greetingTitle.textContent = '¡Salud, campeón!';
          setSubtitle('🥃 ¡Fondo blanco! Quedan tus hielos listos (aguantan 1 trago más antes de derretirse).');
        } else {
          greetingTitle.textContent = '¡Un elissir!';
          setSubtitle('😌 Ahhh... pegó justo en el cora (el hielo aguanta 1 trago más).');
        }
      }
    } else {
      greetingTitle.textContent = '¡Tibio!';
      setSubtitle('😮‍💨 Tomaste sin hielo... agregale unos rolitos por favor.');
    }

    sloshWaves(1.4);
    state.syncDirty = true;
    updateHUD();
  });

  btnReset.addEventListener('click', () => {
    const g = state.glass;
    g.tippingAnim = 1;
    sfx.playClink(0.85);

    state.iceCubes.forEach((c) => {
      if (c.inGlass) {
        const w = glassLocalToWorld(c.relX, c.relY - 20);
        c.inGlass = false;
        c.x = w.wx;
        c.y = w.wy;
        c.vx = (Math.random() - 0.5) * 8;
        c.vy = -3.5 - Math.random() * 3.5;
      }
    });

    g.fernet = 0;
    g.coca = 0;
    g.foam = 0;
    g.mix = 0.25;
    g.foamRings = [];
    g.tequila = 0;
    g.hasSalt = false;
    g.hasLime = false;
    state.drinksSinceNewIce = 0;
    state.needsMoreIce = false;
    state.meltingAllIce = false;
    state.manualTilt = false;
    state.syncDirty = true;
    updateTiltButtonUI();
    greetingTitle.textContent = 'Buenas, fiera';
    setSubtitle(
      state.drinkType === 'tequila'
        ? 'Vasito limpio. Preparate otro shot con sal y limón.'
        : 'Barra limpia. Arrastrá hielos nuevos y armate otro 70/30.'
    );
    updateHUD();
  });

  // ---------- Motor de Físicas ----------
  function sloshWaves(impulse) {
    const mid = Math.floor(state.waveVels.length / 2);
    for (let i = 0; i < state.waveVels.length; i++) {
      const offset = (i - mid) / mid;
      state.waveVels[i] += impulse * offset * 1.4;
    }
  }

  function spawnLedgeDrip(x, kind = 'foam') {
    if (state.ledgeDrips.length > 26) state.ledgeDrips.shift();
    state.ledgeDrips.push({
      x: Math.max(24, Math.min(W - 24, x)),
      w: 10 + Math.random() * 16,
      len: 4,
      maxLen: 12 + Math.random() * 30,
      kind,
      alpha: 0.95
    });
  }

  function stepPhysics(now) {
    const g = state.glass;
    const p = state.pointer;
    if (p.stirToastCooldown > 0) p.stirToastCooldown--;

    if (g.drinkingAnim > 0) g.drinkingAnim = Math.max(0, g.drinkingAnim - 0.036);
    if (g.tippingAnim > 0) g.tippingAnim = Math.max(0, g.tippingAnim - 0.045);
    if (g.limeBiteAnim > 0) g.limeBiteAnim = Math.max(0, g.limeBiteAnim - 0.04);

    if (state.musicPlaying && (g.fernet + g.coca + g.tequila > 0.05) && Math.random() < 0.16) {
      sloshWaves((Math.random() - 0.5) * 0.2);
    }

    for (const peer of state.peers.values()) {
      peer.x += (peer.targetX - peer.x) * 0.2;
      peer.y += (peer.targetY - peer.y) * 0.2;
    }

    // Botellas remotas levantadas por otros usuarios y regresando a su origen
    for (const [key, rb] of state.remoteBottles.entries()) {
      if (!rb.returning && now - rb.updatedAt > 4000) {
        rb.returning = true;
        rb.pouring = false;
        rb.targetX = rb.homeX;
        rb.targetY = rb.homeY;
        rb.targetAngle = 0;
      }

      const lerp = rb.returning ? 0.15 : 0.24;
      rb.x += (rb.targetX - rb.x) * lerp;
      rb.y += (rb.targetY - rb.y) * lerp;
      rb.angle += (rb.targetAngle - rb.angle) * 0.22;

      if (rb.pouring && ['fernet', 'coca', 'tequila'].includes(rb.tool)) {
        const h = TOOL_HOMES[rb.tool].h;
        const pivotY = rb.y - h * 0.52;
        const ly = -h * 0.52;
        const nx = rb.x - ly * Math.sin(rb.angle);
        const ny = pivotY + ly * Math.cos(rb.angle);
        const dirSign = rb.angle < 0 ? -1 : 1;
        state.streamDrops.push({
          x: nx,
          y: ny,
          vx: dirSign * 1.2,
          vy: 1.0,
          r: 2.3,
          kind: rb.tool,
          visualOnly: true
        });
      }

      if (rb.returning && Math.hypot(rb.x - rb.homeX, rb.y - rb.homeY) < 2.5 && Math.abs(rb.angle) < 0.05) {
        state.remoteBottles.delete(key);
      }
    }

    let activePourType = null;
    state.autoTilt = false;

    const bottleKeys = state.drinkType === 'tequila' ? ['tequila'] : ['fernet', 'coca'];
    for (const key of ['fernet', 'coca', 'tequila']) {
      const b = state.bottles[key];
      const isHeld =
        bottleKeys.includes(key) &&
        p.dragging &&
        p.dragging.kind === 'bottle' &&
        p.dragging.ref === b;

      if (!isHeld) {
        b.x += (b.homeX - b.x) * 0.18;
        b.y += (b.homeY - b.y) * 0.2;
        b.targetAngle = 0;
        b.pouring = false;
      } else {
        const dxToGlass = b.x - g.x;
        const glassRimY = g.y - g.height;
        const pourFromRight = dxToGlass >= -35 && dxToGlass < 165;
        const pourFromLeft = dxToGlass < -35 && dxToGlass > -165;
        const inPourY = b.y - b.h * 0.45 < glassRimY + 46 && b.y - b.h * 0.45 > glassRimY - 150;

        if ((pourFromRight || pourFromLeft) && inPourY) {
          b.targetAngle = pourFromRight ? -2.02 : 2.02;
          b.pouring = Math.abs(b.angle - b.targetAngle) < 0.55;

          if (key === 'coca') {
            const nozzle = getBottleNozzleWorld(b);
            const sideSign = pourFromRight ? 1 : -1;
            const distToRim = Math.hypot(nozzle.x - (g.x + sideSign * g.topW * 0.35), nozzle.y - glassRimY);
            if (distToRim < 64) {
              state.autoTilt = true;
            }
          }
        } else {
          b.targetAngle = dxToGlass >= 0 ? -0.35 : 0.35;
          b.pouring = false;
        }

        if (now - state.lastBottleEmit > 48) {
          state.lastBottleEmit = now;
          socket.emit('bar:bottleMove', {
            tool: key,
            nx: b.x / W,
            ny: b.y / H,
            angle: b.angle,
            pouring: b.pouring
          });
        }
      }

      b.angle += (b.targetAngle - b.angle) * 0.2;

      if (b.pouring) {
        activePourType = key;
        const nozzle = getBottleNozzleWorld(b);
        const dirSign = b.angle < 0 ? -1 : 1;
        const count = key === 'tequila' ? 1 : 2;
        for (let n = 0; n < count; n++) {
          state.streamDrops.push({
            x: nozzle.x + (Math.random() - 0.5) * 2.2,
            y: nozzle.y + (Math.random() - 0.5) * 2.2,
            vx: dirSign * (1.3 + Math.random() * 0.7),
            vy: 0.8 + Math.random() * 0.9,
            kind: key,
            r: key === 'tequila' ? 2.1 : 2.5 + Math.random() * 1.3,
            visualOnly: false
          });
        }
      }
    }

    // Salero
    const ss = state.saltShaker;
    const holdingSalt = state.drinkType === 'tequila' && p.dragging && p.dragging.kind === 'salt';
    if (!holdingSalt) {
      ss.x += (ss.homeX - ss.x) * 0.18;
      ss.y += (ss.homeY - ss.y) * 0.2;
      ss.angle += (0 - ss.angle) * 0.2;
      ss.shaking = false;
    } else {
      const glassRimY = g.y - g.height;
      const overRim = Math.abs(ss.x - g.x) < 52 && ss.y < glassRimY + 36;
      const targetSaltAngle = overRim ? 2.25 + Math.sin(now * 0.04) * 0.25 : 0.45;
      ss.angle += (targetSaltAngle - ss.angle) * 0.25;
      ss.shaking = overRim;

      if (overRim && Math.random() < 0.55) {
        state.saltGrains.push({
          x: ss.x + (Math.random() - 0.5) * 16,
          y: ss.y - 10,
          vy: 1.6 + Math.random() * 1.5
        });
        if (!g.hasSalt) {
          g.hasSalt = true;
          sfx.playSaltShake();
          setSubtitle('🧂 ¡Borde escarchado con sal! Ahora servile el Tequila.');
          state.syncDirty = true;
          updateHUD();
        }
      }

      if (now - state.lastBottleEmit > 48) {
        state.lastBottleEmit = now;
        socket.emit('bar:bottleMove', {
          tool: 'salt',
          nx: ss.x / W,
          ny: ss.y / H,
          angle: ss.angle,
          pouring: ss.shaking
        });
      }
    }

    for (let i = state.saltGrains.length - 1; i >= 0; i--) {
      const sg = state.saltGrains[i];
      sg.y += sg.vy;
      sg.vy += 0.2;
      if (sg.y > g.y - g.height + 10 || sg.y > LEDGE_Y) {
        state.saltGrains.splice(i, 1);
      }
    }

    for (let i = state.looseLimes.length - 1; i >= 0; i--) {
      const lw = state.looseLimes[i];
      const isHeld = p.dragging && p.dragging.kind === 'lime' && p.dragging.ref === lw;
      if (isHeld) continue;

      lw.vy += 0.4;
      lw.x += lw.vx;
      lw.y += lw.vy;

      const loc = worldToGlassLocal(lw.x, lw.y);
      if (state.drinkType === 'tequila' && Math.abs(loc.lx) < g.topW * 0.85 && Math.abs(loc.ly + g.height * 0.5) < 24) {
        g.hasLime = true;
        sfx.playPop();
        setSubtitle('🍋‍🟩 ¡Limón calzado en el borde del vasito!');
        state.syncDirty = true;
        updateHUD();
        state.looseLimes.splice(i, 1);
        continue;
      }

      if (lw.y > LEDGE_Y) {
        state.looseLimes.splice(i, 1);
      }
    }

    sfx.setPouring(activePourType);
    updateTiltButtonUI();

    const wantTilt =
      state.drinkType === 'fernet' && (state.manualTilt || p.rightDown || state.autoTilt);
    let targetGlassAngle = wantTilt ? 0.44 : 0;
    if (g.drinkingAnim > 0) {
      targetGlassAngle = -0.62 * Math.sin(g.drinkingAnim * Math.PI);
    } else if (g.tippingAnim > 0) {
      targetGlassAngle = 1.15 * Math.sin(g.tippingAnim * Math.PI);
    } else if (Date.now() < state.toastingUntil) {
      targetGlassAngle = 0.2 * Math.sin(now * 0.013);
    }
    g.targetAngle = targetGlassAngle;
    g.angle += (g.targetAngle - g.angle) * 0.16;

    // Encendedor (en la punta izquierda de la mesa)
    const l = state.lighter;
    const holdingLighter = p.dragging && p.dragging.kind === 'lighter';
    if (!holdingLighter) {
      l.x += (l.homeX - l.x) * 0.18;
      l.y += (l.homeY - l.y) * 0.2;
      l.lit = false;
    } else {
      if (now - state.lastBottleEmit > 55) {
        state.lastBottleEmit = now;
        socket.emit('bar:bottleMove', {
          tool: 'lighter',
          nx: l.x / W,
          ny: l.y / H,
          angle: 0,
          pouring: true
        });
      }

      if (l.lit && state.vesselMode === 'viajero' && !state.rimBurned) {
        const flameLocal = worldToGlassLocal(l.x, l.y - 68);
        if (Math.abs(flameLocal.lx) < g.topW * 0.58 && Math.abs(flameLocal.ly + g.height * 0.5) < 26) {
          l.burnProgress += 0.035;
          if (Math.random() < 0.65) {
            state.sparkles.push({
              x: l.x + (Math.random() - 0.5) * 14,
              y: l.y - 68 + (Math.random() - 0.5) * 8,
              vx: (Math.random() - 0.5) * 2.2,
              vy: -1 - Math.random() * 2,
              life: 1,
              color: '#ffb347'
            });
          }
          if (l.burnProgress >= 1) {
            state.rimBurned = true;
            state.syncDirty = true;
            sfx.playPop();
            setSubtitle('🔥 ¡Borde del viajero quemado a la perfección! Ya no corta los labios.');
            updateHUD();
          }
        }
      }
    }

    // Gotas de chorro entrando al vaso / caballito
    const currentLiquidFill =
      state.drinkType === 'tequila' ? g.tequila : Math.min(1, g.fernet + g.coca);
    const usableGlassH = state.drinkType === 'tequila' ? g.height - 14 : g.height - 14;
    const surfaceLocalY =
      g.height * 0.5 - currentLiquidFill * usableGlassH - (state.drinkType === 'tequila' ? 10 : 6);

    for (let i = state.streamDrops.length - 1; i >= 0; i--) {
      const d = state.streamDrops[i];
      d.vy += 0.36;
      d.x += d.vx;
      d.y += d.vy;

      if (d.visualOnly) {
        if (d.y >= LEDGE_Y) state.streamDrops.splice(i, 1);
        continue;
      }

      const loc = worldToGlassLocal(d.x, d.y);
      // En el vasito chico de tequila damos un pequeño margen extra en la boca para embocar cómodo
      const catchHalfW =
        state.drinkType === 'tequila'
          ? Math.max(20, glassWidthAtLocalY(loc.ly) * 0.56)
          : glassWidthAtLocalY(loc.ly) * 0.48;

      if (Math.abs(loc.lx) < catchHalfW && loc.ly > -g.height * 0.58 && loc.ly >= surfaceLocalY) {
        if (d.kind === 'tequila' && state.drinkType === 'tequila') {
          if (g.tequila < 0.94) {
            g.tequila = Math.min(0.94, g.tequila + 0.0075);
          }
        } else if (state.drinkType === 'fernet') {
          const tilted = Math.abs(g.angle) > 0.2;
          if (d.kind === 'fernet') {
            if (g.fernet + g.coca < 0.98) {
              g.fernet += 0.0023;
              g.foam = Math.min(0.12, g.foam + 0.00025);
            } else {
              spawnLedgeDrip(g.x + (Math.random() - 0.5) * 55, 'fernet');
            }
          } else if (d.kind === 'coca') {
            const dropHeightFactor = Math.max(0.4, Math.min(2.0, d.vy / 5.2));
            const foamGain = tilted ? 0.00075 : 0.0029 * dropHeightFactor;

            if (g.fernet + g.coca < 0.97) {
              g.coca += 0.0022;
            }
            g.foam += foamGain;
            g.mix = Math.min(1, g.mix + 0.003);

            if (state.foamBubbles.length < 48 && Math.random() < 0.45) {
              state.foamBubbles.push({
                lx: loc.lx + (Math.random() - 0.5) * 14,
                ly: Math.min(g.height * 0.42, surfaceLocalY + 12 + Math.random() * 26),
                r: 1.4 + Math.random() * 2.2,
                speed: 0.45 + Math.random() * 0.8
              });
            }

            if (g.fernet + g.coca + g.foam > 1.05) {
              g.foam = Math.max(0.12, 1.05 - (g.fernet + g.coca));
              const rimSide = g.angle > 0.1 ? g.topW * 0.45 : (Math.random() - 0.5) * g.topW * 0.85;
              const spillWorld = glassLocalToWorld(rimSide, -g.height * 0.5);
              if (Math.random() < 0.35) {
                spawnLedgeDrip(spillWorld.wx, 'foam');
                setSubtitle('🫧 ¡Uhhh se rebalsó la espuma! Tocá "📐 Inclinar 45°".');
              }
            }
          }
        }

        state.syncDirty = true;
        sloshWaves((Math.random() - 0.5) * 0.35);
        updateHUD();
        state.streamDrops.splice(i, 1);
        continue;
      }

      if (d.y >= LEDGE_Y) {
        if (Math.random() < 0.22) {
          spawnLedgeDrip(d.x, d.kind === 'coca' ? 'foam' : 'fernet');
        }
        state.streamDrops.splice(i, 1);
      }
    }

    if (state.drinkType === 'fernet' && g.foam > 0.002 && activePourType !== 'coca') {
      const settle = g.foam > 0.16 ? 0.00055 : 0.00014;
      g.foam = Math.max(0, g.foam - settle);
      if (g.fernet + g.coca < 0.96 && g.coca > 0) {
        g.coca += settle * 0.25;
      }
      state.syncDirty = true;
    }

    const cols = state.waveCols;
    const vels = state.waveVels;
    for (let i = 0; i < cols.length; i++) {
      const left = i > 0 ? cols[i - 1] : cols[i];
      const right = i < cols.length - 1 ? cols[i + 1] : cols[i];
      const force = -0.11 * cols[i] + 0.07 * (left + right - 2 * cols[i]);
      vels[i] = (vels[i] + force) * 0.88;
    }
    for (let i = 0; i < cols.length; i++) {
      cols[i] += vels[i];
    }

    for (let i = state.foamBubbles.length - 1; i >= 0; i--) {
      const fb = state.foamBubbles[i];
      fb.ly -= fb.speed;
      fb.lx += Math.sin(fb.ly * 0.15) * 0.25;
      if (fb.ly <= surfaceLocalY) {
        state.foamBubbles.splice(i, 1);
      }
    }

    // ---------- Hielos: mínimo 2 siempre en derretimiento pasivo; derretir TODO tras 2 tragos sin reponer ----------
    let protectedCount = 0;
    const insideCubes = [];

    // Primero contar/procesar de adelante hacia atrás para proteger siempre al menos 2 hielos
    for (let i = 0; i < state.iceCubes.length; i++) {
      const c = state.iceCubes[i];
      const isHeld = p.dragging && p.dragging.kind === 'ice' && p.dragging.ref === c;
      if (isHeld) continue;

      if (!c.inGlass) {
        c.vy += 0.45;
        c.x += c.vx;
        c.y += c.vy;
        c.rot += c.vrot;

        if (state.drinkType === 'fernet') {
          const loc = worldToGlassLocal(c.x, c.y);
          if (
            c.vy > 0 &&
            Math.abs(loc.lx) < g.topW * 0.42 &&
            loc.ly > -g.height * 0.56 &&
            loc.ly < -g.height * 0.15
          ) {
            c.inGlass = true;
            c.relX = Math.max(-g.bottomW * 0.26, Math.min(g.bottomW * 0.26, loc.lx));
            c.relY = loc.ly;
            c.vx = 0;
            c.vy = Math.min(4, c.vy * 0.55);

            // ¡Agregó hielo nuevo! Reiniciar contador de los 2 tragos y desbloquear
            state.drinksSinceNewIce = 0;
            state.needsMoreIce = false;
            state.meltingAllIce = false;

            sfx.playClink(0.82);
            sloshWaves((Math.random() - 0.5) * 1.5);
            state.syncDirty = true;

            if (g.fernet + g.coca > 0.12) {
              for (let s = 0; s < 5; s++) {
                state.sparkles.push({
                  x: c.x + (Math.random() - 0.5) * 16,
                  y: c.y,
                  vx: (Math.random() - 0.5) * 3,
                  vy: -2 - Math.random() * 2.5,
                  life: 1,
                  color: '#d9b382'
                });
              }
            }
            setSubtitle('🧊 ¡Hielo fresco en el vaso!');
            updateHUD();
            insideCubes.push(c);
            protectedCount++;
            continue;
          }
        }

        const floorY = LEDGE_Y - c.size * 0.44;
        if (c.y >= floorY) {
          c.y = floorY;
          if (Math.abs(c.vy) > 2.0) {
            sfx.playClink(0.32);
            c.vy = -c.vy * 0.3;
          } else {
            c.vy = 0;
          }
          c.vx *= 0.94;
          c.vrot = c.vx * 0.03;
          c.alpha -= 0.0024;
          if (c.alpha <= 0.05 || c.x < -30 || c.x > W + 30) {
            state.iceCubes.splice(i, 1);
            i--;
          }
        }
      } else {
        if (state.meltingAllIce) {
          // Tomó 2 veces sin agregar hielo nuevo -> derretir TODO el hielo rápidamente
          c.size -= 0.55;
          if (c.size < 5) {
            state.iceCubes.splice(i, 1);
            i--;
            state.syncDirty = true;
            updateHUD();
            continue;
          }
          insideCubes.push(c);
        } else {
          // Derretimiento pasivo normal: SIEMPRE conservar mínimo 2 hielos enteros
          if (protectedCount < 2) {
            protectedCount++;
            if (c.size > MIN_PROTECTED_ICE_SIZE) {
              c.size = Math.max(MIN_PROTECTED_ICE_SIZE, c.size - 0.003);
            }
            insideCubes.push(c);
          } else {
            // Hielos excedentes (3°, 4°, etc.) sí pueden ir derritiéndose de a poco
            c.size -= 0.0045;
            if (c.size < 6.5) {
              state.iceCubes.splice(i, 1);
              i--;
              state.syncDirty = true;
              updateHUD();
              continue;
            }
            insideCubes.push(c);
          }
        }
      }
    }

    if (state.meltingAllIce && insideCubes.length === 0) {
      state.meltingAllIce = false;
    }

    const totalFernetFill = Math.min(1, g.fernet + g.coca);
    const fernetSurfaceY = g.height * 0.5 - totalFernetFill * (g.height - 14) - 6;
    const bottomY = g.height * 0.5 - 10;

    insideCubes.forEach((c, idx) => {
      const floatTargetY = fernetSurfaceY + c.size * 0.22 + (idx % 2) * 5;
      if (totalFernetFill > 0.14 && floatTargetY < bottomY - c.size * 0.5) {
        const waveIdx = Math.max(
          0,
          Math.min(
            cols.length - 1,
            Math.round(((c.relX + g.topW * 0.4) / (g.topW * 0.8)) * (cols.length - 1))
          )
        );
        const target = floatTargetY + cols[waveIdx] * 0.8;
        c.vy += (target - c.relY) * 0.08;
        c.vy *= 0.82;
        c.relY += c.vy;
        c.rot += Math.sin(now * 0.003 + idx) * 0.0035;
      } else {
        // Reposo silencioso en el fondo cuando queda poco líquido
        const stackFloor = bottomY - c.size * 0.48 - Math.floor(idx / 2) * (c.size * 0.78);
        if (c.relY < stackFloor) {
          c.vy = Math.min(4, c.vy + 0.32);
          c.relY = Math.min(stackFloor, c.relY + c.vy);
        } else {
          c.relY = stackFloor;
          c.vy = 0;
        }
      }

      const maxHalf = Math.max(4, glassWidthAtLocalY(c.relY) * 0.48 - c.size * 0.52);
      c.relX += g.vx * -0.07;
      c.relX = Math.max(-maxHalf, Math.min(maxHalf, c.relX));
    });

    for (let i = 0; i < insideCubes.length; i++) {
      for (let j = i + 1; j < insideCubes.length; j++) {
        const a = insideCubes[i];
        const b = insideCubes[j];
        const dx = b.relX - a.relX;
        const dy = b.relY - a.relY;
        const dist = Math.hypot(dx, dy) || 0.01;
        const minDist = (a.size + b.size) * 0.44;
        if (dist < minDist) {
          const pushX = (minDist - dist) * 0.28 * (dx >= 0 ? 1 : -1);
          a.relX -= pushX;
          b.relX += pushX;
        }
      }
    }

    g.vx *= 0.8;
    g.vy *= 0.8;

    for (let i = state.ledgeDrips.length - 1; i >= 0; i--) {
      const dr = state.ledgeDrips[i];
      if (dr.len < dr.maxLen) dr.len += 0.35;
      else dr.alpha -= 0.0018;
      if (dr.alpha <= 0.02) state.ledgeDrips.splice(i, 1);
    }

    for (let i = state.sparkles.length - 1; i >= 0; i--) {
      const sp = state.sparkles[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.vy += 0.12;
      sp.life -= 0.045;
      if (sp.life <= 0) state.sparkles.splice(i, 1);
    }

    if (state.syncDirty && now - state.lastSyncEmit > 95) {
      state.lastSyncEmit = now;
      state.syncDirty = false;
      socket.emit('glass:syncSelf', {
        drinkType: state.drinkType,
        vesselMode: state.vesselMode,
        rimBurned: state.rimBurned,
        tilted: wantTilt,
        iceCount: state.drinkType === 'fernet' ? insideCubes.length : 0,
        fernet: g.fernet,
        coca: g.coca,
        foam: g.foam,
        mix: g.mix,
        tequila: g.tequila,
        hasSalt: g.hasSalt,
        hasLime: g.hasLime
      });
    }
  }

  // ---------- Renderizado 2D ----------
  function drawRoundedCube(x, y, size, rot, alpha = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;

    const half = size * 0.5;
    const r = size * 0.22;
    ctx.beginPath();
    ctx.roundRect(-half, -half, size, size, r);

    const grad = ctx.createLinearGradient(-half, -half, half, half);
    grad.addColorStop(0, 'rgba(235, 250, 255, 0.88)');
    grad.addColorStop(0.5, 'rgba(185, 228, 248, 0.62)');
    grad.addColorStop(1, 'rgba(140, 198, 232, 0.78)');
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(-half + 3, -half + 3, size * 0.35, size * 0.21, 2.5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fill();

    ctx.restore();
  }

  function drawMaskingTapeLabel(name, isMine, isSmallShot = false) {
    if (isSmallShot) {
      // En el vasito chico de tequila dibujamos una mini etiqueta prolija justo al pie para que no tape el shot
      ctx.save();
      ctx.translate(0, 34);
      ctx.beginPath();
      ctx.roundRect(-24, -7.5, 48, 15, 3);
      ctx.fillStyle = isMine ? 'rgba(248, 237, 208, 0.95)' : 'rgba(232, 222, 202, 0.84)';
      ctx.fill();
      ctx.fillStyle = '#1f1914';
      ctx.font = '700 10.5px "Caveat", Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(name || 'Vaso').slice(0, 10), 0, 0);
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.translate(0, 16);
    ctx.rotate(-0.035);
    ctx.beginPath();
    ctx.roundRect(-34, -11, 68, 22, 3);
    ctx.fillStyle = isMine ? 'rgba(248, 237, 208, 0.94)' : 'rgba(232, 222, 202, 0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(80, 60, 35, 0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#1f1914';
    ctx.font = '700 13.5px "Caveat", Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(name || 'Vaso').slice(0, 12), 0, 0);
    ctx.restore();
  }

  function drawLimeWedge(x, y, rot = 0, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI);
    ctx.closePath();
    ctx.fillStyle = '#3ca638';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, 12, 0.06, Math.PI - 0.06);
    ctx.closePath();
    ctx.fillStyle = '#a8e85f';
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 240, 0.7)';
    ctx.lineWidth = 1;
    [0.7, 1.57, 2.4].forEach((ang) => {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang) * 11, Math.sin(ang) * 11);
      ctx.stroke();
    });

    ctx.restore();
  }

  function drawSaltRim(topW, topY) {
    ctx.save();
    ctx.fillStyle = 'rgba(252, 252, 255, 0.96)';
    const half = topW * 0.5;
    for (let sx = -half + 1; sx <= half - 1; sx += 2.6) {
      const jitterY = Math.abs(Math.sin(sx * 2.3)) * 2.4 - 1.0;
      ctx.beginPath();
      ctx.arc(sx, topY + jitterY, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSaltShaker(ss, ownerName = null) {
    ctx.save();
    ctx.translate(ss.x, ss.y - ss.h * 0.5);
    ctx.rotate(ss.angle);

    const topY = -ss.h * 0.5;
    const botY = ss.h * 0.5;

    ctx.beginPath();
    ctx.moveTo(-13, topY + 12);
    ctx.lineTo(13, topY + 12);
    ctx.lineTo(16, botY - 4);
    ctx.quadraticCurveTo(16, botY, 11, botY);
    ctx.lineTo(-11, botY);
    ctx.quadraticCurveTo(-16, botY, -16, botY - 4);
    ctx.closePath();
    ctx.fillStyle = 'rgba(240, 244, 248, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, topY + 12, 13, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = '#aeb6bf';
    ctx.fill();

    ctx.fillStyle = '#333';
    ctx.font = '700 8.5px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SAL', 0, 8);

    ctx.restore();

    if (ownerName) {
      drawOwnerTag(ss.x, ss.y - ss.h - 14, ownerName);
    }
  }

  function drawLimePlate() {
    const lp = state.limePlate;
    ctx.save();
    ctx.translate(lp.x, lp.y);

    ctx.beginPath();
    ctx.ellipse(0, -3, 42, 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#45433c';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    drawLimeWedge(-14, -12, -0.25, 0.92);
    drawLimeWedge(12, -12, 0.22, 0.92);
    drawLimeWedge(0, -18, -0.05, 0.95);

    ctx.fillStyle = '#cfe8b0';
    ctx.font = '600 9.5px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LIMÓN', 0, -36);

    ctx.restore();
  }

  function drawOwnerTag(x, y, name) {
    ctx.save();
    ctx.font = '600 10.5px Inter, sans-serif';
    const txt = `🍾 ${name}`;
    const w = ctx.measureText(txt).width + 14;
    ctx.beginPath();
    ctx.roundRect(x - w * 0.5, y - 10, w, 20, 10);
    ctx.fillStyle = 'rgba(224, 177, 94, 0.92)';
    ctx.fill();
    ctx.fillStyle = '#1d1610';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, x, y);
    ctx.restore();
  }

  function drawPeerGlass(peer, now) {
    const isTequila = peer.drinkType === 'tequila';
    const metrics = getActiveVesselMetrics(isTequila ? 'tequila' : 'fernet');
    const scale = 0.86;
    const h = metrics.height;
    const topW = metrics.topW;
    const botW = metrics.bottomW;
    const topY = -h * 0.5;
    const botY = h * 0.5;
    const isToasting = Date.now() < (peer.toastingUntil || 0);
    const liftY = isToasting ? -14 - Math.sin(now * 0.014) * 3 : 0;

    ctx.save();
    ctx.globalAlpha = 0.86;
    ctx.translate(peer.x, peer.y + liftY);
    ctx.scale(scale, scale);

    ctx.beginPath();
    ctx.ellipse(0, 3, botW * 0.56, isTequila ? 4 : 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fill();

    ctx.save();
    ctx.translate(0, -h * 0.5);
    const angle = isToasting ? 0.18 * Math.sin(now * 0.013) : peer.tilted ? 0.42 : 0;
    ctx.rotate(angle);

    const tracePeer = () => {
      ctx.beginPath();
      if (!isTequila && peer.vesselMode === 'viajero') {
        ctx.moveTo(-topW * 0.5, topY);
        ctx.bezierCurveTo(-topW * 0.52, -15, -botW * 0.55, 20, -botW * 0.5, botY - 10);
        ctx.quadraticCurveTo(0, botY + 3, botW * 0.5, botY - 10);
        ctx.bezierCurveTo(botW * 0.55, 20, topW * 0.52, -15, topW * 0.5, topY);
      } else {
        const cr = isTequila ? 4 : 7;
        ctx.moveTo(-topW * 0.5, topY);
        ctx.lineTo(-botW * 0.5, botY - cr);
        ctx.quadraticCurveTo(-botW * 0.5, botY, -botW * 0.5 + cr, botY);
        ctx.lineTo(botW * 0.5 - cr, botY);
        ctx.quadraticCurveTo(botW * 0.5, botY, botW * 0.5, botY - cr);
        ctx.lineTo(topW * 0.5, topY);
      }
    };

    ctx.save();
    tracePeer();
    ctx.closePath();
    ctx.clip();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(-topW, topY, topW * 2, h + 8);

    if (isTequila) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.fillRect(-topW, botY - 10, topW * 2, 11);

      const teqFill = Math.min(1, peer.tequila || 0);
      if (teqFill > 0.01) {
        const usable = h - 14;
        const sy = botY - 10 - teqFill * usable;
        const tGrad = ctx.createLinearGradient(0, sy, 0, botY - 10);
        tGrad.addColorStop(0, 'rgba(244, 214, 128, 0.86)');
        tGrad.addColorStop(1, 'rgba(216, 168, 68, 0.94)');
        ctx.fillStyle = tGrad;
        ctx.fillRect(-topW * 0.6, sy, topW * 1.2, botY - 10 - sy);
      }
    } else {
      const totalFill = Math.min(1, (peer.fernet || 0) + (peer.coca || 0));
      const usableH = h - 12;
      const surfaceY = botY - totalFill * usableH - 6;

      for (let i = 0; i < (peer.iceCount || 0); i++) {
        const cx = (i % 2 === 0 ? -1 : 1) * (12 + (i % 3) * 3);
        const stackY = botY - 16 - Math.floor(i / 2) * 16;
        const floatY = surfaceY + 12 + Math.floor(i / 2) * 7;
        drawRoundedCube(cx, totalFill > 0.14 ? Math.min(stackY, floatY) : stackY, 19, i % 2 ? -0.16 : 0.15, 0.88);
      }

      if (totalFill > 0.005) {
        const fRatio = (peer.fernet || 0) / Math.max(0.001, totalFill);
        const lGrad = ctx.createLinearGradient(0, surfaceY, 0, botY);
        const topR = Math.round(98 - fRatio * 48 * (peer.mix || 0.3));
        const topG = Math.round(42 - fRatio * 20 * (peer.mix || 0.3));
        lGrad.addColorStop(0, `rgba(${topR}, ${topG}, 16, 0.88)`);
        lGrad.addColorStop(1, 'rgba(18, 7, 3, 0.96)');
        ctx.fillStyle = lGrad;
        ctx.fillRect(-topW * 0.6, surfaceY, topW * 1.2, botY - surfaceY + 10);
      }

      if ((peer.foam || 0) > 0.005 && totalFill > 0.01) {
        const foamPx = peer.foam * usableH;
        ctx.fillStyle = '#dfc196';
        ctx.fillRect(-topW * 0.56, surfaceY - foamPx, topW * 1.12, foamPx + 2);
      }
    }
    ctx.restore();

    tracePeer();
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.3)';
    ctx.lineWidth = isTequila ? 1.8 : 2;
    ctx.stroke();

    if (isTequila && peer.hasSalt) drawSaltRim(topW, topY);
    if (isTequila && peer.hasLime) drawLimeWedge(-topW * 0.48, topY - 1, -0.5, 0.56);

    drawMaskingTapeLabel(peer.name, false, isTequila);
    ctx.restore();

    if (isToasting) {
      ctx.fillStyle = '#f3dfc1';
      ctx.font = '600 11px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🥂 ¡Salud!', 0, -h - 10);
    }

    ctx.restore();
  }

  function drawIceBucket() {
    const ib = state.iceBucket;
    ctx.save();
    ctx.translate(ib.x, ib.y);

    bucketDisplayCubes.forEach((c) => {
      drawRoundedCube(c.dx, c.dy, c.s, c.r, 0.92);
    });

    ctx.beginPath();
    ctx.moveTo(-46, -30);
    ctx.lineTo(46, -30);
    ctx.lineTo(37, 0);
    ctx.lineTo(-37, 0);
    ctx.closePath();

    const bGrad = ctx.createLinearGradient(-46, -30, 46, 0);
    bGrad.addColorStop(0, '#4f565e');
    bGrad.addColorStop(0.45, '#7a838e');
    bGrad.addColorStop(1, '#3c4249');
    ctx.fillStyle = bGrad;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(-49, -33, 98, 6, 3);
    ctx.fillStyle = '#9aa5b1';
    ctx.fill();

    ctx.fillStyle = 'rgba(240, 246, 255, 0.86)';
    ctx.font = '600 10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HIELOS', 0, -11);

    if (!ib.grabbedOnce || state.needsMoreIce) {
      ctx.fillStyle = 'rgba(217, 119, 87, 0.98)';
      ctx.font = '600 11px Inter, sans-serif';
      ctx.fillText(state.needsMoreIce ? '↓ ¡Poné hielo!' : '↓ Arrastrá', 0, -76);
    }

    ctx.restore();
  }

  function drawLighter(x, y, lit, ownerName = null) {
    ctx.save();
    ctx.translate(x, y);

    ctx.beginPath();
    ctx.roundRect(-10, -44, 20, 44, 5);
    const lGrad = ctx.createLinearGradient(-10, 0, 10, 0);
    lGrad.addColorStop(0, '#1d63b8');
    lGrad.addColorStop(0.5, '#3484e6');
    lGrad.addColorStop(1, '#164d8f');
    ctx.fillStyle = lGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(-9, -56, 13, 13, 3);
    ctx.fillStyle = '#c8cdd3';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(6, -49, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = '#d9483b';
    ctx.fill();

    if (lit) {
      const flicker = Math.sin(performance.now() * 0.045) * 2.2;
      ctx.beginPath();
      ctx.moveTo(-3, -56);
      ctx.quadraticCurveTo(-10, -68, -2 + flicker * 0.5, -80 - Math.abs(flicker));
      ctx.quadraticCurveTo(6, -68, -3, -56);
      ctx.fillStyle = '#ff9a2e';
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(-2.5, -63, 2.6, 5.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#fff3b0';
      ctx.fill();
    } else if (!ownerName && !state.rimBurned) {
      ctx.fillStyle = '#9ecaff';
      ctx.font = '600 9.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🔥 Quemar', 2, -64);
    }

    ctx.restore();

    if (ownerName) {
      drawOwnerTag(x, y - 84, ownerName);
    }
  }

  function traceVesselPath(g) {
    const topHalf = g.topW * 0.5;
    const botHalf = g.bottomW * 0.5;
    const topY = -g.height * 0.5;
    const botY = g.height * 0.5;
    const isTequila = state.drinkType === 'tequila';

    ctx.beginPath();
    if (isTequila || state.vesselMode === 'glass') {
      const cr = isTequila ? 4 : 7;
      ctx.moveTo(-topHalf, topY);
      ctx.lineTo(-botHalf, botY - cr);
      ctx.quadraticCurveTo(-botHalf, botY, -botHalf + cr, botY);
      ctx.lineTo(botHalf - cr, botY);
      ctx.quadraticCurveTo(botHalf, botY, botHalf, botY - cr);
      ctx.lineTo(topHalf, topY);
    } else {
      ctx.moveTo(-topHalf, topY);
      ctx.bezierCurveTo(-topHalf - 3, -15, -botHalf - 6, 20, -botHalf - 2, botY - 12);
      ctx.quadraticCurveTo(-botHalf * 0.6, botY + 2, -botHalf * 0.3, botY - 3);
      ctx.quadraticCurveTo(0, botY + 3, botHalf * 0.3, botY - 3);
      ctx.quadraticCurveTo(botHalf * 0.6, botY + 2, botHalf + 2, botY - 12);
      ctx.bezierCurveTo(botHalf + 6, 20, topHalf + 3, -15, topHalf, topY);
    }
  }

  function drawGlassAndContents(now) {
    const g = state.glass;
    const t = getGlassTransform();
    const topY = -g.height * 0.5;
    const botY = g.height * 0.5;
    const isTequila = state.drinkType === 'tequila';
    const isToasting = Date.now() < state.toastingUntil;
    const liftY = isToasting ? -14 - Math.sin(now * 0.014) * 3 : 0;

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(g.x, g.y + 2.5, g.bottomW * 0.56, isTequila ? 4.5 : 6.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(t.cx, t.cy + liftY);
    ctx.rotate(t.angle);

    ctx.save();
    traceVesselPath(g);
    ctx.closePath();
    ctx.clip();

    ctx.fillStyle =
      !isTequila && state.vesselMode === 'viajero'
        ? 'rgba(195, 232, 245, 0.08)'
        : 'rgba(255, 255, 255, 0.07)';
    ctx.fillRect(-g.topW, topY, g.topW * 2, g.height + 10);

    if (isTequila) {
      // Fondo grueso típico del caballito chico
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(-g.topW, botY - 10, g.topW * 2, 11);

      if (g.tequila > 0.005) {
        const usableH = g.height - 14;
        const surfaceY = botY - 10 - g.tequila * usableH;
        const cols = state.waveCols;
        ctx.beginPath();
        const leftX = -g.topW * 0.6;
        const rightX = g.topW * 0.6;
        for (let i = 0; i < cols.length; i++) {
          const px = leftX + ((rightX - leftX) * i) / (cols.length - 1);
          const py = surfaceY + cols[i] * 0.32;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.lineTo(rightX, botY - 9);
        ctx.lineTo(leftX, botY - 9);
        ctx.closePath();

        const tGrad = ctx.createLinearGradient(0, surfaceY, 0, botY - 9);
        tGrad.addColorStop(0, 'rgba(248, 224, 146, 0.88)');
        tGrad.addColorStop(0.6, 'rgba(228, 184, 82, 0.94)');
        tGrad.addColorStop(1, 'rgba(196, 144, 48, 0.98)');
        ctx.fillStyle = tGrad;
        ctx.fill();
      }
    } else {
      g.foamRings.forEach((lvl) => {
        const ry = botY - lvl * (g.height - 14) - 6;
        ctx.beginPath();
        ctx.moveTo(-g.topW, ry);
        ctx.quadraticCurveTo(0, ry + 4, g.topW, ry - 1);
        ctx.strokeStyle = 'rgba(232, 208, 172, 0.28)';
        ctx.lineWidth = 3;
        ctx.stroke();
      });

      const totalFill = Math.min(1.02, g.fernet + g.coca);
      const usableH = g.height - 12;
      const surfaceY = botY - totalFill * usableH - 6;

      state.iceCubes.forEach((c) => {
        if (c.inGlass) {
          drawRoundedCube(c.relX, c.relY, c.size, c.rot, 0.94);
        }
      });

      if (totalFill > 0.004) {
        const cols = state.waveCols;
        ctx.beginPath();
        const leftX = -g.topW * 0.6;
        const rightX = g.topW * 0.6;
        for (let i = 0; i < cols.length; i++) {
          const px = leftX + ((rightX - leftX) * i) / (cols.length - 1);
          const py = surfaceY + cols[i];
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.lineTo(rightX, botY + 12);
        ctx.lineTo(leftX, botY + 12);
        ctx.closePath();

        const fRatio = g.fernet / Math.max(0.001, g.fernet + g.coca);
        const liqGrad = ctx.createLinearGradient(0, surfaceY, 0, botY);
        if (fRatio > 0.85) {
          liqGrad.addColorStop(0, 'rgba(54, 24, 10, 0.92)');
          liqGrad.addColorStop(0.5, 'rgba(26, 11, 5, 0.96)');
          liqGrad.addColorStop(1, 'rgba(14, 6, 3, 0.98)');
        } else {
          const topR = Math.round(98 - fRatio * 48 * g.mix);
          const topG = Math.round(42 - fRatio * 20 * g.mix);
          const topB = Math.round(16 - fRatio * 8 * g.mix);
          liqGrad.addColorStop(0, `rgba(${topR}, ${topG}, ${topB}, 0.88)`);
          liqGrad.addColorStop(0.55, 'rgba(42, 17, 7, 0.94)');
          liqGrad.addColorStop(1, 'rgba(18, 7, 3, 0.98)');
        }
        ctx.fillStyle = liqGrad;
        ctx.fill();

        ctx.fillStyle = 'rgba(245, 215, 175, 0.42)';
        state.foamBubbles.forEach((fb) => {
          ctx.beginPath();
          ctx.arc(fb.lx, fb.ly, fb.r, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      if (g.foam > 0.004 && totalFill > 0.01) {
        const foamPx = g.foam * usableH;
        const foamTopY = surfaceY - foamPx;
        const cols = state.waveCols;

        ctx.beginPath();
        const leftX = -g.topW * 0.58;
        const rightX = g.topW * 0.58;
        for (let i = 0; i < cols.length; i++) {
          const px = leftX + ((rightX - leftX) * i) / (cols.length - 1);
          const dome = Math.sin((i / (cols.length - 1)) * Math.PI) * Math.min(7, foamPx * 0.2);
          const py = foamTopY + cols[i] * 0.7 - dome;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        for (let i = cols.length - 1; i >= 0; i--) {
          const px = leftX + ((rightX - leftX) * i) / (cols.length - 1);
          const py = surfaceY + cols[i] + 2;
          ctx.lineTo(px, py);
        }
        ctx.closePath();

        const foamGrad = ctx.createLinearGradient(0, foamTopY - 4, 0, surfaceY + 3);
        foamGrad.addColorStop(0, '#f3e3c9');
        foamGrad.addColorStop(0.55, '#dfc196');
        foamGrad.addColorStop(1, '#b68954');
        ctx.fillStyle = foamGrad;
        ctx.fill();
      }
    }

    ctx.restore();

    traceVesselPath(g);
    ctx.lineWidth = !isTequila && state.vesselMode === 'viajero' ? 1.8 : isTequila ? 2.0 : 2.4;
    ctx.strokeStyle =
      !isTequila && state.vesselMode === 'viajero'
        ? 'rgba(190, 232, 250, 0.52)'
        : 'rgba(255, 252, 244, 0.54)';
    ctx.stroke();

    if (!isTequila && state.vesselMode === 'glass') {
      ctx.beginPath();
      ctx.roundRect(-g.bottomW * 0.47, botY - 8, g.bottomW * 0.94, 7, 3);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.fill();
    } else if (!isTequila && state.vesselMode === 'viajero') {
      [-32, -8, 16].forEach((ry) => {
        const hw = glassWidthAtLocalY(ry) * 0.49;
        ctx.beginPath();
        ctx.moveTo(-hw, ry);
        ctx.quadraticCurveTo(0, ry + 3, hw, ry);
        ctx.strokeStyle = 'rgba(200, 238, 255, 0.18)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      });

      const topHalf = g.topW * 0.5;
      ctx.beginPath();
      if (!state.rimBurned) {
        const teeth = 13;
        for (let i = 0; i <= teeth; i++) {
          const tx = -topHalf + (g.topW * i) / teeth;
          const ty = topY + (i % 2 === 0 ? -3.5 : 2.2);
          if (i === 0) ctx.moveTo(tx, ty);
          else ctx.lineTo(tx, ty);
        }
        ctx.strokeStyle = 'rgba(225, 245, 255, 0.82)';
        ctx.lineWidth = 1.7;
        ctx.stroke();
      } else {
        ctx.moveTo(-topHalf, topY);
        ctx.quadraticCurveTo(0, topY + 2.5, topHalf, topY);
        ctx.strokeStyle = 'rgba(255, 224, 178, 0.78)';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    }

    ctx.beginPath();
    ctx.moveTo(-g.topW * 0.36, topY + (isTequila ? 6 : 10));
    ctx.lineTo(-g.bottomW * 0.34, botY - (isTequila ? 11 : 14));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = isTequila ? 2.0 : 3.4;
    ctx.lineCap = 'round';
    ctx.stroke();

    if (isTequila && g.hasSalt) {
      drawSaltRim(g.topW, topY);
    }
    if (isTequila && g.hasLime) {
      const squeezeScale = 1 - Math.sin(g.limeBiteAnim * Math.PI) * 0.28;
      drawLimeWedge(-g.topW * 0.48, topY - 1, -0.5, 0.58 * squeezeScale);
    }

    drawMaskingTapeLabel(state.myName, true, isTequila);

    const holdingBottle = state.pointer.dragging && state.pointer.dragging.kind === 'bottle';
    if (!isTequila && holdingBottle) {
      const mark30Y = botY - 0.3 * (g.height - 12) - 6;
      const hw = glassWidthAtLocalY(mark30Y) * 0.5;
      ctx.beginPath();
      ctx.setLineDash([3, 3]);
      ctx.moveTo(-hw + 5, mark30Y);
      ctx.lineTo(hw - 5, mark30Y);
      ctx.strokeStyle = 'rgba(214, 168, 90, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(214, 168, 90, 0.88)';
      ctx.font = '600 9.5px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('30%', hw + 5, mark30Y + 3);
    }

    ctx.restore();

    if (isToasting) {
      ctx.fillStyle = '#ffe5b4';
      ctx.font = '600 11.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🥂 ¡Salud!', g.x, g.y - g.height - 20);
    }
  }

  function drawFernetBottle(b, ownerName = null) {
    const pivotX = b.x;
    const pivotY = b.y - b.h * 0.52;
    const isHeld =
      Boolean(ownerName) ||
      (state.pointer.dragging &&
        state.pointer.dragging.kind === 'bottle' &&
        state.pointer.dragging.ref === b);

    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(b.angle);

    const botY = b.h * 0.52;
    const topY = -b.h * 0.52;

    ctx.beginPath();
    ctx.moveTo(-7, topY);
    ctx.lineTo(7, topY);
    ctx.lineTo(8, topY + 34);
    ctx.bezierCurveTo(10, topY + 50, 23, topY + 56, 23, topY + 74);
    ctx.lineTo(23, botY - 6);
    ctx.quadraticCurveTo(23, botY, 17, botY);
    ctx.lineTo(-17, botY);
    ctx.quadraticCurveTo(-23, botY, -23, botY - 6);
    ctx.lineTo(-23, topY + 74);
    ctx.bezierCurveTo(-23, topY + 56, -10, topY + 50, -8, topY + 34);
    ctx.closePath();

    const fGrad = ctx.createLinearGradient(-23, 0, 23, 0);
    fGrad.addColorStop(0, '#142716');
    fGrad.addColorStop(0.38, '#284a2a');
    fGrad.addColorStop(0.75, '#19321b');
    fGrad.addColorStop(1, '#0f1e10');
    ctx.fillStyle = fGrad;
    ctx.fill();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.stroke();

    ctx.fillStyle = '#d8c295';
    ctx.fillRect(-7.5, topY + 12, 15, 16);

    if (!isHeld) {
      ctx.fillStyle = '#b99b5e';
      ctx.beginPath();
      ctx.roundRect(-7.5, topY - 2, 15, 11, 2);
      ctx.fill();
    }

    ctx.beginPath();
    ctx.roundRect(-18, topY + 76, 36, 54, 4);
    ctx.fillStyle = '#efe2c4';
    ctx.fill();
    ctx.strokeStyle = '#b58d3d';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, topY + 90, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#b6862e';
    ctx.fill();

    ctx.save();
    ctx.translate(0, topY + 108);
    ctx.rotate(-0.14);
    ctx.fillStyle = '#1d1a16';
    ctx.font = '700 8.5px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FERNET', 0, 0);
    ctx.fillStyle = '#9e2a1f';
    ctx.font = '700 6.8px Inter, sans-serif';
    ctx.fillText('1845', 0, 10);
    ctx.restore();

    ctx.restore();

    if (ownerName) {
      drawOwnerTag(b.x, b.y - b.h - 14, ownerName);
    }
  }

  function drawCocaBottle(b, ownerName = null) {
    const pivotX = b.x;
    const pivotY = b.y - b.h * 0.52;
    const isHeld =
      Boolean(ownerName) ||
      (state.pointer.dragging &&
        state.pointer.dragging.kind === 'bottle' &&
        state.pointer.dragging.ref === b);

    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(b.angle);

    const botY = b.h * 0.52;
    const topY = -b.h * 0.52;

    ctx.beginPath();
    ctx.moveTo(-7, topY);
    ctx.lineTo(7, topY);
    ctx.lineTo(9, topY + 30);
    ctx.bezierCurveTo(14, topY + 52, 24, topY + 62, 23, topY + 84);
    ctx.bezierCurveTo(22, topY + 104, 18, topY + 112, 22, topY + 132);
    ctx.lineTo(22, botY - 7);
    ctx.quadraticCurveTo(22, botY, 15, botY);
    ctx.lineTo(-15, botY);
    ctx.quadraticCurveTo(-22, botY, -22, botY - 7);
    ctx.lineTo(-22, topY + 132);
    ctx.bezierCurveTo(-18, topY + 112, -22, topY + 104, -23, topY + 84);
    ctx.bezierCurveTo(-24, topY + 62, -14, topY + 52, -9, topY + 30);
    ctx.closePath();

    const cGrad = ctx.createLinearGradient(-23, 0, 23, 0);
    cGrad.addColorStop(0, '#180705');
    cGrad.addColorStop(0.4, '#3a110b');
    cGrad.addColorStop(0.75, '#240906');
    cGrad.addColorStop(1, '#120403');
    ctx.fillStyle = cGrad;
    ctx.fill();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.stroke();

    if (!isHeld) {
      ctx.fillStyle = '#e03124';
      ctx.beginPath();
      ctx.roundRect(-7.5, topY - 2, 15, 10, 2.5);
      ctx.fill();
    }

    ctx.beginPath();
    ctx.roundRect(-22.5, topY + 72, 45, 34, 3);
    ctx.fillStyle = '#d82c20';
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic 700 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Coca', 0, topY + 93);

    ctx.restore();

    if (ownerName) {
      drawOwnerTag(b.x, b.y - b.h - 14, ownerName);
    }
  }

  function drawTequilaBottle(b, ownerName = null) {
    const pivotX = b.x;
    const pivotY = b.y - b.h * 0.52;
    const isHeld =
      Boolean(ownerName) ||
      (state.pointer.dragging &&
        state.pointer.dragging.kind === 'bottle' &&
        state.pointer.dragging.ref === b);

    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(b.angle);

    const botY = b.h * 0.52;
    const topY = -b.h * 0.52;

    ctx.beginPath();
    ctx.moveTo(-8, topY + 4);
    ctx.lineTo(8, topY + 4);
    ctx.lineTo(9, topY + 34);
    ctx.lineTo(24, topY + 50);
    ctx.lineTo(22, botY - 6);
    ctx.quadraticCurveTo(22, botY, 16, botY);
    ctx.lineTo(-16, botY);
    ctx.quadraticCurveTo(-22, botY, -22, botY - 6);
    ctx.lineTo(-24, topY + 50);
    ctx.lineTo(-9, topY + 34);
    ctx.closePath();

    const tGrad = ctx.createLinearGradient(-24, 0, 24, 0);
    tGrad.addColorStop(0, 'rgba(195, 146, 56, 0.85)');
    tGrad.addColorStop(0.5, 'rgba(244, 212, 124, 0.92)');
    tGrad.addColorStop(1, 'rgba(176, 126, 42, 0.88)');
    ctx.fillStyle = tGrad;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 250, 230, 0.42)';
    ctx.stroke();

    if (!isHeld) {
      ctx.fillStyle = '#8b5a2b';
      ctx.beginPath();
      ctx.roundRect(-10, topY - 7, 20, 12, 3);
      ctx.fill();
    }

    ctx.beginPath();
    ctx.roundRect(-18, topY + 66, 36, 54, 4);
    ctx.fillStyle = '#f6eedb';
    ctx.fill();
    ctx.strokeStyle = '#3b7a6b';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#265c4f';
    ctx.font = '800 7.5px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TEQUILA', 0, topY + 90);
    ctx.fillStyle = '#8a5a1e';
    ctx.font = '700 6.5px Inter, sans-serif';
    ctx.fillText('AGAVE', 0, topY + 102);

    ctx.restore();

    if (ownerName) {
      drawOwnerTag(b.x, b.y - b.h - 14, ownerName);
    }
  }

  function drawStreamsAndDrips() {
    state.streamDrops.forEach((d) => {
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fillStyle =
        d.kind === 'tequila' ? '#e8c468' : d.kind === 'fernet' ? '#3a1808' : '#65210e';
      ctx.fill();
    });

    state.saltGrains.forEach((sg) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sg.x, sg.y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    });

    state.ledgeDrips.forEach((dr) => {
      ctx.save();
      ctx.globalAlpha = dr.alpha;
      ctx.fillStyle = dr.kind === 'foam' ? '#ead3b0' : 'rgba(54, 22, 8, 0.85)';

      ctx.beginPath();
      ctx.ellipse(dr.x, LEDGE_Y + 1, dr.w * 0.65, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.roundRect(dr.x - dr.w * 0.28, LEDGE_Y, dr.w * 0.56, dr.len, dr.w * 0.28);
      ctx.fill();
      ctx.restore();
    });

    state.sparkles.forEach((sp) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sp.life);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function renderStage(now) {
    ctx.clearRect(0, 0, W, H);

    const shadowGrad = ctx.createLinearGradient(0, LEDGE_Y - 5, 0, LEDGE_Y + 6);
    shadowGrad.addColorStop(0, 'rgba(0,0,0,0)');
    shadowGrad.addColorStop(0.5, 'rgba(0,0,0,0.28)');
    shadowGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = shadowGrad;
    ctx.fillRect(16, LEDGE_Y - 5, W - 32, 10);

    if (state.drinkType === 'tequila') {
      drawLimePlate();
      drawSaltShaker(state.saltShaker);
    } else {
      drawIceBucket();
      if (state.vesselMode === 'viajero') {
        drawLighter(state.lighter.x, state.lighter.y, state.lighter.lit);
      }
    }

    const sortedPeers = Array.from(state.peers.values()).sort((a, b) => a.y - b.y);
    sortedPeers.forEach((peer) => drawPeerGlass(peer, now));

    for (const rb of state.remoteBottles.values()) {
      ctx.save();
      ctx.globalAlpha = 0.88;
      const tempObj = { x: rb.x, y: rb.y, w: TOOL_HOMES[rb.tool].w, h: TOOL_HOMES[rb.tool].h, angle: rb.angle };
      if (rb.tool === 'fernet') drawFernetBottle(tempObj, rb.actorName);
      else if (rb.tool === 'coca') drawCocaBottle(tempObj, rb.actorName);
      else if (rb.tool === 'tequila') drawTequilaBottle(tempObj, rb.actorName);
      else if (rb.tool === 'salt') drawSaltShaker(tempObj, rb.actorName);
      else if (rb.tool === 'lighter') drawLighter(rb.x, rb.y, rb.pouring, rb.actorName);
      ctx.restore();
    }

    drawGlassAndContents(now);
    drawStreamsAndDrips();

    state.iceCubes.forEach((c) => {
      if (!c.inGlass) drawRoundedCube(c.x, c.y, c.size, c.rot, c.alpha);
    });

    state.looseLimes.forEach((lw) => drawLimeWedge(lw.x, lw.y, lw.rot, 0.72));

    if (state.drinkType === 'tequila') {
      drawTequilaBottle(state.bottles.tequila);
    } else {
      const heldBottle =
        state.pointer.dragging && state.pointer.dragging.kind === 'bottle'
          ? state.pointer.dragging.ref.id
          : null;

      if (heldBottle === 'fernet') {
        drawCocaBottle(state.bottles.coca);
        drawFernetBottle(state.bottles.fernet);
      } else {
        drawFernetBottle(state.bottles.fernet);
        drawCocaBottle(state.bottles.coca);
      }
    }
  }

  // ---------- Fondo Ambiente ----------
  const embers = [];
  function resizeAmbient() {
    ambientCanvas.width = window.innerWidth;
    ambientCanvas.height = window.innerHeight;
  }
  resizeAmbient();
  window.addEventListener('resize', resizeAmbient);

  for (let i = 0; i < 38; i++) {
    embers.push({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 1 + Math.random() * 2.1,
      vx: (Math.random() - 0.5) * 0.28,
      vy: -0.15 - Math.random() * 0.35,
      phase: Math.random() * Math.PI * 2
    });
  }

  function renderAmbient(now) {
    const aw = ambientCanvas.width;
    const ah = ambientCanvas.height;
    ambientCtx.clearRect(0, 0, aw, ah);

    embers.forEach((e) => {
      e.x += e.vx + Math.sin(now * 0.0007 + e.phase) * 0.14;
      e.y += state.musicPlaying ? e.vy * 1.45 : e.vy;
      if (e.y < -10) {
        e.y = ah + 10;
        e.x = Math.random() * aw;
      }
      if (e.x < -10) e.x = aw + 10;
      if (e.x > aw + 10) e.x = -10;

      const alpha = 0.18 + 0.2 * Math.sin(now * 0.002 + e.phase);
      ambientCtx.beginPath();
      ambientCtx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ambientCtx.fillStyle = state.musicPlaying
        ? `rgba(217, 135, 87, ${alpha + 0.12})`
        : `rgba(235, 226, 205, ${alpha})`;
      ambientCtx.fill();
    });
  }

  function tick(now) {
    stepPhysics(now);
    renderStage(now);
    renderAmbient(now);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  updateHUD();

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));
  }

  // ---------- Rockola en Tiempo Real para Toda la Sala · Volumen Base 10% · Mute Individual ----------
  const INITIAL_VOLUME = 10;
  let userVolume = INITIAL_VOLUME;
  let isMutedLocal = false;
  let audioUnlockedByGesture = false;

  volumeSlider.value = String(INITIAL_VOLUME);
  volumeLabel.textContent = `${INITIAL_VOLUME}%`;

  let jukebox = {
    tracks: [],
    currentIndex: 0,
    isPlaying: false,
    elapsedSec: 0,
    receivedAtMs: performance.now(),
    lastActionBy: null
  };

  let ytPlayer = null;
  let ytReady = false;
  let loadedVideoId = null;

  function getLiveExpectedSec() {
    if (!jukebox.isPlaying) return Math.max(0, jukebox.elapsedSec || 0);
    const delta = Math.max(0, (performance.now() - (jukebox.receivedAtMs || performance.now())) / 1000);
    return Math.max(0, (jukebox.elapsedSec || 0) + delta);
  }

  function updateMuteButtonUI() {
    const effectivelyMuted = isMutedLocal || userVolume === 0;
    btnMuteToggle.classList.toggle('muted', effectivelyMuted);
    btnMuteToggle.textContent = effectivelyMuted ? '🔈 Activar mi audio' : '🔇 Silenciar para mí';
    volumeLabel.textContent = effectivelyMuted ? 'Mudo' : `${userVolume}%`;
  }

  function applyLocalVolume() {
    updateMuteButtonUI();
    if (!ytReady || !ytPlayer) return;
    if (isMutedLocal || userVolume === 0) {
      if (typeof ytPlayer.mute === 'function') ytPlayer.mute();
    } else {
      if (typeof ytPlayer.unMute === 'function') ytPlayer.unMute();
      if (typeof ytPlayer.setVolume === 'function') ytPlayer.setVolume(userVolume);
    }
  }

  // Desbloquea el audio sincronizado en cuanto el usuario toca cualquier parte de la barra si la sala ya tiene un tema sonando
  function unlockRoomAudioOnGesture() {
    if (audioUnlockedByGesture) return;
    audioUnlockedByGesture = true;
    if (jukebox.isPlaying && ytReady && ytPlayer) {
      applyLocalVolume();
      applyPlayerSync(true);
    }
  }

  volumeSlider.addEventListener('input', () => {
    userVolume = Number(volumeSlider.value) || 0;
    isMutedLocal = userVolume === 0;
    applyLocalVolume();
  });

  // Silenciar o activar individualmente (solo en tu navegador, sin afectar al resto de la sala)
  btnMuteToggle.addEventListener('click', () => {
    isMutedLocal = !isMutedLocal;
    if (!isMutedLocal && userVolume === 0) {
      userVolume = INITIAL_VOLUME;
      volumeSlider.value = String(INITIAL_VOLUME);
    }
    applyLocalVolume();
  });

  function renderPlaylist() {
    if (!jukebox.tracks.length) {
      trackListEl.innerHTML = '<div class="loading-tracks">No hay videos cargados. Buscá o pegá un enlace arriba.</div>';
      return;
    }

    trackListEl.innerHTML = '';
    jukebox.tracks.forEach((tr, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `track-item${idx === jukebox.currentIndex ? ' active' : ''}`;
      btn.innerHTML = `
        <img class="track-thumb" src="${escapeHtml(
          tr.thumbnail || `https://i.ytimg.com/vi/${tr.videoId}/hqdefault.jpg`
        )}" alt="" loading="lazy" />
        <div class="track-meta">
          <div class="track-title">${idx === jukebox.currentIndex && jukebox.isPlaying ? '▶ ' : ''}${escapeHtml(
            tr.title
          )}</div>
          <div class="track-sub">${escapeHtml(tr.channel || 'YouTube')}${
            tr.addedBy ? ` · Puesto por ${escapeHtml(tr.addedBy)}` : ''
          }</div>
        </div>
        <span class="track-duration">${escapeHtml(tr.duration || '')}</span>
      `;
      btn.addEventListener('click', () => {
        audioUnlockedByGesture = true;
        playerOverlayHint.classList.add('hidden');
        socket.emit('jukebox:select', { index: idx });
      });
      trackListEl.appendChild(btn);
    });
  }

  function updateJukeboxUI() {
    const tr = jukebox.tracks[jukebox.currentIndex];
    if (tr) {
      nowPlayingTitle.textContent = tr.title;
      const byInfo = tr.addedBy || jukebox.lastActionBy;
      nowPlayingChannel.textContent = `${tr.channel || 'YouTube'}${byInfo ? ` · Elegido por ${byInfo}` : ''}`;
      btnOpenYoutube.href = `https://www.youtube.com/watch?v=${encodeURIComponent(tr.videoId)}`;
      if (tr.quote) floatingQuote.textContent = tr.quote;
    }

    state.musicPlaying = Boolean(jukebox.isPlaying);
    eqBars.classList.toggle('paused', !jukebox.isPlaying);
    nowPlayingLabel.textContent = jukebox.isPlaying ? 'EN VIVO PARA TODA LA SALA' : 'EN PAUSA';
    btnPlayPause.textContent = jukebox.isPlaying ? '⏸ Pausa' : '▶ Play';
    if (jukebox.isPlaying && audioUnlockedByGesture) playerOverlayHint.classList.add('hidden');
    renderPlaylist();
  }

  function applyPlayerSync(forceSeek = false) {
    if (!ytReady || !ytPlayer || !jukebox.tracks.length) return;
    const tr = jukebox.tracks[jukebox.currentIndex];
    if (!tr) return;

    applyLocalVolume();

    const targetSec = Math.max(0, Math.floor(getLiveExpectedSec()));
    if (loadedVideoId !== tr.videoId) {
      loadedVideoId = tr.videoId;
      if (jukebox.isPlaying) {
        ytPlayer.loadVideoById({ videoId: tr.videoId, startSeconds: targetSec });
      } else {
        ytPlayer.cueVideoById({ videoId: tr.videoId, startSeconds: targetSec });
      }
      setTimeout(applyLocalVolume, 150);
    } else {
      if (forceSeek && typeof ytPlayer.getCurrentTime === 'function') {
        const diff = Math.abs(ytPlayer.getCurrentTime() - targetSec);
        if (diff > 2.6) ytPlayer.seekTo(targetSec, true);
      }
      const st = ytPlayer.getPlayerState ? ytPlayer.getPlayerState() : -1;
      if (jukebox.isPlaying && st !== window.YT.PlayerState.PLAYING) {
        ytPlayer.playVideo();
      } else if (!jukebox.isPlaying && st === window.YT.PlayerState.PLAYING) {
        ytPlayer.pauseVideo();
      }
    }
  }

  function syncJukeboxFromServer(jbSnap, forceSeek = false) {
    if (!jbSnap) return;
    jukebox = {
      ...jbSnap,
      receivedAtMs: performance.now()
    };
    ytSourceBadge.textContent = `● En tiempo real con la sala (${jukebox.tracks.length} temas)`;
    updateJukeboxUI();
    applyPlayerSync(forceSeek);
  }

  socket.on('jukebox:sync', (jbSnap) => {
    syncJukeboxFromServer(jbSnap, true);
  });

  // Pulso cada 5s desde el servidor para mantener a todos los usuarios en el mismo segundo del tema
  socket.on('jukebox:heartbeat', (hb) => {
    if (!hb || !jukebox.tracks.length) return;
    jukebox.currentIndex = hb.currentIndex;
    jukebox.isPlaying = hb.isPlaying;
    jukebox.elapsedSec = hb.elapsedSec;
    jukebox.receivedAtMs = performance.now();

    if (ytReady && ytPlayer && jukebox.isPlaying) {
      const tr = jukebox.tracks[jukebox.currentIndex];
      if (tr && loadedVideoId !== tr.videoId) {
        applyPlayerSync(true);
      } else if (typeof ytPlayer.getCurrentTime === 'function') {
        const st = ytPlayer.getPlayerState ? ytPlayer.getPlayerState() : -1;
        if (st === window.YT.PlayerState.PLAYING) {
          const drift = Math.abs(ytPlayer.getCurrentTime() - hb.elapsedSec);
          if (drift > 2.8) {
            ytPlayer.seekTo(Math.floor(hb.elapsedSec), true);
          }
        } else if (audioUnlockedByGesture) {
          ytPlayer.playVideo();
        }
      }
    }
  });

  function initYouTubePlayer() {
    if (ytPlayer || !window.YT || !window.YT.Player) return;
    const initialId = (jukebox.tracks[0] && jukebox.tracks[0].videoId) || 'b_69rNlGYJQ';

    ytPlayer = new window.YT.Player('ytPlayerContainer', {
      videoId: initialId,
      playerVars: {
        playsinline: 1,
        rel: 0,
        modestbranding: 1,
        origin: window.location.origin
      },
      events: {
        onReady: () => {
          ytReady = true;
          loadedVideoId = initialId;
          // Arrancar estrictamente al 10% de volumen base
          ytPlayer.setVolume(INITIAL_VOLUME);
          applyLocalVolume();
          applyPlayerSync(true);
        },
        onStateChange: (ev) => {
          if (ev.data === window.YT.PlayerState.PLAYING) {
            audioUnlockedByGesture = true;
            applyLocalVolume();
            playerOverlayHint.classList.add('hidden');
          } else if (ev.data === window.YT.PlayerState.ENDED) {
            if (jukebox.tracks.length > 1) {
              socket.emit('jukebox:select', { index: jukebox.currentIndex + 1 });
            }
          }
        },
        onError: (ev) => {
          const bad = jukebox.tracks[jukebox.currentIndex];
          if (bad && [100, 101, 150, 153].includes(Number(ev.data))) {
            socket.emit('jukebox:replaceBlocked', { badVideoId: bad.videoId });
          }
        }
      }
    });
  }

  window.onYouTubeIframeAPIReady = () => initYouTubePlayer();
  if (window.YT && window.YT.Player) initYouTubePlayer();

  fetch('/api/tracks')
    .then((r) => r.json())
    .then((d) => {
      if (!jukebox.tracks.length && d.tracks) {
        jukebox.tracks = d.tracks;
        updateJukeboxUI();
      }
    })
    .catch(() => {});

  btnPlayPause.addEventListener('click', () => {
    audioUnlockedByGesture = true;
    playerOverlayHint.classList.add('hidden');
    applyLocalVolume();
    socket.emit('jukebox:togglePlay');
    if (ytReady && ytPlayer && !jukebox.isPlaying) {
      ytPlayer.playVideo();
    }
  });

  btnPrevTrack.addEventListener('click', () => {
    audioUnlockedByGesture = true;
    playerOverlayHint.classList.add('hidden');
    socket.emit('jukebox:select', { index: jukebox.currentIndex - 1 });
  });

  btnNextTrack.addEventListener('click', () => {
    audioUnlockedByGesture = true;
    playerOverlayHint.classList.add('hidden');
    socket.emit('jukebox:select', { index: jukebox.currentIndex + 1 });
  });

  btnShuffle.addEventListener('click', () => {
    if (jukebox.tracks.length <= 1) return;
    audioUnlockedByGesture = true;
    playerOverlayHint.classList.add('hidden');
    let rnd = jukebox.currentIndex;
    while (rnd === jukebox.currentIndex) {
      rnd = Math.floor(Math.random() * jukebox.tracks.length);
    }
    socket.emit('jukebox:select', { index: rnd });
  });

  ytSearchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = ytSearchInput.value.trim();
    if (!raw) return;

    audioUnlockedByGesture = true;
    playerOverlayHint.classList.add('hidden');
    applyLocalVolume();
    ytSearchInput.value = '';
    ytSourceBadge.textContent = '● Poniendo tema en vivo para la sala...';

    socket.emit('jukebox:addUrlOrSearch', { input: raw }, (res) => {
      if (res && res.ok) {
        ytSourceBadge.textContent = `● En tiempo real con la sala (${jukebox.tracks.length} temas)`;
      } else {
        ytSourceBadge.textContent = (res && res.error) || '● No se encontró ese video';
      }
    });
  });

  updateMuteButtonUI();
})();
