/* ==========================================================================
   Barra Fernetera & Leo Mattioli (Rama desde v1, sin referencias a IA)
   - Físicas 60fps originales de la v1 + movimiento libre 2D de tu vaso
   - Cada persona solo puede servir su propio vaso
   - Salas comunitarias (máx. 10 por sala, abre otra al llenarse) + filtro ofensivo
   - Crear sala nueva o ingresar a una sala existente conociendo su nombre
   ========================================================================== */

(() => {
  'use strict';

  // ---------- Referencias DOM ----------
  const ambientCanvas = document.getElementById('ambientCanvas');
  const ambientCtx = ambientCanvas.getContext('2d');
  const canvas = document.getElementById('fernetCanvas');
  const ctx = canvas.getContext('2d');

  const roomPill = document.getElementById('roomPill');
  const btnCopyRoom = document.getElementById('btnCopyRoom');
  const btnOpenRoomModal = document.getElementById('btnOpenRoomModal');
  const btnVesselMode = document.getElementById('btnVesselMode');
  const btnTiltGlass = document.getElementById('btnTiltGlass');
  const btnSoundToggle = document.getElementById('btnSoundToggle');

  const roomModal = document.getElementById('roomModal');
  const btnCloseModal = document.getElementById('btnCloseModal');
  const nameForm = document.getElementById('nameForm');
  const inputGlassName = document.getElementById('inputGlassName');
  const inputCustomRoom = document.getElementById('inputCustomRoom');
  const btnJoinKnownRoom = document.getElementById('btnJoinKnownRoom');
  const btnCreateNewRoom = document.getElementById('btnCreateNewRoom');
  const btnGoCommunity = document.getElementById('btnGoCommunity');
  const modalError = document.getElementById('modalError');

  const btnToast = document.getElementById('btnToast');
  const btnDrink = document.getElementById('btnDrink');
  const btnReset = document.getElementById('btnReset');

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

  // ---------- Constantes del escenario ----------
  const W = 840;
  const H = 340;
  const LEDGE_Y = 292; // Coincide con el borde superior de .bar-ledge-card (340 - 48)

  // ---------- Sintetizador Web Audio (cero archivos externos) ----------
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
      if (nowMs - this.lastClink < 55) return;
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
        gain.gain.setValueAtTime(Math.min(0.18, 0.08 * intensity), t);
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

    playLighter() {
      const ac = this.ensure();
      if (!ac) return;
      const t = ac.currentTime;
      const bufSize = ac.sampleRate * 0.09;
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
      gain.gain.value = 0.16;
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
      if (type === 'fernet') {
        this.pourFilter.frequency.setTargetAtTime(520 + Math.sin(now * 16) * 90, now, 0.05);
        this.pourGain.gain.setTargetAtTime(0.055, now, 0.05);
      } else if (type === 'coca') {
        this.pourFilter.frequency.setTargetAtTime(1450, now, 0.05);
        this.pourGain.gain.setTargetAtTime(0.065, now, 0.05);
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

  // ---------- Estado físico de TU Fernet (v1 + movimiento libre 2D) ----------
  const state = {
    myId: null,
    myName: 'Tu vaso',
    roomId: 'comunitaria-1',
    isCommunity: true,
    roomMax: 10,
    vesselMode: 'glass', // 'glass' | 'viajero'
    rimBurned: false,
    manualTilt: false,
    autoTilt: false,
    musicPlaying: false,
    toastingUntil: 0,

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
      fernet: 0,
      coca: 0,
      foam: 0,
      mix: 0.25,
      foamRings: [],
      tippingAnim: 0,
      drinkingAnim: 0
    },

    iceBucket: {
      x: 112,
      y: LEDGE_Y,
      grabbedOnce: false
    },

    lighter: {
      x: 245,
      y: LEDGE_Y,
      homeX: 245,
      homeY: LEDGE_Y,
      lit: false,
      burnProgress: 0
    },

    bottles: {
      fernet: {
        id: 'fernet',
        x: 632,
        y: LEDGE_Y,
        homeX: 632,
        homeY: LEDGE_Y,
        w: 50,
        h: 158,
        angle: 0,
        targetAngle: 0,
        pouring: false
      },
      coca: {
        id: 'coca',
        x: 742,
        y: LEDGE_Y,
        homeX: 742,
        homeY: LEDGE_Y,
        w: 54,
        h: 164,
        angle: 0,
        targetAngle: 0,
        pouring: false
      }
    },

    iceCubes: [],
    streamDrops: [],
    foamBubbles: [],
    ledgeDrips: [],
    sparkles: [],
    waveCols: new Array(19).fill(0),
    waveVels: new Array(19).fill(0),

    // Otros vasos en la misma sala (hasta 9 compañeros más = máx 10 por sala)
    peers: new Map(), // id -> { id, name, x, y, targetX, targetY, vesselMode, rimBurned, tilted, iceCount, fernet, coca, foam, mix, toastingUntil }

    syncDirty: false,
    lastSyncEmit: 0,
    lastMoveEmit: 0,
    lastBumpClink: 0,

    pointer: {
      x: 0,
      y: 0,
      prevX: 0,
      prevY: 0,
      down: false,
      rightDown: false,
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

  // ---------- Socket.IO: Salas Comunitarias (máx 10) + Salas por Nombre ----------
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
        existing.name = p.name;
        existing.targetX = p.nx * W;
        existing.targetY = p.ny * H;
        existing.vesselMode = p.vesselMode;
        existing.rimBurned = p.rimBurned;
        existing.tilted = p.tilted;
        existing.iceCount = p.iceCount;
        existing.fernet = p.fernet;
        existing.coca = p.coca;
        existing.foam = p.foam;
        existing.mix = p.mix;
        existing.toastingUntil = p.toastingUntil;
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
      if (initialUrlRoom) {
        requestJoinRoom({ autoCommunity: false, roomId: initialUrlRoom });
      } else {
        requestJoinRoom({ autoCommunity: true });
      }
    } else {
      requestJoinRoom({
        autoCommunity: state.isCommunity,
        roomId: state.roomId
      });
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
      Object.assign(peer, p);
      if (!wasToasting && Date.now() < (p.toastingUntil || 0)) {
        sfx.playToastCheer();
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
      btnCopyRoom.textContent = `✅ Copiado (${state.roomId})`;
      setTimeout(() => {
        btnCopyRoom.textContent = '🔗 Compartir sala';
      }, 2200);
    } catch {
      window.prompt('Compartí este link o el nombre de la sala:', shareUrl);
    }
  });

  // ---------- Utilidades geométricas del vaso ----------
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
    const localNozzleX = 0;
    const localNozzleY = -b.h * 0.52;
    const cos = Math.cos(b.angle);
    const sin = Math.sin(b.angle);
    return {
      x: pivotX + localNozzleX * cos - localNozzleY * sin,
      y: pivotY + localNozzleX * sin + localNozzleY * cos
    };
  }

  // ---------- Mensajes y Chistes del Fernet (intactos de la v1) ----------
  function setSubtitle(msg) {
    statusSubtitle.textContent = msg;
  }

  function getMyIceCount() {
    return state.iceCubes.filter((c) => c.inGlass).length;
  }

  function updateHUD() {
    const g = state.glass;
    const iceCount = getMyIceCount();
    const liquid = g.fernet + g.coca;

    btnDrink.disabled = liquid < 0.08;

    if (liquid < 0.02) {
      ratioNumbers.textContent = `🧊 ${iceCount} ${iceCount === 1 ? 'rolito' : 'rolitos'} · Vaso vacío`;
      if (state.vesselMode === 'viajero' && !state.rimBurned) {
        verdictText.textContent = 'Pasale el encendedor azul al borde cortado 🔥';
      } else if (iceCount === 0) {
        verdictText.textContent = 'Arrastrá 3 o 4 hielos de la hielera a tu vaso';
      } else if (iceCount < 3) {
        verdictText.textContent = 'Metele un rolito más que hace calor';
      } else {
        verdictText.textContent = '¡Hielo ideal! Ahora agarrá el Fernet (30%)';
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

  // ---------- Eventos de Mouse / Touch en el Canvas ----------
  function getCanvasPos(evt) {
    const rect = canvas.getBoundingClientRect();
    const clientX = evt.touches ? evt.touches[0].clientX : evt.clientX;
    const clientY = evt.touches ? evt.touches[0].clientY : evt.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * W,
      y: ((clientY - rect.top) / rect.height) * H
    };
  }

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });

  function onPointerDown(evt) {
    if (evt.button === 2) {
      state.pointer.rightDown = true;
      updateTiltButtonUI();
      state.syncDirty = true;
      return;
    }

    sfx.ensure();
    const pos = getCanvasPos(evt);
    state.pointer.down = true;
    state.pointer.x = pos.x;
    state.pointer.y = pos.y;
    state.pointer.prevX = pos.x;
    state.pointer.prevY = pos.y;

    // 1. ¿Click en botella de Fernet o Coca? (Solo sirve tu propio vaso)
    for (const key of ['coca', 'fernet']) {
      const b = state.bottles[key];
      if (
        pos.x >= b.x - b.w * 0.65 &&
        pos.x <= b.x + b.w * 0.65 &&
        pos.y >= b.y - b.h - 10 &&
        pos.y <= b.y + 8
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

    // 2. ¿Click en el encendedor (modo Viajero)?
    if (state.vesselMode === 'viajero') {
      const l = state.lighter;
      if (pos.x >= l.x - 24 && pos.x <= l.x + 24 && pos.y >= l.y - 68 && pos.y <= l.y + 6) {
        l.lit = true;
        sfx.playLighter();
        state.pointer.dragging = {
          kind: 'lighter',
          ref: l,
          offsetX: pos.x - l.x,
          offsetY: pos.y - (l.y - 28)
        };
        setSubtitle('🔥 Pasá la llamita por el borde cortado de tu botella para no cortarte el labio...');
        return;
      }
    }

    // 3. ¿Click en un hielo suelto sobre la barra?
    for (let i = state.iceCubes.length - 1; i >= 0; i--) {
      const c = state.iceCubes[i];
      if (!c.inGlass && Math.hypot(pos.x - c.x, pos.y - c.y) < c.size * 0.9) {
        state.pointer.dragging = { kind: 'ice', ref: c, offsetX: 0, offsetY: 0 };
        sfx.playClink(0.45);
        return;
      }
    }

    // 4. ¿Click en la hielera para sacar un rolito nuevo?
    const ib = state.iceBucket;
    if (pos.x >= ib.x - 58 && pos.x <= ib.x + 58 && pos.y >= ib.y - 84 && pos.y <= ib.y + 8) {
      ib.grabbedOnce = true;
      const cube = {
        x: pos.x,
        y: pos.y,
        vx: 0,
        vy: 0,
        size: 22 + Math.random() * 4,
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

    // 5. ¿Click en TU propio vaso para moverlo libremente en 2D por todos lados?
    const local = worldToGlassLocal(pos.x, pos.y);
    const g = state.glass;
    if (Math.abs(local.lx) <= g.topW * 0.58 && Math.abs(local.ly) <= g.height * 0.56) {
      state.pointer.dragging = {
        kind: 'glass',
        ref: g,
        offsetX: pos.x - g.x,
        offsetY: pos.y - g.y
      };
      return;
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
      if (d.kind === 'ice') {
        d.ref.x = pos.x;
        d.ref.y = Math.min(H - d.ref.size * 0.5, pos.y);
        d.ref.vx = (p.x - p.prevX) * 0.65;
        d.ref.vy = (p.y - p.prevY) * 0.65;
      } else if (d.kind === 'bottle') {
        d.ref.x = Math.max(45, Math.min(W - 40, pos.x - d.offsetX));
        d.ref.y = Math.max(60, Math.min(H - 6, pos.y - d.offsetY + d.ref.h * 0.55));
      } else if (d.kind === 'lighter') {
        d.ref.x = Math.max(35, Math.min(W - 35, pos.x - d.offsetX));
        d.ref.y = Math.max(50, Math.min(H - 6, pos.y - d.offsetY + 28));
      } else if (d.kind === 'glass') {
        const prevX = d.ref.x;
        const prevY = d.ref.y;
        // Movimiento libre 2D (izquierda, derecha, arriba y abajo)
        d.ref.x = Math.max(54, Math.min(W - 54, pos.x - d.offsetX));
        d.ref.y = Math.max(152, Math.min(H - 12, pos.y - d.offsetY));
        d.ref.vx = d.ref.x - prevX;
        d.ref.vy = d.ref.y - prevY;
        sloshWaves(d.ref.vx * 0.22);

        const now = performance.now();
        // Si chocás tu vaso con el de otro integrante de la sala -> chin-chin
        if (now - state.lastBumpClink > 650 && Math.hypot(d.ref.vx, d.ref.vy) > 3.5) {
          for (const peer of state.peers.values()) {
            if (Math.hypot(d.ref.x - peer.x, d.ref.y - peer.y) < 68) {
              state.lastBumpClink = now;
              sfx.playToastCheer();
              for (let s = 0; s < 7; s++) {
                state.sparkles.push({
                  x: (d.ref.x + peer.x) * 0.5 + (Math.random() - 0.5) * 18,
                  y: Math.min(d.ref.y, peer.y) - 120,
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

    // Revolver con el dedo adentro de tu vaso
    const g = state.glass;
    const totalLiq = g.fernet + g.coca;
    if (totalLiq > 0.12) {
      const local = worldToGlassLocal(pos.x, pos.y);
      const speed = Math.hypot(p.x - p.prevX, p.y - p.prevY);
      if (
        Math.abs(local.lx) < g.topW * 0.42 &&
        local.ly > -g.height * 0.42 &&
        local.ly < g.height * 0.42 &&
        speed > 3
      ) {
        g.mix = Math.min(1, g.mix + 0.025);
        if (g.foam > 0.08) g.foam = Math.max(0.08, g.foam - 0.0025);
        sloshWaves((p.x - p.prevX) * 0.16);
        state.syncDirty = true;

        if (Math.random() < 0.22 && state.iceCubes.some((c) => c.inGlass)) {
          sfx.playClink(0.32);
        }
        if (p.stirToastCooldown <= 0) {
          setSubtitle('👆 ¡Revolviendo el fernet con el dedito como manda la tradición!');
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
      if (d.kind === 'lighter') {
        d.ref.lit = false;
      } else if (d.kind === 'glass') {
        socket.emit('glass:move', { nx: state.glass.x / W, ny: state.glass.y / H });
      }
      state.pointer.dragging = null;
    }
  }

  canvas.addEventListener('mousedown', onPointerDown);
  window.addEventListener('mousemove', onPointerMove);
  window.addEventListener('mouseup', onPointerUp);

  canvas.addEventListener('touchstart', onPointerDown, { passive: false });
  window.addEventListener('touchmove', onPointerMove, { passive: false });
  window.addEventListener('touchend', onPointerUp);

  window.addEventListener('keydown', (e) => {
    if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    if (e.key === 'Shift' || e.key === 'r' || e.key === 'R') {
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

  // ---------- Controles de botones ----------
  function updateTiltButtonUI() {
    const tilted = state.manualTilt || state.pointer.rightDown || state.autoTilt;
    btnTiltGlass.classList.toggle('active', tilted);
  }

  btnTiltGlass.addEventListener('click', () => {
    state.manualTilt = !state.manualTilt;
    state.syncDirty = true;
    updateTiltButtonUI();
    setSubtitle(
      state.manualTilt
        ? '📐 Vaso inclinado: ahora la Coca resbala por el vidrio y arma espuma cremosa sin rebalsar.'
        : 'Vaso derecho: ¡ojo si tirás la Coca desde arriba que hace un espumón!'
    );
  });

  btnVesselMode.addEventListener('click', () => {
    state.vesselMode = state.vesselMode === 'glass' ? 'viajero' : 'glass';
    if (state.vesselMode === 'viajero') {
      state.rimBurned = false;
      state.lighter.burnProgress = 0;
      btnVesselMode.textContent = '🧴 Viajero cortado';
      btnVesselMode.classList.add('active');
      setSubtitle('✂️ ¡Modo Viajero activado! Agarrá el encendedor azul y quemale el borde a la botella cortada.');
    } else {
      btnVesselMode.textContent = '🥃 Vaso de vidrio';
      btnVesselMode.classList.remove('active');
      setSubtitle('🥃 Vaso trago largo listo en la barra.');
    }
    state.syncDirty = true;
    updateHUD();
  });

  btnSoundToggle.addEventListener('click', () => {
    sfx.enabled = !sfx.enabled;
    btnSoundToggle.classList.toggle('active', sfx.enabled);
    btnSoundToggle.textContent = sfx.enabled ? '🔊 Sonido barra' : '🔇 Silenciado';
    if (!sfx.enabled) sfx.setPouring(null);
  });

  btnToast.addEventListener('click', () => {
    state.toastingUntil = Date.now() + 3600;
    sfx.playToastCheer();
    socket.emit('glass:toast');
    greetingTitle.textContent = '¡Salud!';
    setSubtitle('🥂 Brindando con toda la barra. ¡Felices fiestas!');
  });

  btnDrink.addEventListener('click', () => {
    const g = state.glass;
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
    sloshWaves(1.4);
    state.syncDirty = true;

    if (state.vesselMode === 'viajero' && !state.rimBurned) {
      setSubtitle('😬 ¡Ufff qué rico, pero casi te cortás la jeta! Quemale el borde con el encendedor azul.');
    } else if (g.fernet + g.coca < 0.04) {
      greetingTitle.textContent = '¡Salud, campeón!';
      setSubtitle('🥃 ¡Fondo blanco! Armate otro fernecito que el León recién arranca.');
    } else {
      greetingTitle.textContent = '¡Un elissir!';
      setSubtitle('😌 Ahhh... pegó justo en el cora. Seguí escuchando a Leo.');
    }
    updateHUD();
  });

  btnReset.addEventListener('click', () => {
    const g = state.glass;
    g.tippingAnim = 1;
    sfx.playClink(0.9);

    state.iceCubes.forEach((c) => {
      if (c.inGlass) {
        const w = glassLocalToWorld(c.relX, c.relY - 25);
        c.inGlass = false;
        c.x = w.wx;
        c.y = w.wy;
        c.vx = (Math.random() - 0.5) * 9;
        c.vy = -4 - Math.random() * 4;
      }
    });

    if (g.fernet + g.coca + g.foam > 0.15) {
      for (let i = 0; i < 6; i++) {
        spawnLedgeDrip(g.x + (Math.random() - 0.5) * 90, g.foam > 0.05 ? 'foam' : 'fernet');
      }
    }

    g.fernet = 0;
    g.coca = 0;
    g.foam = 0;
    g.mix = 0.25;
    g.foamRings = [];
    state.manualTilt = false;
    state.syncDirty = true;
    updateTiltButtonUI();
    greetingTitle.textContent = 'Buenas, fiera';
    setSubtitle('Barra limpia. Arrastrá hielos nuevos y armate otro 70/30.');
    updateHUD();
  });

  // ---------- Simulación de ondas, espuma y físicas ----------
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

    if (g.drinkingAnim > 0) g.drinkingAnim = Math.max(0, g.drinkingAnim - 0.035);
    if (g.tippingAnim > 0) g.tippingAnim = Math.max(0, g.tippingAnim - 0.045);

    if (state.musicPlaying && g.fernet + g.coca > 0.05 && Math.random() < 0.18) {
      sloshWaves((Math.random() - 0.5) * 0.22);
    }

    // Interpolar vasos de los demás jugadores de la sala
    for (const peer of state.peers.values()) {
      peer.x += (peer.targetX - peer.x) * 0.2;
      peer.y += (peer.targetY - peer.y) * 0.2;
    }

    let activePourType = null;
    state.autoTilt = false;

    for (const key of ['fernet', 'coca']) {
      const b = state.bottles[key];
      const isHeld = p.dragging && p.dragging.kind === 'bottle' && p.dragging.ref === b;

      if (!isHeld) {
        b.x += (b.homeX - b.x) * 0.18;
        b.y += (b.homeY - b.y) * 0.2;
        b.targetAngle = 0;
        b.pouring = false;
      } else {
        // Funciona esté donde esté TU vaso (a izquierda o derecha de la botella)
        const dxToGlass = b.x - g.x;
        const glassRimY = g.y - g.height;
        const pourFromRight = dxToGlass >= -35 && dxToGlass < 165;
        const pourFromLeft = dxToGlass < -35 && dxToGlass > -165;
        const inPourY = b.y - b.h * 0.45 < glassRimY + 38 && b.y - b.h * 0.45 > glassRimY - 140;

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
      }

      b.angle += (b.targetAngle - b.angle) * 0.2;

      if (b.pouring) {
        activePourType = key;
        const nozzle = getBottleNozzleWorld(b);
        const dirSign = b.angle < 0 ? -1 : 1;
        for (let n = 0; n < 2; n++) {
          state.streamDrops.push({
            x: nozzle.x + (Math.random() - 0.5) * 3,
            y: nozzle.y + (Math.random() - 0.5) * 3,
            vx: dirSign * (1.4 + Math.random() * 0.85),
            vy: 0.8 + Math.random() * 1.1,
            kind: key,
            r: 2.6 + Math.random() * 1.6
          });
        }
      }
    }

    sfx.setPouring(activePourType);
    updateTiltButtonUI();

    const wantTilt = state.manualTilt || p.rightDown || state.autoTilt;
    let targetGlassAngle = wantTilt ? 0.44 : 0;
    if (g.drinkingAnim > 0) {
      targetGlassAngle = -0.55 * Math.sin(g.drinkingAnim * Math.PI);
    } else if (g.tippingAnim > 0) {
      targetGlassAngle = 1.15 * Math.sin(g.tippingAnim * Math.PI);
    } else if (Date.now() < state.toastingUntil) {
      targetGlassAngle = 0.2 * Math.sin(now * 0.013);
    }
    g.targetAngle = targetGlassAngle;
    g.angle += (g.targetAngle - g.angle) * 0.16;

    const l = state.lighter;
    const holdingLighter = p.dragging && p.dragging.kind === 'lighter';
    if (!holdingLighter) {
      l.x += (l.homeX - l.x) * 0.18;
      l.y += (l.homeY - l.y) * 0.2;
      l.lit = false;
    } else if (l.lit && state.vesselMode === 'viajero' && !state.rimBurned) {
      const flameLocal = worldToGlassLocal(l.x, l.y - 68);
      if (Math.abs(flameLocal.lx) < g.topW * 0.58 && Math.abs(flameLocal.ly + g.height * 0.5) < 26) {
        l.burnProgress += 0.032;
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
          setSubtitle('🔥 ¡Borde del viajero quemado a la perfección! Ya no corta los labios. Mandale hielo.');
          updateHUD();
        }
      }
    }

    // Gotas del chorro -> SOLO entran a TU propio vaso
    for (let i = state.streamDrops.length - 1; i >= 0; i--) {
      const d = state.streamDrops[i];
      d.vy += 0.36;
      d.x += d.vx;
      d.y += d.vy;

      const loc = worldToGlassLocal(d.x, d.y);
      const halfW = glassWidthAtLocalY(loc.ly) * 0.48;
      const totalFill = Math.min(1, g.fernet + g.coca);
      const surfaceLocalY = g.height * 0.5 - totalFill * (g.height - 14) - 6;

      if (Math.abs(loc.lx) < halfW && loc.ly > -g.height * 0.52 && loc.ly >= surfaceLocalY) {
        const tilted = Math.abs(g.angle) > 0.2;
        if (d.kind === 'fernet') {
          if (g.fernet + g.coca < 0.98) {
            g.fernet += 0.0023;
            g.foam = Math.min(0.12, g.foam + 0.00025);
          } else {
            spawnLedgeDrip(g.x + (Math.random() - 0.5) * 55, 'fernet');
          }
        } else {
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
              setSubtitle('🫧 ¡Uhhh se rebalsó la espuma en la barra! Incliná el vaso a 45°.');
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
        if (Math.random() < 0.25) {
          spawnLedgeDrip(d.x, d.kind === 'coca' ? 'foam' : 'fernet');
        }
        state.streamDrops.splice(i, 1);
      }
    }

    if (g.foam > 0.002 && activePourType !== 'coca') {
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

    const totalFill = Math.min(1, g.fernet + g.coca);
    const surfaceLocalY = g.height * 0.5 - totalFill * (g.height - 14) - 6;
    for (let i = state.foamBubbles.length - 1; i >= 0; i--) {
      const fb = state.foamBubbles[i];
      fb.ly -= fb.speed;
      fb.lx += Math.sin(fb.ly * 0.15) * 0.25;
      if (fb.ly <= surfaceLocalY) {
        state.foamBubbles.splice(i, 1);
      }
    }

    // Hielos -> SOLO entran a TU propio vaso
    const insideCubes = [];
    for (let i = state.iceCubes.length - 1; i >= 0; i--) {
      const c = state.iceCubes[i];
      const isHeld = p.dragging && p.dragging.kind === 'ice' && p.dragging.ref === c;
      if (isHeld) continue;

      if (!c.inGlass) {
        c.vy += 0.45;
        c.x += c.vx;
        c.y += c.vy;
        c.rot += c.vrot;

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
          c.vy = Math.min(5, c.vy * 0.65);
          sfx.playClink(0.85);
          sloshWaves((Math.random() - 0.5) * 1.6);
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
          updateHUD();
          continue;
        }

        const floorY = LEDGE_Y - c.size * 0.44;
        if (c.y >= floorY) {
          c.y = floorY;
          if (Math.abs(c.vy) > 1.8) {
            sfx.playClink(0.35);
            c.vy = -c.vy * 0.32;
          } else {
            c.vy = 0;
          }
          c.vx *= 0.94;
          c.vrot = c.vx * 0.03;
          c.alpha -= 0.0022;
          if (c.alpha <= 0.05 || c.x < -30 || c.x > W + 30) {
            state.iceCubes.splice(i, 1);
          }
        }
      } else {
        insideCubes.push(c);
      }
    }

    const bottomY = g.height * 0.5 - 10;
    insideCubes.forEach((c, idx) => {
      const floatTargetY = surfaceLocalY + c.size * 0.22 + (idx % 2) * 5;
      if (totalFill > 0.14 && floatTargetY < bottomY - c.size * 0.5) {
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
        c.rot += Math.sin(now * 0.003 + idx) * 0.004;
      } else {
        c.vy += 0.38;
        c.relY += c.vy;
        const stackFloor = bottomY - c.size * 0.48 - Math.floor(idx / 2) * (c.size * 0.72);
        if (c.relY > stackFloor) {
          if (c.vy > 2.2) sfx.playClink(0.5);
          c.relY = stackFloor;
          c.vy = -c.vy * 0.2;
        }
      }

      const maxHalf = glassWidthAtLocalY(c.relY) * 0.48 - c.size * 0.52;
      c.relX += g.vx * -0.08;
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
          const push = (minDist - dist) * 0.32;
          const nx = dx / dist;
          const ny = dy / dist;
          a.relX -= nx * push;
          a.relY -= ny * push;
          b.relX += nx * push;
          b.relY += ny * push;
        }
      }
    }

    g.vx *= 0.8;
    g.vy *= 0.8;

    for (let i = state.ledgeDrips.length - 1; i >= 0; i--) {
      const dr = state.ledgeDrips[i];
      if (dr.len < dr.maxLen) {
        dr.len += 0.35;
      } else {
        dr.alpha -= 0.0018;
      }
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

    // Emitir estado propio sincronizado a la sala (~10Hz cuando hubo cambios)
    if (state.syncDirty && now - state.lastSyncEmit > 95) {
      state.lastSyncEmit = now;
      state.syncDirty = false;
      socket.emit('glass:syncSelf', {
        vesselMode: state.vesselMode,
        rimBurned: state.rimBurned,
        tilted: wantTilt,
        iceCount: insideCubes.length,
        fernet: g.fernet,
        coca: g.coca,
        foam: g.foam,
        mix: g.mix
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
    ctx.roundRect(-half + 3.5, -half + 3.5, size * 0.36, size * 0.22, 3);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fill();

    ctx.restore();
  }

  function drawMaskingTapeLabel(name, isMine) {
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

  // Dibujar los vasos de los demás integrantes de la sala (máx. 9 compañeros)
  function drawPeerGlass(peer, now) {
    const scale = 0.84;
    const h = 148;
    const topW = 92;
    const botW = 68;
    const topY = -h * 0.5;
    const botY = h * 0.5;
    const isToasting = Date.now() < (peer.toastingUntil || 0);
    const liftY = isToasting ? -14 - Math.sin(now * 0.014) * 3 : 0;

    ctx.save();
    ctx.globalAlpha = 0.86;
    ctx.translate(peer.x, peer.y + liftY);
    ctx.scale(scale, scale);

    ctx.beginPath();
    ctx.ellipse(0, 3, botW * 0.55, 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fill();

    ctx.save();
    ctx.translate(0, -h * 0.5);
    const angle = isToasting ? 0.18 * Math.sin(now * 0.013) : peer.tilted ? 0.42 : 0;
    ctx.rotate(angle);

    const tracePeer = () => {
      ctx.beginPath();
      if (peer.vesselMode === 'viajero') {
        ctx.moveTo(-topW * 0.5, topY);
        ctx.bezierCurveTo(-topW * 0.52, -15, -botW * 0.55, 20, -botW * 0.5, botY - 10);
        ctx.quadraticCurveTo(0, botY + 3, botW * 0.5, botY - 10);
        ctx.bezierCurveTo(botW * 0.55, 20, topW * 0.52, -15, topW * 0.5, topY);
      } else {
        ctx.moveTo(-topW * 0.5, topY);
        ctx.lineTo(-botW * 0.5, botY - 8);
        ctx.quadraticCurveTo(-botW * 0.5, botY, -botW * 0.5 + 8, botY);
        ctx.lineTo(botW * 0.5 - 8, botY);
        ctx.quadraticCurveTo(botW * 0.5, botY, botW * 0.5, botY - 8);
        ctx.lineTo(topW * 0.5, topY);
      }
    };

    ctx.save();
    tracePeer();
    ctx.closePath();
    ctx.clip();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
    ctx.fillRect(-topW, topY, topW * 2, h + 8);

    const totalFill = Math.min(1, (peer.fernet || 0) + (peer.coca || 0));
    const usableH = h - 12;
    const surfaceY = botY - totalFill * usableH - 6;

    for (let i = 0; i < (peer.iceCount || 0); i++) {
      const cx = (i % 2 === 0 ? -1 : 1) * (12 + (i % 3) * 3);
      const stackY = botY - 16 - Math.floor(i / 2) * 16;
      const floatY = surfaceY + 12 + Math.floor(i / 2) * 7;
      drawRoundedCube(cx, totalFill > 0.14 ? Math.min(stackY, floatY) : stackY, 20, i % 2 ? -0.16 : 0.15, 0.88);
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
    ctx.restore();

    tracePeer();
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.26)';
    ctx.lineWidth = 2;
    ctx.stroke();

    drawMaskingTapeLabel(peer.name, false);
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

    if (!ib.grabbedOnce) {
      ctx.fillStyle = 'rgba(217, 119, 87, 0.95)';
      ctx.font = '500 11px Inter, sans-serif';
      ctx.fillText('↓ Arrastrá', 0, -76);
    }

    ctx.restore();
  }

  function drawLighter() {
    if (state.vesselMode !== 'viajero') return;
    const l = state.lighter;
    ctx.save();
    ctx.translate(l.x, l.y);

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

    if (l.lit) {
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
    } else if (!state.rimBurned) {
      ctx.fillStyle = '#9ecaff';
      ctx.font = '500 10px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🔥 Quemar', 0, -64);
    }

    ctx.restore();
  }

  function traceVesselPath(g) {
    const topHalf = g.topW * 0.5;
    const botHalf = g.bottomW * 0.5;
    const topY = -g.height * 0.5;
    const botY = g.height * 0.5;

    ctx.beginPath();
    if (state.vesselMode === 'glass') {
      ctx.moveTo(-topHalf, topY);
      ctx.lineTo(-botHalf, botY - 8);
      ctx.quadraticCurveTo(-botHalf, botY, -botHalf + 8, botY);
      ctx.lineTo(botHalf - 8, botY);
      ctx.quadraticCurveTo(botHalf, botY, botHalf, botY - 8);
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
    const isToasting = Date.now() < state.toastingUntil;
    const liftY = isToasting ? -14 - Math.sin(now * 0.014) * 3 : 0;

    // Sombra suave bajo la base de tu vaso donde sea que lo hayas movido
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(g.x, g.y + 3, g.bottomW * 0.55, 6.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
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
      state.vesselMode === 'viajero'
        ? 'rgba(195, 232, 245, 0.08)'
        : 'rgba(255, 255, 255, 0.055)';
    ctx.fillRect(-g.topW, topY, g.topW * 2, g.height + 10);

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

    ctx.restore();

    traceVesselPath(g);
    ctx.lineWidth = state.vesselMode === 'viajero' ? 1.8 : 2.4;
    ctx.strokeStyle =
      state.vesselMode === 'viajero'
        ? 'rgba(190, 232, 250, 0.52)'
        : 'rgba(255, 252, 244, 0.48)';
    ctx.stroke();

    if (state.vesselMode === 'glass') {
      ctx.beginPath();
      ctx.roundRect(-g.bottomW * 0.47, botY - 8, g.bottomW * 0.94, 7, 3);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.fill();
    } else {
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
    ctx.moveTo(-g.topW * 0.37, topY + 12);
    ctx.lineTo(-g.bottomW * 0.35, botY - 16);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Etiqueta con el nombre en tu vaso
    drawMaskingTapeLabel(state.myName, true);

    const holdingBottle = state.pointer.dragging && state.pointer.dragging.kind === 'bottle';
    if (holdingBottle) {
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

  function drawFernetBottle(b) {
    const pivotX = b.x;
    const pivotY = b.y - b.h * 0.52;
    const isHeld =
      state.pointer.dragging &&
      state.pointer.dragging.kind === 'bottle' &&
      state.pointer.dragging.ref === b;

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
    ctx.beginPath();
    ctx.moveTo(-11, topY + 88);
    ctx.lineTo(11, topY + 88);
    ctx.lineTo(0, topY + 94);
    ctx.closePath();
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

    ctx.beginPath();
    ctx.moveTo(-16, topY + 74);
    ctx.lineTo(-16, botY - 12);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.restore();
  }

  function drawCocaBottle(b) {
    const pivotX = b.x;
    const pivotY = b.y - b.h * 0.52;
    const isHeld =
      state.pointer.dragging &&
      state.pointer.dragging.kind === 'bottle' &&
      state.pointer.dragging.ref === b;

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
    const lblGrad = ctx.createLinearGradient(-22, 0, 22, 0);
    lblGrad.addColorStop(0, '#b31e14');
    lblGrad.addColorStop(0.5, '#e23225');
    lblGrad.addColorStop(1, '#a91b12');
    ctx.fillStyle = lblGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-21, topY + 99);
    ctx.bezierCurveTo(-8, topY + 93, 8, topY + 104, 21, topY + 96);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic 700 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Coca', 0, topY + 91);

    ctx.fillStyle = 'rgba(215, 242, 255, 0.55)';
    [
      [-12, topY + 58, 1.7],
      [9, topY + 63, 1.4],
      [-14, topY + 120, 1.8],
      [11, topY + 126, 1.5],
      [2, topY + 140, 1.4]
    ].forEach(([dx, dy, r]) => {
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.beginPath();
    ctx.moveTo(-16, topY + 64);
    ctx.lineTo(-15, botY - 14);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.restore();
  }

  function drawStreamsAndDrips() {
    state.streamDrops.forEach((d) => {
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fillStyle = d.kind === 'fernet' ? '#3a1808' : '#65210e';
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
    ctx.fillRect(20, LEDGE_Y - 5, W - 40, 10);

    drawIceBucket();

    // Dibujar los vasos de los demás integrantes de la sala ordenados por altura Y
    const sortedPeers = Array.from(state.peers.values()).sort((a, b) => a.y - b.y);
    sortedPeers.forEach((peer) => drawPeerGlass(peer, now));

    drawLighter();
    drawGlassAndContents(now);
    drawStreamsAndDrips();

    state.iceCubes.forEach((c) => {
      if (!c.inGlass) {
        drawRoundedCube(c.x, c.y, c.size, c.rot, c.alpha);
      }
    });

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

  // ---------- Fondo ambiente ----------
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

  // ---------- Rockola de Leo Mattioli sacada de YouTube ----------
  const CLIENT_FALLBACK_TRACKS = [
    {
      videoId: 'b_69rNlGYJQ',
      title: 'Leo Mattioli - Le Pido a Dios',
      channel: 'CumbiaTube Oficial',
      duration: '3:52',
      quote: '«Le pido a Dios que me dé fuerzas para olvidarte...»',
      thumbnail: 'https://i.ytimg.com/vi/b_69rNlGYJQ/hqdefault.jpg'
    },
    {
      videoId: 'P17y7B6_xfg',
      title: 'Leo Mattioli - Y Vete Ya',
      channel: 'Leo Mattioli Oficial',
      duration: '3:48',
      quote: '«Y vete ya por favor, que no quiero verte llorar...»',
      thumbnail: 'https://i.ytimg.com/vi/P17y7B6_xfg/hqdefault.jpg'
    },
    {
      videoId: 'B7dCneQ-IYU',
      title: 'Leo Mattioli - Ángel (En Vivo Teatro Gran Rex)',
      channel: 'Leo Mattioli',
      duration: '4:15',
      quote: '«¡Y dice el León Santafesino, con sentimiento!»',
      thumbnail: 'https://i.ytimg.com/vi/B7dCneQ-IYU/hqdefault.jpg'
    },
    {
      videoId: 'UtCdFv8xkgA',
      title: 'Leo Mattioli - Para Qué Tomás',
      channel: 'Cumbia Santafesina',
      duration: '3:36',
      quote: '«¿Para qué tomás si sabés cómo te ponés?»',
      thumbnail: 'https://i.ytimg.com/vi/UtCdFv8xkgA/hqdefault.jpg'
    },
    {
      videoId: 'RYREEpwPbu0',
      title: 'Leo Mattioli - En Directo Piel con Piel (Los Secretos de Mi Almohada)',
      channel: 'Leo Mattioli Vivo',
      duration: '4:28',
      quote: '«Los secretos de mi almohada saben cuánto te lloré...»',
      thumbnail: 'https://i.ytimg.com/vi/RYREEpwPbu0/hqdefault.jpg'
    },
    {
      videoId: 'lUUAEuR1E7Q',
      title: 'Lo Mejor del León - Leo Mattioli Enganchados Vol. 1',
      channel: 'Clásicos de la Cumbia',
      duration: '28:14',
      quote: '«Enganchados para que alcance para tres fernets seguidos...»',
      thumbnail: 'https://i.ytimg.com/vi/lUUAEuR1E7Q/hqdefault.jpg'
    }
  ];

  let tracks = [];
  let currentTrackIndex = 0;
  let ytPlayer = null;
  let ytReady = false;
  let pendingAutoplay = false;
  const failedVideoIds = new Set();

  function extractYouTubeId(input) {
    const m = input.match(/(?:youtube\.com\/(?:watch\?.*v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    if (m) return m[1];
    if (/^[a-zA-Z0-9_-]{11}$/.test(input.trim())) return input.trim();
    return null;
  }

  function renderPlaylist() {
    if (!tracks.length) {
      trackListEl.innerHTML = '<div class="loading-tracks">No se encontraron videos. Probá otra búsqueda.</div>';
      return;
    }

    trackListEl.innerHTML = '';
    tracks.forEach((tr, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `track-item${idx === currentTrackIndex ? ' active' : ''}`;
      btn.innerHTML = `
        <img class="track-thumb" src="${escapeHtml(tr.thumbnail || `https://i.ytimg.com/vi/${tr.videoId}/hqdefault.jpg`)}" alt="" loading="lazy" />
        <div class="track-meta">
          <div class="track-title">${idx === currentTrackIndex && state.musicPlaying ? '▶ ' : ''}${escapeHtml(tr.title)}</div>
          <div class="track-sub">${escapeHtml(tr.channel || 'YouTube')}</div>
        </div>
        <span class="track-duration">${escapeHtml(tr.duration || '')}</span>
      `;
      btn.addEventListener('click', () => {
        selectAndPlayTrack(idx, true);
      });
      trackListEl.appendChild(btn);
    });
  }

  function updateNowPlayingUI() {
    const tr = tracks[currentTrackIndex];
    if (!tr) return;
    nowPlayingTitle.textContent = tr.title;
    nowPlayingChannel.textContent = `${tr.channel || 'YouTube'} · ID: ${tr.videoId}`;
    btnOpenYoutube.href = `https://www.youtube.com/watch?v=${encodeURIComponent(tr.videoId)}`;
    if (tr.quote) {
      floatingQuote.textContent = tr.quote;
    }
    renderPlaylist();
  }

  function setPlayingUI(isPlaying) {
    state.musicPlaying = isPlaying;
    eqBars.classList.toggle('paused', !isPlaying);
    nowPlayingLabel.textContent = isPlaying ? 'SONANDO AHORA EN LA BARRA' : 'EN PAUSA';
    btnPlayPause.textContent = isPlaying ? '⏸ Pausa' : '▶ Play';
    if (isPlaying) playerOverlayHint.classList.add('hidden');
    renderPlaylist();
  }

  function selectAndPlayTrack(index, autoplay = true) {
    if (!tracks.length) return;
    currentTrackIndex = ((index % tracks.length) + tracks.length) % tracks.length;
    const tr = tracks[currentTrackIndex];
    updateNowPlayingUI();

    if (ytReady && ytPlayer && typeof ytPlayer.loadVideoById === 'function') {
      playerOverlayHint.classList.add('hidden');
      if (autoplay) {
        ytPlayer.loadVideoById(tr.videoId);
      } else {
        ytPlayer.cueVideoById(tr.videoId);
      }
    } else {
      pendingAutoplay = autoplay;
    }
  }

  async function recoverBlockedVideo(badTrack, idx) {
    failedVideoIds.add(badTrack.videoId);
    nowPlayingLabel.textContent = 'BUSCANDO VERSIÓN ALTERNATIVA EN YOUTUBE...';
    try {
      const cleanQuery = `${badTrack.title} letra en vivo`;
      const excludeParam = Array.from(failedVideoIds).join(',');
      const res = await fetch(
        `/api/search?q=${encodeURIComponent(cleanQuery)}&exclude=${encodeURIComponent(excludeParam)}`
      );
      if (res.ok) {
        const data = await res.json();
        const replacement = (data.tracks || []).find((t) => !failedVideoIds.has(t.videoId));
        if (replacement) {
          tracks[idx] = { ...replacement, quote: badTrack.quote };
          if (currentTrackIndex === idx) {
            selectAndPlayTrack(idx, true);
          }
          return;
        }
      }
    } catch {
      // Siguiente pista si falla
    }
    if (tracks.length > 1) {
      selectAndPlayTrack((idx + 1) % tracks.length, true);
    }
  }

  function initYouTubePlayer() {
    if (ytPlayer || !window.YT || !window.YT.Player) return;
    const initialId = tracks[0] ? tracks[0].videoId : CLIENT_FALLBACK_TRACKS[0].videoId;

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
          if (tracks[currentTrackIndex]) {
            if (pendingAutoplay) {
              playerOverlayHint.classList.add('hidden');
              ytPlayer.loadVideoById(tracks[currentTrackIndex].videoId);
            } else {
              ytPlayer.cueVideoById(tracks[currentTrackIndex].videoId);
            }
          }
        },
        onStateChange: (ev) => {
          if (ev.data === window.YT.PlayerState.PLAYING) {
            setPlayingUI(true);
          } else if (ev.data === window.YT.PlayerState.PAUSED) {
            setPlayingUI(false);
          } else if (ev.data === window.YT.PlayerState.ENDED) {
            selectAndPlayTrack(currentTrackIndex + 1, true);
          }
        },
        onError: (ev) => {
          const bad = tracks[currentTrackIndex];
          if (bad && [100, 101, 150, 153].includes(Number(ev.data))) {
            recoverBlockedVideo(bad, currentTrackIndex);
          }
        }
      }
    });
  }

  window.onYouTubeIframeAPIReady = () => {
    initYouTubePlayer();
  };

  if (window.YT && window.YT.Player) {
    initYouTubePlayer();
  }

  async function loadInitialTracks() {
    try {
      const res = await fetch('/api/tracks');
      if (!res.ok) throw new Error('HTTP error');
      const data = await res.json();
      tracks = data.tracks && data.tracks.length ? data.tracks : CLIENT_FALLBACK_TRACKS;
      ytSourceBadge.textContent =
        data.source && data.source.startsWith('youtube')
          ? `● Extraído en vivo de YouTube (${tracks.length} temas)`
          : `● Clásicos de YouTube (${tracks.length} temas)`;
    } catch {
      tracks = CLIENT_FALLBACK_TRACKS;
      ytSourceBadge.textContent = `● Clásicos verificados de YouTube (${tracks.length} temas)`;
    }

    currentTrackIndex = 0;
    updateNowPlayingUI();
    if (ytReady && ytPlayer) {
      ytPlayer.cueVideoById(tracks[0].videoId);
    } else {
      initYouTubePlayer();
    }
  }

  loadInitialTracks();

  btnPlayPause.addEventListener('click', () => {
    playerOverlayHint.classList.add('hidden');
    if (!ytReady || !ytPlayer) {
      pendingAutoplay = true;
      initYouTubePlayer();
      return;
    }
    const st = ytPlayer.getPlayerState ? ytPlayer.getPlayerState() : -1;
    if (st === window.YT.PlayerState.PLAYING) {
      ytPlayer.pauseVideo();
    } else if (st === window.YT.PlayerState.CUED || st === -1 || st === 5) {
      ytPlayer.loadVideoById(tracks[currentTrackIndex].videoId);
    } else {
      ytPlayer.playVideo();
    }
  });

  btnPrevTrack.addEventListener('click', () => selectAndPlayTrack(currentTrackIndex - 1, true));
  btnNextTrack.addEventListener('click', () => selectAndPlayTrack(currentTrackIndex + 1, true));
  btnShuffle.addEventListener('click', () => {
    if (tracks.length <= 1) return;
    let rnd = currentTrackIndex;
    while (rnd === currentTrackIndex) {
      rnd = Math.floor(Math.random() * tracks.length);
    }
    selectAndPlayTrack(rnd, true);
  });

  ytSearchForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const raw = ytSearchInput.value.trim();
    if (!raw) return;

    const directId = extractYouTubeId(raw);
    if (directId) {
      const customTrack = {
        videoId: directId,
        title: `Video de YouTube (${directId})`,
        channel: 'Agregado por link',
        duration: 'YT',
        quote: '«¡Subile el volumen que este tema pide otro fernet!»',
        thumbnail: `https://i.ytimg.com/vi/${directId}/hqdefault.jpg`
      };
      tracks.unshift(customTrack);
      ytSearchInput.value = '';
      selectAndPlayTrack(0, true);
      return;
    }

    ytSourceBadge.textContent = '● Buscando en YouTube...';
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(raw)}`);
      const data = await res.json();
      if (data.tracks && data.tracks.length) {
        tracks = data.tracks;
        ytSourceBadge.textContent = `● Resultados de YouTube (${tracks.length} temas)`;
        selectAndPlayTrack(0, true);
      } else {
        ytSourceBadge.textContent = '● Sin resultados nuevos en YouTube';
      }
    } catch {
      ytSourceBadge.textContent = '● Error buscando en YouTube';
    }
  });
})();
