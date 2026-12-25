/* ==========================================================================
   Barra Fernetera Multijugador (Socket.IO) — "Jay les desea felices fiestas"
   - Cada jugador puede servirse en SU propio vaso cuando quiera (física 60fps como v1)
   - Cada jugador puede mover SU vaso libremente por todos lados (2D) cuando quiera
   - Ingreso automático sin nombre obligatorio a Sala General (general-1 -> general-2...)
   - Botón para cambiar nombre y salas públicas o privadas con contraseña
   ========================================================================== */

(() => {
  'use strict';

  // ---------- Elementos DOM ----------
  const ambientCanvas = document.getElementById('ambientCanvas');
  const ambientCtx = ambientCanvas.getContext('2d');
  const canvas = document.getElementById('fernetCanvas');
  const ctx = canvas.getContext('2d');

  const joinModal = document.getElementById('joinModal');
  const modalTitle = document.getElementById('modalTitle');
  const modalSubtitle = document.getElementById('modalSubtitle');
  const btnCloseModal = document.getElementById('btnCloseModal');
  const btnCancelModal = document.getElementById('btnCancelModal');
  const joinForm = document.getElementById('joinForm');
  const inputPlayerName = document.getElementById('inputPlayerName');
  const btnSaveNameOnly = document.getElementById('btnSaveNameOnly');
  const btnQuickGeneral = document.getElementById('btnQuickGeneral');
  const inputRoomId = document.getElementById('inputRoomId');
  const privateToggleWrap = document.getElementById('privateToggleWrap');
  const chkPrivateRoom = document.getElementById('chkPrivateRoom');
  const passwordFieldWrap = document.getElementById('passwordFieldWrap');
  const passwordFieldLabel = document.getElementById('passwordFieldLabel');
  const inputRoomPassword = document.getElementById('inputRoomPassword');
  const activeRoomsList = document.getElementById('activeRoomsList');
  const joinError = document.getElementById('joinError');

  const roomBadge = document.getElementById('roomBadge');
  const serversBadge = document.getElementById('serversBadge');
  const btnInviteLink = document.getElementById('btnInviteLink');
  const btnChangeRoom = document.getElementById('btnChangeRoom');
  const btnSoundToggle = document.getElementById('btnSoundToggle');

  const roleInstruction = document.getElementById('roleInstruction');
  const liveToastFeed = document.getElementById('liveToastFeed');

  const myRoleTag = document.getElementById('myRoleTag');
  const myRatioText = document.getElementById('myRatioText');
  const myVerdictText = document.getElementById('myVerdictText');

  const btnDrink = document.getElementById('btnDrink');
  const btnToast = document.getElementById('btnToast');
  const btnTiltMyGlass = document.getElementById('btnTiltMyGlass');
  const btnToggleVessel = document.getElementById('btnToggleVessel');
  const btnAskServe = document.getElementById('btnAskServe');
  const btnPassServer = document.getElementById('btnPassServer');
  const btnEmptyGlass = document.getElementById('btnEmptyGlass');

  const ytAddForm = document.getElementById('ytAddForm');
  const ytUrlInput = document.getElementById('ytUrlInput');
  const trackListEl = document.getElementById('trackList');
  const playerOverlayHint = document.getElementById('playerOverlayHint');
  const eqBars = document.getElementById('eqBars');
  const nowPlayingLabel = document.getElementById('nowPlayingLabel');
  const nowPlayingTitle = document.getElementById('nowPlayingTitle');
  const nowPlayingMeta = document.getElementById('nowPlayingMeta');
  const btnPrevTrack = document.getElementById('btnPrevTrack');
  const btnPlayPause = document.getElementById('btnPlayPause');
  const btnNextTrack = document.getElementById('btnNextTrack');
  const btnMuteLocal = document.getElementById('btnMuteLocal');
  const btnOpenYoutube = document.getElementById('btnOpenYoutube');

  // ---------- Dimensiones lógicas del Canvas ----------
  const W = 980;
  const H = 400;
  const BAR_SURFACE_Y = 348;

  function setupHiDPICanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPICanvas();
  window.addEventListener('resize', setupHiDPICanvas);

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------- Sonidos Sintetizados Web Audio ----------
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

    playClink(intensity = 0.65) {
      const now = performance.now();
      if (now - this.lastClink < 55) return;
      this.lastClink = now;

      const ac = this.ensure();
      if (!ac) return;
      const t = ac.currentTime;
      [1760 + Math.random() * 240, 2720 + Math.random() * 340].forEach((f, idx) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.96, t + 0.12);
        gain.gain.setValueAtTime(Math.min(0.18, 0.085 * intensity), t);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + (idx === 0 ? 0.14 : 0.08));
        osc.connect(gain).connect(ac.destination);
        osc.start(t);
        osc.stop(t + 0.15);
      });
    }

    playPop() {
      const ac = this.ensure();
      if (!ac) return;
      const t = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(290, t);
      osc.frequency.exponentialRampToValueAtTime(640, t + 0.055);
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(gain).connect(ac.destination);
      osc.start(t);
      osc.stop(t + 0.075);
    }

    playToastCheer() {
      this.playClink(1.0);
      setTimeout(() => this.playClink(0.85), 95);
    }

    playLighter() {
      const ac = this.ensure();
      if (!ac) return;
      const t = ac.currentTime;
      const len = Math.floor(ac.sampleRate * 0.08);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
      }
      const src = ac.createBufferSource();
      src.buffer = buf;
      const filter = ac.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 1900;
      const gain = ac.createGain();
      gain.gain.value = 0.15;
      src.connect(filter).connect(gain).connect(ac.destination);
      src.start(t);
    }

    playDrink() {
      const ac = this.ensure();
      if (!ac) return;
      const t = ac.currentTime;
      [0, 0.17].forEach((off) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(215, t + off);
        osc.frequency.exponentialRampToValueAtTime(118, t + off + 0.13);
        gain.gain.setValueAtTime(0.12, t + off);
        gain.gain.exponentialRampToValueAtTime(0.001, t + off + 0.15);
        osc.connect(gain).connect(ac.destination);
        osc.start(t + off);
        osc.stop(t + off + 0.16);
      });
    }

    setPouring(kind) {
      if (!this.enabled || !kind) {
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
        filter.Q.value = 1.7;

        const gain = ac.createGain();
        gain.gain.value = 0.0001;

        src.connect(filter).connect(gain).connect(ac.destination);
        src.start();
        this.pourNode = src;
        this.pourFilter = filter;
        this.pourGain = gain;
      }

      const now = ac.currentTime;
      this.pourFilter.frequency.setTargetAtTime(
        kind === 'fernet' ? 520 + Math.sin(now * 16) * 80 : 1480,
        now,
        0.05
      );
      this.pourGain.gain.setTargetAtTime(kind === 'fernet' ? 0.055 : 0.065, now, 0.05);
    }
  }

  const sfx = new BarSoundFX();

  // ---------- Conexión Socket.IO y Estado Multijugador ----------
  const socket = window.io();

  let myId = null;
  let hasJoinedOnce = false;
  let knownRooms = [];
  let currentRoom = {
    id: 'general-1',
    isGeneral: true,
    isPrivate: false,
    maxPlayers: 15,
    serverCount: 1,
    players: []
  };

  // Estado físico y ondas por cada vaso
  const localGlassFX = new Map();
  const remoteCursors = new Map();

  // Estación de herramientas en la barra (todos pueden agarrarlas para servirse cuando quieran)
  const tools = {
    iceBucket: { x: 74, y: BAR_SURFACE_Y },
    lighter: { x: 786, y: BAR_SURFACE_Y, homeX: 786, homeY: BAR_SURFACE_Y, lit: false, burnProgress: 0 },
    fernet: {
      id: 'fernet',
      x: 852,
      y: BAR_SURFACE_Y,
      homeX: 852,
      homeY: BAR_SURFACE_Y,
      w: 50,
      h: 156,
      angle: 0,
      targetAngle: 0,
      pouring: false
    },
    coca: {
      id: 'coca',
      x: 926,
      y: BAR_SURFACE_Y,
      homeX: 926,
      homeY: BAR_SURFACE_Y,
      w: 54,
      h: 162,
      angle: 0,
      targetAngle: 0,
      pouring: false
    }
  };

  // Hielos sueltos (en mano, cayendo o patinando por la barra como en la v1)
  const looseIce = []; // { x, y, vx, vy, size, rot, vrot, alpha, localAuth }
  const streamDrops = []; // { x, y, vx, vy, r, kind, targetId, localAuth }
  const foamBubbles = []; // burbujitas efervescentes en tu vaso
  const sparkles = [];
  const barDrips = [];

  const pointer = {
    x: 0,
    y: 0,
    prevX: 0,
    prevY: 0,
    down: false,
    rightDown: false,
    autoTiltSelf: false,
    dragging: null, // { kind: 'glass'|'bottle'|'ice'|'lighter', ref, offsetX, offsetY }
    aimedGlassId: null,
    selfDirty: false,
    lastSelfSyncEmit: 0,
    lastRemotePourEmit: 0,
    lastGlassMoveEmit: 0,
    lastCursorEmit: 0,
    lastClinkBump: 0
  };

  // ---------- Modal Opcional de Nombre / Salas / Contraseña ----------
  const urlParams = new URLSearchParams(window.location.search);
  const urlRoomParam = (urlParams.get('sala') || '').trim();

  function isGeneralSlug(slug) {
    const clean = String(slug || '').trim().toLowerCase();
    return !clean || clean === 'general' || /^general-\d+$/.test(clean);
  }

  function updateModalPrivacyControls() {
    const slug = inputRoomId.value.trim().toLowerCase();
    const existing = knownRooms.find((r) => r.id === slug);

    if (isGeneralSlug(slug)) {
      chkPrivateRoom.checked = false;
      chkPrivateRoom.disabled = true;
      privateToggleWrap.classList.add('disabled');
      passwordFieldWrap.classList.add('hidden');
      return;
    }

    if (existing && existing.count > 0) {
      chkPrivateRoom.checked = Boolean(existing.isPrivate);
      chkPrivateRoom.disabled = true;
      privateToggleWrap.classList.add('disabled');
      if (existing.isPrivate) {
        passwordFieldLabel.textContent = `🔑 Contraseña para entrar a #${existing.id}`;
        passwordFieldWrap.classList.remove('hidden');
      } else {
        passwordFieldWrap.classList.add('hidden');
      }
      return;
    }

    chkPrivateRoom.disabled = false;
    privateToggleWrap.classList.remove('disabled');
    if (chkPrivateRoom.checked) {
      passwordFieldLabel.textContent = '🔑 Elegí una contraseña para tu nueva sala privada';
      passwordFieldWrap.classList.remove('hidden');
    } else {
      passwordFieldWrap.classList.add('hidden');
    }
  }

  inputRoomId.addEventListener('input', updateModalPrivacyControls);
  chkPrivateRoom.addEventListener('change', () => {
    updateModalPrivacyControls();
    if (chkPrivateRoom.checked) inputRoomPassword.focus();
  });

  function renderActiveRoomsChips(list) {
    knownRooms = list || [];
    activeRoomsList.innerHTML = '';

    knownRooms.forEach((r) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `room-chip-btn${r.id === inputRoomId.value.trim() ? ' selected' : ''}`;
      const icon = r.isPrivate ? '🔒' : r.isGeneral ? '🌐' : '🔓';
      chip.textContent = `${icon} #${r.id} (${r.count}/${r.max})`;
      chip.addEventListener('click', () => {
        inputRoomId.value = r.id;
        joinError.classList.add('hidden');
        updateModalPrivacyControls();
        renderActiveRoomsChips(knownRooms);
        if (r.isPrivate) inputRoomPassword.focus();
      });
      activeRoomsList.appendChild(chip);
    });

    updateModalPrivacyControls();
  }

  socket.on('lobby:rooms', renderActiveRoomsChips);

  function openRoomModal(options = {}) {
    const me = getMe();
    const savedCustomName = localStorage.getItem('fernet_player_name') || '';
    inputPlayerName.value = savedCustomName || (me && !/^Invitado \d+$/i.test(me.name) ? me.name : '');
    inputRoomId.value = options.roomId || currentRoom.id || 'general-1';
    inputRoomPassword.value = '';

    if (options.passwordPrompt) {
      modalTitle.textContent = `🔒 Sala Privada #${options.roomId}`;
      modalSubtitle.textContent = 'Esta sala tiene contraseña. Ingresala para entrar o cancelá para ir a Sala General.';
      chkPrivateRoom.checked = true;
      chkPrivateRoom.disabled = true;
      privateToggleWrap.classList.add('disabled');
      passwordFieldLabel.textContent = `🔑 Contraseña de #${options.roomId}`;
      passwordFieldWrap.classList.remove('hidden');
    } else {
      modalTitle.textContent = 'Nombre y Salas';
      modalSubtitle.textContent =
        'El nombre es opcional. Podés cambiar solo tu nombre, pasarte a otra sala o crear una sala privada con contraseña.';
      updateModalPrivacyControls();
    }

    if (options.errorMsg) {
      joinError.textContent = options.errorMsg;
      joinError.classList.remove('hidden');
    } else {
      joinError.classList.add('hidden');
    }

    joinModal.classList.remove('hidden');
    if (options.passwordPrompt) inputRoomPassword.focus();
    else inputPlayerName.focus();
  }

  function closeRoomModal() {
    joinModal.classList.add('hidden');
    joinError.classList.add('hidden');
    if (!hasJoinedOnce) {
      joinRoomRequest({ autoGeneral: true });
    }
  }

  btnChangeRoom.addEventListener('click', () => openRoomModal());
  btnCloseModal.addEventListener('click', closeRoomModal);
  btnCancelModal.addEventListener('click', closeRoomModal);
  joinModal.addEventListener('click', (e) => {
    if (e.target === joinModal) closeRoomModal();
  });

  function joinRoomRequest({ autoGeneral = false, roomId = '', playerName = null, isPrivate = false, password = '' }) {
    const savedName =
      playerName !== null ? playerName.trim() : (localStorage.getItem('fernet_player_name') || '').trim();

    if (playerName !== null) {
      if (savedName) localStorage.setItem('fernet_player_name', savedName);
      else localStorage.removeItem('fernet_player_name');
    }

    socket.emit(
      'room:join',
      {
        autoGeneral,
        roomId,
        playerName: savedName,
        isPrivate,
        password
      },
      (res) => {
        if (!res || !res.ok) {
          if (res && res.requiresPassword) {
            openRoomModal({
              roomId: res.roomId || roomId,
              passwordPrompt: true,
              errorMsg: res.error
            });
            return;
          }
          openRoomModal({
            roomId: roomId || currentRoom.id,
            errorMsg: (res && res.error) || 'No se pudo entrar a la sala.'
          });
          return;
        }

        hasJoinedOnce = true;
        myId = res.meId;
        joinModal.classList.add('hidden');
        joinError.classList.add('hidden');

        applyRoomState(res.room, true);
        syncJukeboxFromServer(res.room.jukebox, true);

        if (res.overflowedFromGeneral) {
          liveToastFeed.textContent = `🍻 La sala general anterior estaba llena (15/15) — entraste automáticamente a #${res.room.id}.`;
        }

        const nextUrl = res.room.isGeneral
          ? window.location.pathname
          : `${window.location.pathname}?sala=${encodeURIComponent(res.room.id)}`;
        window.history.replaceState(null, '', nextUrl);
      }
    );
  }

  btnSaveNameOnly.addEventListener('click', () => {
    const newName = inputPlayerName.value.trim();
    if (newName) localStorage.setItem('fernet_player_name', newName);
    else localStorage.removeItem('fernet_player_name');

    if (!hasJoinedOnce) {
      joinRoomRequest({ autoGeneral: true, playerName: newName });
      return;
    }

    socket.emit('player:setName', { playerName: newName }, (res) => {
      if (res && res.ok) joinModal.classList.add('hidden');
    });
  });

  btnQuickGeneral.addEventListener('click', () => {
    sfx.ensure();
    joinRoomRequest({ autoGeneral: true, playerName: inputPlayerName.value });
  });

  joinForm.addEventListener('submit', (e) => {
    e.preventDefault();
    sfx.ensure();

    const targetSlug = inputRoomId.value.trim();
    const wantPrivate = !chkPrivateRoom.disabled && chkPrivateRoom.checked;
    const pw = inputRoomPassword.value.trim();

    if (wantPrivate && !pw) {
      joinError.textContent = '🔑 Escribí una contraseña para crear tu sala privada.';
      joinError.classList.remove('hidden');
      inputRoomPassword.focus();
      return;
    }

    if (hasJoinedOnce && targetSlug === currentRoom.id && !pw) {
      btnSaveNameOnly.click();
      return;
    }

    joinRoomRequest({
      autoGeneral: !targetSlug || targetSlug.toLowerCase() === 'general',
      roomId: targetSlug,
      playerName: inputPlayerName.value,
      isPrivate: wantPrivate,
      password: pw
    });
  });

  socket.on('connect', () => {
    if (!hasJoinedOnce) {
      if (urlRoomParam) joinRoomRequest({ autoGeneral: false, roomId: urlRoomParam });
      else joinRoomRequest({ autoGeneral: true });
    } else {
      joinRoomRequest({ autoGeneral: currentRoom.isGeneral, roomId: currentRoom.id });
    }
  });

  btnInviteLink.addEventListener('click', async () => {
    const shareUrl = `${window.location.origin}/?sala=${encodeURIComponent(currentRoom.id)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      btnInviteLink.textContent = currentRoom.isPrivate
        ? '✅ ¡Link copiado (pasales la clave)!'
        : '✅ ¡Link copiado!';
      setTimeout(() => {
        btnInviteLink.textContent = '🔗 Copiar link de sala';
      }, 2400);
    } catch {
      window.prompt('Copiá este link para invitar amigos a tu sala:', shareUrl);
    }
  });

  btnSoundToggle.addEventListener('click', () => {
    sfx.enabled = !sfx.enabled;
    btnSoundToggle.classList.toggle('active', sfx.enabled);
    btnSoundToggle.textContent = sfx.enabled ? '🔊 Sonidos barra' : '🔇 Barra silenciada';
    if (!sfx.enabled) sfx.setPouring(null);
  });

  // ---------- Gestión de Vasos y Posiciones Libres 2D ----------
  function getMe() {
    return currentRoom.players.find((p) => p.id === myId) || null;
  }

  function ensureGlassFX(p) {
    const id = typeof p === 'string' ? p : p.id;
    if (!localGlassFX.has(id)) {
      const initX = typeof p === 'object' && p.nx ? p.nx * W : W * 0.45;
      const initY = typeof p === 'object' && p.ny ? p.ny * H : BAR_SURFACE_Y;
      localGlassFX.set(id, {
        x: initX,
        y: initY,
        targetX: initX,
        targetY: initY,
        vx: 0,
        vy: 0,
        scale: 0.96,
        angle: 0,
        waveCols: new Array(17).fill(0),
        waveVels: new Array(17).fill(0),
        drinkAnim: 0,
        tippingAnim: 0
      });
    }
    return localGlassFX.get(id);
  }

  function sloshGlass(id, impulse) {
    const fx = localGlassFX.get(id);
    if (!fx) return;
    const mid = Math.floor(fx.waveVels.length / 2);
    for (let i = 0; i < fx.waveVels.length; i++) {
      const offset = (i - mid) / mid;
      fx.waveVels[i] += impulse * offset * 1.45;
    }
  }

  function applyRoomState(roomSnap, initialJoin = false) {
    const prevMe = getMe();
    currentRoom = roomSnap;

    const activeIds = new Set(roomSnap.players.map((p) => p.id));
    for (const id of localGlassFX.keys()) {
      if (!activeIds.has(id)) localGlassFX.delete(id);
    }

    const scale = roomSnap.players.length <= 5 ? 0.98 : roomSnap.players.length <= 10 ? 0.86 : 0.76;

    roomSnap.players.forEach((p) => {
      const fx = ensureGlassFX(p);
      fx.scale = p.id === myId ? Math.max(0.88, scale) : scale;
      const isDraggingMine =
        p.id === myId && pointer.dragging && pointer.dragging.kind === 'glass';

      if (!isDraggingMine) {
        fx.targetX = p.nx * W;
        fx.targetY = p.ny * H;
        if (initialJoin) {
          fx.x = fx.targetX;
          fx.y = fx.targetY;
        }
      }

      // Conservar nivel local si justo estamos sirviéndonos nosotros mismos en este frame
      if (p.id === myId && prevMe && pointer.selfDirty) {
        p.fernet = prevMe.fernet;
        p.coca = prevMe.coca;
        p.foam = prevMe.foam;
        p.mix = prevMe.mix;
        p.iceCount = prevMe.iceCount;
      }
    });

    updateRoomHUD();
  }

  socket.on('room:state', (roomSnap) => applyRoomState(roomSnap, false));

  socket.on('glass:moved', ({ id, nx, ny }) => {
    if (id === myId) return;
    const p = currentRoom.players.find((pl) => pl.id === id);
    if (p) {
      p.nx = nx;
      p.ny = ny;
    }
    const fx = ensureGlassFX(id);
    const dx = nx * W - fx.targetX;
    fx.targetX = nx * W;
    fx.targetY = ny * H;
    sloshGlass(id, dx * 0.08);
  });

  socket.on('room:glassUpdate', ({ glass, fx }) => {
    // Si es una actualización remota de nuestro propio vaso mientras estamos sirviendo localmente, no pisar
    if (glass.id === myId && fx === 'sync') return;

    const idx = currentRoom.players.findIndex((p) => p.id === glass.id);
    if (idx !== -1) {
      // Conservar posición actual
      glass.nx = currentRoom.players[idx].nx;
      glass.ny = currentRoom.players[idx].ny;
      currentRoom.players[idx] = glass;
    }
    const gfx = ensureGlassFX(glass);
    sloshGlass(glass.id, 0.85);

    if (fx === 'ice') {
      sfx.playClink(0.8);
      spawnSparklesAt(gfx.x, gfx.y - 80 * gfx.scale, '#bde8ff', 6);
    } else if (fx === 'drink') {
      gfx.drinkAnim = 1;
      if (glass.id === myId) sfx.playDrink();
    } else if (fx === 'reset') {
      gfx.tippingAnim = 1;
      sfx.playClink(0.85);
    } else if (fx === 'toast') {
      sfx.playToastCheer();
      spawnSparklesAt(gfx.x, gfx.y - 125 * gfx.scale, '#ffd275', 10);
    } else if (fx === 'ask') {
      sfx.playClink(0.5);
    }
    updateRoomHUD();
  });

  socket.on('room:toast', ({ text }) => {
    if (text) liveToastFeed.textContent = text;
  });

  socket.on('bar:cursor', (payload) => {
    if (payload.actorId === myId) return;
    remoteCursors.set(payload.actorId, {
      actorName: payload.actorName,
      tool: payload.tool,
      x: payload.nx * W,
      y: payload.ny * H,
      angle: payload.angle,
      pouring: payload.pouring,
      targetId: payload.targetId,
      updatedAt: performance.now()
    });
  });

  socket.on('bar:cursorClear', ({ actorId }) => {
    remoteCursors.delete(actorId);
  });

  // ---------- HUD ----------
  function evaluateGlassVerdict(p) {
    const total = p.fernet + p.coca;
    if (total < 0.03) {
      if (p.vesselMode === 'viajero' && !p.rimBurned) return 'Pasale el encendedor azul al borde cortado 🔥';
      if (p.iceCount === 0) return 'Arrastrá hielos al vaso y mové tu vaso por donde quieras';
      return `Listo con ${p.iceCount} rolitos para el Fernet (30%)`;
    }
    const fPct = Math.round((p.fernet / total) * 100);
    if (p.iceCount === 0) return '⚠️ ¡Sin hielo no! Todavía estás a tiempo';
    if (p.coca < 0.03) {
      return p.fernet >= 0.24 && p.fernet <= 0.36
        ? '👌 Medida justa de Fernet (30%). ¡Mandale Coca inclinándolo!'
        : '🌿 Sirviendo Fernet...';
    }
    if (fPct >= 25 && fPct <= 35) return '🦁 ¡70/30 LEGENDARIO! Dos dedos de espuma, un elissir';
    if (fPct > 35 && fPct <= 52) return '🔥 50/50 Viajero Picante';
    if (fPct > 52) return '💀 Puro veneno — Poné "Llorarás más de diez veces"';
    return '🥤 Suavecito (80/20)';
  }

  function updateRoomHUD() {
    const players = currentRoom.players;
    const servers = players.filter((p) => p.isServer);

    const icon = currentRoom.isPrivate ? '🔒' : currentRoom.isGeneral ? '🌐' : '🔓';
    roomBadge.textContent = `${icon} Sala: #${currentRoom.id} (${players.length}/${currentRoom.maxPlayers})`;
    serversBadge.textContent = `🍾 ${servers.length === 1 ? 'Barman' : 'Barmans'} (${servers.length}): ${
      servers.map((s) => s.name).join(', ') || '—'
    }`;

    const me = getMe();
    if (!me) return;

    if (me.isServer) {
      roleInstruction.textContent =
        '🥃 Mové tu vaso libremente por todos lados y servite cuando quieras (además sos Barman: también podés servirle a otros vasos).';
      myRoleTag.textContent = `🍾 ${me.name} (Barman G${me.groupNumber})`;
    } else {
      roleInstruction.textContent =
        '🥃 Mové tu vaso por todos lados cuando quieras, arrastrate hielos y servite tu propio Fernet con Coca a gusto.';
      myRoleTag.textContent = `🥃 Vaso de ${me.name}`;
    }

    const total = me.fernet + me.coca;
    if (total < 0.025) {
      myRatioText.textContent = `🧊 ${me.iceCount} hielos · Vacío`;
    } else {
      const fPct = Math.round((me.fernet / total) * 100);
      myRatioText.textContent = `🧊 ${me.iceCount} · 🌿 ${fPct}% / 🥤 ${100 - fPct}%`;
    }
    myVerdictText.textContent = evaluateGlassVerdict(me);

    const effectivelyTilted = Boolean(me.tilted) || pointer.rightDown || pointer.autoTiltSelf;
    btnDrink.disabled = total < 0.05;
    btnTiltMyGlass.classList.toggle('active', effectivelyTilted);
    btnToggleVessel.classList.toggle('active', me.vesselMode === 'viajero');
    btnToggleVessel.textContent = me.vesselMode === 'viajero' ? '🧴 Es Viajero' : '🥃 Es Vaso';

    const hasGroupPeer = players.some((p) => p.groupNumber === me.groupNumber && p.id !== me.id);
    btnPassServer.classList.toggle('hidden', !(me.isServer && hasGroupPeer));
  }

  btnDrink.addEventListener('click', () => socket.emit('glass:drink'));
  btnToast.addEventListener('click', () => socket.emit('glass:toast'));
  btnTiltMyGlass.addEventListener('click', () => socket.emit('glass:toggleTilt'));
  btnToggleVessel.addEventListener('click', () => socket.emit('glass:toggleVessel'));
  btnAskServe.addEventListener('click', () => socket.emit('glass:askServe'));
  btnPassServer.addEventListener('click', () => socket.emit('bar:passServer'));
  btnEmptyGlass.addEventListener('click', () => {
    const me = getMe();
    if (me) {
      const fx = ensureGlassFX(me);
      // Volcar hielos afuera por la barra igual que en la primera versión
      for (let i = 0; i < me.iceCount; i++) {
        looseIce.push({
          x: fx.x + (Math.random() - 0.5) * 30,
          y: fx.y - 95 * fx.scale,
          vx: (Math.random() - 0.5) * 8,
          vy: -3.5 - Math.random() * 3.5,
          size: 21,
          rot: Math.random(),
          vrot: (Math.random() - 0.5) * 0.12,
          alpha: 0.95,
          localAuth: false
        });
      }
    }
    socket.emit('glass:reset');
  });

  // Atajo con clic derecho, Shift o R para inclinar tu vaso a 45° como en la v1
  window.addEventListener('keydown', (e) => {
    if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    if (e.key === 'Shift' || e.key === 'r' || e.key === 'R') {
      pointer.rightDown = true;
      updateRoomHUD();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'Shift' || e.key === 'r' || e.key === 'R') {
      pointer.rightDown = false;
      updateRoomHUD();
    }
  });

  // ---------- Geometría de Vasos y Herramientas ----------
  function worldToGlassLocal(wx, wy, p) {
    const fx = ensureGlassFX(p);
    const glassH = 144 * fx.scale;
    const cx = fx.x;
    const cy = fx.y - glassH * 0.5;
    const dx = (wx - cx) / fx.scale;
    const dy = (wy - cy) / fx.scale;
    const cos = Math.cos(-fx.angle);
    const sin = Math.sin(-fx.angle);
    return {
      lx: dx * cos - dy * sin,
      ly: dx * sin + dy * cos
    };
  }

  function getBottleNozzle(b) {
    const pivotX = b.x;
    const pivotY = b.y - b.h * 0.52;
    const ly = -b.h * 0.52;
    return {
      x: pivotX - ly * Math.sin(b.angle),
      y: pivotY + ly * Math.cos(b.angle)
    };
  }

  /**
   * Busca a qué vaso estás apuntando al servir.
   * - Siempre podés apuntar a TU propio vaso esté donde esté.
   * - Si sos Barman (1 cada 3), también podés apuntar a los vasos de tus compañeros.
   */
  function findPourTargetGlass(nozzleX, nozzleY) {
    const me = getMe();
    if (!me) return null;

    const candidates = me.isServer ? currentRoom.players : [me];
    let best = null;
    let bestScore = Infinity;

    for (const p of candidates) {
      const fx = ensureGlassFX(p);
      const rimY = fx.y - 144 * fx.scale;
      const dx = Math.abs(nozzleX - fx.x);
      const dy = rimY - nozzleY; // positivo cuando el pico está por encima de la boca del vaso
      if (dx < 66 * fx.scale + 24 && dy > -36 && dy < 170) {
        // Pequeño bonus a tu propio vaso si dos vasos están pegados
        const selfBonus = p.id === myId ? -12 : 0;
        const score = dx + Math.abs(dy - 34) * 0.4 + selfBonus;
        if (score < bestScore) {
          bestScore = score;
          best = p;
        }
      }
    }
    return best;
  }

  // ---------- Eventos Mouse / Touch (100% libres como en la primera versión) ----------
  function getCanvasPos(evt) {
    const rect = canvas.getBoundingClientRect();
    const cx = evt.touches ? evt.touches[0].clientX : evt.clientX;
    const cy = evt.touches ? evt.touches[0].clientY : evt.clientY;
    return {
      x: ((cx - rect.left) / rect.width) * W,
      y: ((cy - rect.top) / rect.height) * H
    };
  }

  function onPointerDown(evt) {
    if (evt.button === 2) {
      pointer.rightDown = true;
      updateRoomHUD();
      return;
    }

    sfx.ensure();
    const pos = getCanvasPos(evt);
    pointer.down = true;
    pointer.x = pos.x;
    pointer.y = pos.y;
    pointer.prevX = pos.x;
    pointer.prevY = pos.y;

    const me = getMe();
    if (!me) return;

    // 1. ¿Agarrar botella de Fernet o Coca? (¡Siempre habilitado para todos!)
    for (const key of ['coca', 'fernet']) {
      const b = tools[key];
      if (
        pos.x >= b.x - b.w * 0.65 &&
        pos.x <= b.x + b.w * 0.65 &&
        pos.y >= b.y - b.h - 10 &&
        pos.y <= b.y + 10
      ) {
        pointer.dragging = {
          kind: 'bottle',
          ref: b,
          offsetX: pos.x - b.x,
          offsetY: pos.y - (b.y - b.h * 0.55)
        };
        sfx.playPop();
        return;
      }
    }

    // 2. ¿Agarrar el encendedor azul en modo Viajero?
    const showLighter = currentRoom.players.some((p) => p.vesselMode === 'viajero' && !p.rimBurned);
    if (
      showLighter &&
      pos.x >= tools.lighter.x - 24 &&
      pos.x <= tools.lighter.x + 24 &&
      pos.y >= tools.lighter.y - 68 &&
      pos.y <= tools.lighter.y + 8
    ) {
      tools.lighter.lit = true;
      tools.lighter.burnProgress = 0;
      sfx.playLighter();
      pointer.dragging = {
        kind: 'lighter',
        ref: tools.lighter,
        offsetX: pos.x - tools.lighter.x,
        offsetY: pos.y - (tools.lighter.y - 28)
      };
      return;
    }

    // 3. ¿Agarrar un hielo suelto de la barra?
    for (let i = looseIce.length - 1; i >= 0; i--) {
      const c = looseIce[i];
      if (Math.hypot(pos.x - c.x, pos.y - c.y) < c.size * 0.95) {
        c.localAuth = true;
        pointer.dragging = { kind: 'ice', ref: c, inLooseArray: true, offsetX: 0, offsetY: 0 };
        sfx.playClink(0.45);
        return;
      }
    }

    // 4. ¿Sacar un rolito nuevo de la hielera? (¡Siempre habilitado!)
    if (
      pos.x >= tools.iceBucket.x - 54 &&
      pos.x <= tools.iceBucket.x + 54 &&
      pos.y >= tools.iceBucket.y - 84 &&
      pos.y <= tools.iceBucket.y + 10
    ) {
      const cube = {
        x: pos.x,
        y: pos.y,
        vx: 0,
        vy: 0,
        size: 22 + Math.random() * 3,
        rot: (Math.random() - 0.5) * 0.5,
        vrot: 0,
        alpha: 1,
        localAuth: true
      };
      looseIce.push(cube);
      pointer.dragging = { kind: 'ice', ref: cube, inLooseArray: true, offsetX: 0, offsetY: 0 };
      sfx.playClink(0.6);
      return;
    }

    // 5. ¿Agarrar MI PROPIO VASO para moverlo libremente por todos lados (X e Y)?
    const myLoc = worldToGlassLocal(pos.x, pos.y, me);
    if (Math.abs(myLoc.lx) <= 50 && Math.abs(myLoc.ly) <= 78) {
      const myFX = ensureGlassFX(me);
      pointer.dragging = {
        kind: 'glass',
        ref: myFX,
        offsetX: pos.x - myFX.x,
        offsetY: pos.y - myFX.y
      };
      return;
    }
  }

  function onPointerMove(evt) {
    const pos = getCanvasPos(evt);
    pointer.prevX = pointer.x;
    pointer.prevY = pointer.y;
    pointer.x = pos.x;
    pointer.y = pos.y;

    if (evt.touches && pointer.dragging) {
      evt.preventDefault();
    }

    const me = getMe();
    if (!me) return;

    if (pointer.dragging) {
      const d = pointer.dragging;

      if (d.kind === 'glass') {
        const fx = d.ref;
        const prevX = fx.x;
        const prevY = fx.y;
        // Movimiento libre 2D por toda el área del escenario
        fx.x = Math.max(52, Math.min(W - 52, pos.x - d.offsetX));
        fx.y = Math.max(132, Math.min(H - 14, pos.y - d.offsetY));
        fx.targetX = fx.x;
        fx.targetY = fx.y;
        fx.vx = fx.x - prevX;
        fx.vy = fx.y - prevY;
        me.nx = fx.x / W;
        me.ny = fx.y / H;

        sloshGlass(me.id, fx.vx * 0.18);

        // Si chocás tu vaso contra el vaso de otro amigo en la sala -> ¡Chin-chin!
        const now = performance.now();
        if (now - pointer.lastClinkBump > 650 && Math.hypot(fx.vx, fx.vy) > 3.5) {
          for (const other of currentRoom.players) {
            if (other.id === myId) continue;
            const ofx = ensureGlassFX(other);
            if (Math.hypot(fx.x - ofx.x, fx.y - ofx.y) < 64) {
              pointer.lastClinkBump = now;
              sfx.playToastCheer();
              spawnSparklesAt((fx.x + ofx.x) * 0.5, Math.min(fx.y, ofx.y) - 110, '#ffd57e', 9);
              break;
            }
          }
        }

        if (now - pointer.lastGlassMoveEmit > 40) {
          pointer.lastGlassMoveEmit = now;
          socket.emit('glass:move', { nx: me.nx, ny: me.ny });
        }
      } else if (d.kind === 'bottle') {
        d.ref.x = Math.max(45, Math.min(W - 35, pos.x - d.offsetX));
        d.ref.y = Math.max(55, Math.min(H - 6, pos.y - d.offsetY + d.ref.h * 0.55));
      } else if (d.kind === 'ice') {
        d.ref.x = pos.x;
        d.ref.y = pos.y;
        d.ref.vx = (pointer.x - pointer.prevX) * 0.6;
        d.ref.vy = (pointer.y - pointer.prevY) * 0.6;
      } else if (d.kind === 'lighter') {
        d.ref.x = Math.max(35, Math.min(W - 35, pos.x - d.offsetX));
        d.ref.y = Math.max(50, Math.min(H - 6, pos.y - d.offsetY + 28));
      }
      return;
    }

    // Revolver con el dedo al pasar el cursor por adentro de tu propio vaso sin arrastrar nada
    if (me.fernet + me.coca > 0.1) {
      const loc = worldToGlassLocal(pos.x, pos.y, me);
      const speed = Math.hypot(pointer.x - pointer.prevX, pointer.y - pointer.prevY);
      if (Math.abs(loc.lx) < 38 && loc.ly > -62 && loc.ly < 62 && speed > 3) {
        me.mix = Math.min(1, me.mix + 0.024);
        if (me.foam > 0.07) me.foam = Math.max(0.07, me.foam - 0.0025);
        sloshGlass(me.id, (pointer.x - pointer.prevX) * 0.15);
        if (Math.random() < 0.2 && me.iceCount > 0) sfx.playClink(0.3);
        pointer.selfDirty = true;
      }
    }
  }

  function onPointerUp(evt) {
    if (evt && evt.button === 2) {
      pointer.rightDown = false;
      updateRoomHUD();
      return;
    }

    pointer.down = false;
    if (!pointer.dragging) return;

    const d = pointer.dragging;
    const me = getMe();

    if (d.kind === 'glass' && me) {
      socket.emit('glass:move', { nx: me.nx, ny: me.ny });
    } else if (d.kind === 'lighter') {
      d.ref.lit = false;
    }

    pointer.dragging = null;
    pointer.aimedGlassId = null;
    pointer.autoTiltSelf = false;
    sfx.setPouring(null);
    socket.emit('bar:cursorClear');
  }

  canvas.addEventListener('mousedown', onPointerDown);
  window.addEventListener('mousemove', onPointerMove);
  window.addEventListener('mouseup', onPointerUp);
  canvas.addEventListener('touchstart', onPointerDown, { passive: false });
  window.addEventListener('touchmove', onPointerMove, { passive: false });
  window.addEventListener('touchend', onPointerUp);

  // ---------- Motor de Físicas 60fps ----------
  function spawnSparklesAt(x, y, color, count = 6) {
    for (let i = 0; i < count; i++) {
      sparkles.push({
        x: x + (Math.random() - 0.5) * 20,
        y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 3.2,
        vy: -1.5 - Math.random() * 2.6,
        color,
        life: 1
      });
    }
  }

  function stepBarPhysics(now) {
    const me = getMe();

    // 1. Actualizar botellas y chorro
    let pouringKind = null;
    pointer.aimedGlassId = null;
    pointer.autoTiltSelf = false;

    for (const key of ['fernet', 'coca']) {
      const b = tools[key];
      const isHeld = pointer.dragging && pointer.dragging.kind === 'bottle' && pointer.dragging.ref === b;

      if (!isHeld) {
        b.x += (b.homeX - b.x) * 0.2;
        b.y += (b.homeY - b.y) * 0.2;
        b.targetAngle = 0;
        b.pouring = false;
      } else {
        // Probar hacia dónde caería el pico inclinado a la izquierda (-1.98 rad)
        const testAngle = -1.98;
        const pivotY = b.y - b.h * 0.52;
        const ly = -b.h * 0.52;
        const testNozzleX = b.x - ly * Math.sin(testAngle);
        const testNozzleY = pivotY + ly * Math.cos(testAngle);

        const targetGlass = findPourTargetGlass(testNozzleX, testNozzleY);
        if (targetGlass) {
          pointer.aimedGlassId = targetGlass.id;
          b.targetAngle = testAngle;
          b.pouring = Math.abs(b.angle - testAngle) < 0.55;

          // Auto-inclinación inteligente a 45° en TU vaso cuando acercás la Coca bajito al borde derecho
          if (key === 'coca' && targetGlass.id === myId) {
            const myFX = ensureGlassFX(targetGlass);
            const rimRightX = myFX.x + 34 * myFX.scale;
            const rimY = myFX.y - 142 * myFX.scale;
            if (Math.hypot(testNozzleX - rimRightX, testNozzleY - rimY) < 64) {
              pointer.autoTiltSelf = true;
            }
          }
        } else {
          b.targetAngle = -0.34;
          b.pouring = false;
        }
      }

      b.angle += (b.targetAngle - b.angle) * 0.22;

      if (b.pouring && pointer.aimedGlassId) {
        pouringKind = key;
        const nozzle = getBottleNozzle(b);
        for (let n = 0; n < 2; n++) {
          streamDrops.push({
            x: nozzle.x + (Math.random() - 0.5) * 2.5,
            y: nozzle.y + (Math.random() - 0.5) * 2.5,
            vx: -1.4 - Math.random() * 0.8,
            vy: 0.9 + Math.random() * 1.0,
            r: 2.5 + Math.random() * 1.4,
            kind: key,
            targetId: pointer.aimedGlassId,
            localAuth: true
          });
        }

        // Si un Barman le está sirviendo al vaso de OTRO jugador, emitir bar:pour
        if (pointer.aimedGlassId !== myId && now - pointer.lastRemotePourEmit > 85) {
          pointer.lastRemotePourEmit = now;
          const targetP = currentRoom.players.find((pl) => pl.id === pointer.aimedGlassId);
          if (targetP) {
            const gfx = ensureGlassFX(targetP);
            const dropDist = Math.max(10, gfx.y - 140 * gfx.scale - nozzle.y);
            const foamGain = key === 'coca' ? Math.min(0.045, 0.011 + dropDist * 0.0002) : 0.002;
            socket.emit('bar:pour', {
              targetId: targetP.id,
              kind: key,
              amount: 0.019,
              foamGain
            });
          }
        }
      }

      if (isHeld && now - pointer.lastCursorEmit > 50) {
        pointer.lastCursorEmit = now;
        socket.emit('bar:cursor', {
          tool: key,
          nx: b.x / W,
          ny: b.y / H,
          angle: b.angle,
          pouring: b.pouring,
          targetId: pointer.aimedGlassId
        });
      }
    }

    sfx.setPouring(pouringKind);

    // 2. Actualizar cada vaso (posición, ángulo, ondas de superficie)
    for (const p of currentRoom.players) {
      const fx = ensureGlassFX(p);
      const isDraggingThis =
        p.id === myId && pointer.dragging && pointer.dragging.kind === 'glass';

      if (!isDraggingThis) {
        fx.x += (fx.targetX - fx.x) * 0.2;
        fx.y += (fx.targetY - fx.y) * 0.2;
      }

      if (fx.drinkAnim > 0) fx.drinkAnim = Math.max(0, fx.drinkAnim - 0.036);
      if (fx.tippingAnim > 0) fx.tippingAnim = Math.max(0, fx.tippingAnim - 0.045);

      const selfTilted =
        p.id === myId
          ? Boolean(p.tilted) || pointer.rightDown || pointer.autoTiltSelf
          : Boolean(p.tilted);

      let targetAngle = selfTilted ? 0.44 : 0;
      if (fx.drinkAnim > 0) {
        targetAngle = -0.55 * Math.sin(fx.drinkAnim * Math.PI);
      } else if (fx.tippingAnim > 0) {
        targetAngle = 1.1 * Math.sin(fx.tippingAnim * Math.PI);
      } else if (Date.now() < p.toastingUntil) {
        targetAngle = 0.2 * Math.sin(now * 0.013);
      }
      fx.angle += (targetAngle - fx.angle) * 0.18;

      // Ondas de 17 columnas por vaso
      const cols = fx.waveCols;
      const vels = fx.waveVels;
      for (let i = 0; i < cols.length; i++) {
        const left = i > 0 ? cols[i - 1] : cols[i];
        const right = i < cols.length - 1 ? cols[i + 1] : cols[i];
        const force = -0.11 * cols[i] + 0.07 * (left + right - 2 * cols[i]);
        vels[i] = (vels[i] + force) * 0.88;
      }
      for (let i = 0; i < cols.length; i++) {
        cols[i] += vels[i];
      }
    }

    // 3. Gotas del chorro entrando a TU vaso a 60fps reales (igual que en la v1)
    for (let i = streamDrops.length - 1; i >= 0; i--) {
      const d = streamDrops[i];
      d.vy += 0.36;
      d.x += d.vx;
      d.y += d.vy;

      const targetP =
        (d.targetId && currentRoom.players.find((pl) => pl.id === d.targetId)) || me;

      if (targetP) {
        const fx = ensureGlassFX(targetP);
        const loc = worldToGlassLocal(d.x, d.y, targetP);
        const totalFill = Math.min(1, targetP.fernet + targetP.coca);
        const surfaceLocalY = 72 - totalFill * 130 - 6;

        if (Math.abs(loc.lx) < 42 && loc.ly > -74 && loc.ly >= surfaceLocalY) {
          if (d.localAuth && targetP.id === myId && me) {
            const tilted = Math.abs(fx.angle) > 0.2;
            if (d.kind === 'fernet') {
              if (me.fernet + me.coca < 0.98) {
                me.fernet += 0.0023;
                me.foam = Math.min(0.12, me.foam + 0.00025);
              }
            } else {
              const dropHeightFactor = Math.max(0.4, Math.min(2.0, d.vy / 5.2));
              const foamGain = tilted ? 0.00075 : 0.0028 * dropHeightFactor;
              if (me.fernet + me.coca < 0.97) {
                me.coca += 0.0022;
              }
              me.foam += foamGain;
              me.mix = Math.min(1, me.mix + 0.003);

              if (foamBubbles.length < 44 && Math.random() < 0.45) {
                foamBubbles.push({
                  lx: loc.lx + (Math.random() - 0.5) * 14,
                  ly: Math.min(60, surfaceLocalY + 12 + Math.random() * 24),
                  r: 1.4 + Math.random() * 2,
                  speed: 0.45 + Math.random() * 0.75
                });
              }

              // Rebalse de espuma igual que en la primera versión
              if (me.fernet + me.coca + me.foam > 1.05) {
                me.foam = Math.max(0.12, 1.05 - (me.fernet + me.coca));
                if (Math.random() < 0.35) {
                  barDrips.push({
                    x: fx.x + (Math.random() - 0.5) * 60 * fx.scale,
                    y: fx.y,
                    w: 9 + Math.random() * 13,
                    alpha: 0.9
                  });
                  if (barDrips.length > 26) barDrips.shift();
                }
              }
            }
            pointer.selfDirty = true;
            updateRoomHUD();
          }

          sloshGlass(targetP.id, (Math.random() - 0.5) * 0.35);
          streamDrops.splice(i, 1);
          continue;
        }
      }

      if (d.y > H + 10) {
        streamDrops.splice(i, 1);
      }
    }

    // Asentamiento suave de la espuma en tu vaso
    if (me && me.foam > 0.003 && pouringKind !== 'coca') {
      const settle = me.foam > 0.17 ? 0.0005 : 0.00012;
      me.foam = Math.max(0, me.foam - settle);
      pointer.selfDirty = true;
    }

    // Burbujas internas de tu vaso
    if (me) {
      const totalFill = Math.min(1, me.fernet + me.coca);
      const surfaceLocalY = 72 - totalFill * 130 - 6;
      for (let i = foamBubbles.length - 1; i >= 0; i--) {
        const fb = foamBubbles[i];
        fb.ly -= fb.speed;
        fb.lx += Math.sin(fb.ly * 0.15) * 0.25;
        if (fb.ly <= surfaceLocalY) foamBubbles.splice(i, 1);
      }
    }

    // Sincronizar estado de tu propio vaso al servidor cada ~95ms cuando cambió
    if (me && pointer.selfDirty && now - pointer.lastSelfSyncEmit > 95) {
      pointer.lastSelfSyncEmit = now;
      pointer.selfDirty = false;
      socket.emit('glass:syncSelf', {
        iceCount: me.iceCount,
        fernet: me.fernet,
        coca: me.coca,
        foam: me.foam,
        mix: me.mix,
        tilted: Boolean(me.tilted) || pointer.rightDown || pointer.autoTiltSelf
      });
    }

    // 4. Encendedor en modo Viajero
    const holdingLighter = pointer.dragging && pointer.dragging.kind === 'lighter';
    if (!holdingLighter) {
      tools.lighter.x += (tools.lighter.homeX - tools.lighter.x) * 0.2;
      tools.lighter.y += (tools.lighter.homeY - tools.lighter.y) * 0.2;
      tools.lighter.lit = false;
    } else {
      const flameX = tools.lighter.x - 2;
      const flameY = tools.lighter.y - 68;
      const targets = me && me.isServer ? currentRoom.players : me ? [me] : [];

      for (const p of targets) {
        if (p.vesselMode === 'viajero' && !p.rimBurned) {
          const loc = worldToGlassLocal(flameX, flameY, p);
          if (Math.abs(loc.lx) < 48 && Math.abs(loc.ly + 72) < 26) {
            tools.lighter.burnProgress += 0.04;
            spawnSparklesAt(flameX, flameY, '#ffa940', 1);
            if (tools.lighter.burnProgress >= 1) {
              tools.lighter.burnProgress = 0;
              sfx.playPop();
              socket.emit('bar:burnRim', { targetId: p.id });
            }
          }
        }
      }
      if (now - pointer.lastCursorEmit > 50) {
        pointer.lastCursorEmit = now;
        socket.emit('bar:cursor', {
          tool: 'lighter',
          nx: tools.lighter.x / W,
          ny: tools.lighter.y / H,
          angle: 0,
          pouring: true
        });
      }
    }

    // 5. Hielos sueltos (caída, entrada al vaso o patinada y derretimiento sobre la barra)
    if (pointer.dragging && pointer.dragging.kind === 'ice' && now - pointer.lastCursorEmit > 50) {
      pointer.lastCursorEmit = now;
      socket.emit('bar:cursor', {
        tool: 'ice',
        nx: pointer.dragging.ref.x / W,
        ny: pointer.dragging.ref.y / H,
        angle: 0,
        pouring: false
      });
    }

    const allowedIceTargets = me && me.isServer ? currentRoom.players : me ? [me] : [];
    for (let i = looseIce.length - 1; i >= 0; i--) {
      const c = looseIce[i];
      const isHeld = pointer.dragging && pointer.dragging.kind === 'ice' && pointer.dragging.ref === c;
      if (isHeld) continue;

      c.vy += 0.45;
      c.x += c.vx;
      c.y += c.vy;
      c.rot += c.vrot;

      // ¿Entró por la boca de un vaso?
      let entered = false;
      if (c.vy > 0 && c.localAuth) {
        for (const p of allowedIceTargets) {
          const loc = worldToGlassLocal(c.x, c.y, p);
          if (Math.abs(loc.lx) < 40 && loc.ly > -76 && loc.ly < -18 && p.iceCount < 8) {
            if (p.id === myId) {
              p.iceCount += 1;
              pointer.selfDirty = true;
              sfx.playClink(0.85);
              sloshGlass(p.id, 1.3);
              const fx = ensureGlassFX(p);
              spawnSparklesAt(fx.x, fx.y - 90 * fx.scale, '#cdeeff', 6);
              updateRoomHUD();
            } else {
              socket.emit('bar:addIce', { targetId: p.id });
            }
            looseIce.splice(i, 1);
            entered = true;
            break;
          }
        }
      }
      if (entered) continue;

      // Rebote y deslizamiento sobre la madera de la barra si erraste el vaso
      const floorY = BAR_SURFACE_Y - c.size * 0.44;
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
        c.alpha -= 0.0025;
        if (c.alpha <= 0.05 || c.x < -30 || c.x > W + 30) {
          looseIce.splice(i, 1);
        }
      }
    }

    // 6. Chorros visuales de otros jugadores en la sala
    for (const [actorId, rc] of remoteCursors.entries()) {
      if (now - rc.updatedAt > 2500) {
        remoteCursors.delete(actorId);
        continue;
      }
      if (rc.pouring && (rc.tool === 'fernet' || rc.tool === 'coca')) {
        const h = rc.tool === 'fernet' ? 156 : 162;
        const pivotY = rc.y - h * 0.52;
        const ly = -h * 0.52;
        const nx = rc.x - ly * Math.sin(rc.angle);
        const ny = pivotY + ly * Math.cos(rc.angle);
        streamDrops.push({
          x: nx,
          y: ny,
          vx: -1.2 + (Math.random() - 0.5) * 0.6,
          vy: 1.1,
          r: 2.5,
          kind: rc.tool,
          targetId: rc.targetId,
          localAuth: false
        });
      }
    }

    for (let i = sparkles.length - 1; i >= 0; i--) {
      const sp = sparkles[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.vy += 0.12;
      sp.life -= 0.045;
      if (sp.life <= 0) sparkles.splice(i, 1);
    }

    for (let i = barDrips.length - 1; i >= 0; i--) {
      barDrips[i].alpha -= 0.0015;
      if (barDrips[i].alpha <= 0.03) barDrips.splice(i, 1);
    }
  }

  // ---------- Renderizado 2D ----------
  function drawWoodenBar() {
    // Mesa amplia de madera nocturna donde podés apoyar y mover tu vaso por donde quieras
    const woodGrad = ctx.createLinearGradient(0, BAR_SURFACE_Y - 12, 0, H);
    woodGrad.addColorStop(0, '#6e4223');
    woodGrad.addColorStop(0.24, '#563219');
    woodGrad.addColorStop(1, '#2e190b');
    ctx.fillStyle = woodGrad;
    ctx.fillRect(0, BAR_SURFACE_Y - 8, W, H - BAR_SURFACE_Y + 8);

    ctx.beginPath();
    ctx.moveTo(0, BAR_SURFACE_Y - 8);
    ctx.lineTo(W, BAR_SURFACE_Y - 8);
    ctx.strokeStyle = 'rgba(255, 222, 178, 0.26)';
    ctx.lineWidth = 2;
    ctx.stroke();

    barDrips.forEach((dr) => {
      ctx.save();
      ctx.globalAlpha = dr.alpha;
      ctx.fillStyle = '#ead2ae';
      ctx.beginPath();
      ctx.ellipse(dr.x, dr.y + 2, dr.w, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawIceCube(x, y, size, rot, alpha = 0.92) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    const h = size * 0.5;
    ctx.beginPath();
    ctx.roundRect(-h, -h, size, size, size * 0.22);
    const g = ctx.createLinearGradient(-h, -h, h, h);
    g.addColorStop(0, 'rgba(238, 252, 255, 0.9)');
    g.addColorStop(0.5, 'rgba(185, 228, 248, 0.65)');
    g.addColorStop(1, 'rgba(145, 205, 238, 0.78)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.78)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(-h + 3, -h + 3, size * 0.34, size * 0.2, 2.5);
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.fill();
    ctx.restore();
  }

  function drawIceBucket() {
    const ib = tools.iceBucket;
    ctx.save();
    ctx.translate(ib.x, ib.y);

    [
      [-22, -26, -0.15],
      [-2, -30, 0.12],
      [18, -25, -0.1],
      [-11, -43, 0.2],
      [10, -42, -0.18]
    ].forEach(([dx, dy, r]) => drawIceCube(dx, dy, 20, r));

    ctx.beginPath();
    ctx.moveTo(-42, -28);
    ctx.lineTo(42, -28);
    ctx.lineTo(34, 0);
    ctx.lineTo(-34, 0);
    ctx.closePath();
    const g = ctx.createLinearGradient(-42, -28, 42, 0);
    g.addColorStop(0, '#4f5861');
    g.addColorStop(0.5, '#7c8792');
    g.addColorStop(1, '#3b4249');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.stroke();

    ctx.fillStyle = '#eef6ff';
    ctx.font = '700 9.5px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HIELOS', 0, -10);
    ctx.restore();
  }

  function drawNamedGlass(p, now) {
    const fx = ensureGlassFX(p);
    const scale = fx.scale;
    const isMine = p.id === myId;
    const isAimed = pointer.aimedGlassId === p.id;
    const isToasting = Date.now() < p.toastingUntil;
    const isAsking = Date.now() < p.askingUntil;

    const glassH = 144;
    const topW = 90;
    const botW = 68;
    const liftY = isToasting ? -18 - Math.sin(now * 0.015) * 4 : 0;

    ctx.save();
    ctx.translate(fx.x, fx.y + liftY);
    ctx.scale(scale, scale);

    // Sombra de apoyo / halo bajo el vaso donde sea que lo hayas movido
    ctx.beginPath();
    ctx.ellipse(0, 3, botW * 0.65, 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = isAimed
      ? 'rgba(116, 220, 140, 0.34)'
      : isMine
      ? 'rgba(243, 189, 92, 0.3)'
      : 'rgba(0, 0, 0, 0.32)';
    ctx.fill();

    ctx.save();
    ctx.translate(0, -glassH * 0.5);
    ctx.rotate(fx.angle);

    const topY = -glassH * 0.5;
    const botY = glassH * 0.5;

    const traceShape = () => {
      ctx.beginPath();
      if (p.vesselMode === 'glass') {
        ctx.moveTo(-topW * 0.5, topY);
        ctx.lineTo(-botW * 0.5, botY - 7);
        ctx.quadraticCurveTo(-botW * 0.5, botY, -botW * 0.5 + 7, botY);
        ctx.lineTo(botW * 0.5 - 7, botY);
        ctx.quadraticCurveTo(botW * 0.5, botY, botW * 0.5, botY - 7);
        ctx.lineTo(topW * 0.5, topY);
      } else {
        ctx.moveTo(-topW * 0.5, topY);
        ctx.bezierCurveTo(-topW * 0.52, -14, -botW * 0.56, 22, -botW * 0.52, botY - 10);
        ctx.quadraticCurveTo(0, botY + 4, botW * 0.52, botY - 10);
        ctx.bezierCurveTo(botW * 0.56, 22, topW * 0.52, -14, topW * 0.5, topY);
      }
    };

    ctx.save();
    traceShape();
    ctx.closePath();
    ctx.clip();

    ctx.fillStyle = p.vesselMode === 'viajero' ? 'rgba(190, 234, 250, 0.1)' : 'rgba(255, 255, 255, 0.07)';
    ctx.fillRect(-topW, topY, topW * 2, glassH + 8);

    const totalFill = Math.min(1.02, p.fernet + p.coca);
    const usableH = glassH - 12;
    const surfaceY = botY - totalFill * usableH - 6;
    const cols = fx.waveCols;

    (p.foamRings || []).forEach((lvl) => {
      const ry = botY - lvl * usableH - 6;
      ctx.beginPath();
      ctx.moveTo(-topW, ry);
      ctx.quadraticCurveTo(0, ry + 3, topW, ry - 1);
      ctx.strokeStyle = 'rgba(235, 210, 174, 0.28)';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    });

    // Rolitos de hielo flotando sobre las olas reales
    for (let i = 0; i < p.iceCount; i++) {
      const colX = (i % 2 === 0 ? -1 : 1) * (12 + (i % 3) * 3);
      const stackY = botY - 16 - Math.floor(i / 2) * 16;
      const floatY = surfaceY + 12 + Math.floor(i / 2) * 7;
      const waveOffset = cols[Math.min(cols.length - 1, 4 + i * 2)] || 0;
      const cy = totalFill > 0.15 ? Math.min(stackY, floatY + waveOffset * 0.85) : stackY;
      drawIceCube(colX, cy, 21.5, (i % 2 === 0 ? 0.16 : -0.18) + waveOffset * 0.015);
    }

    // Líquido con ondas de 17 columnas como en la primera versión
    if (totalFill > 0.004) {
      const leftX = -topW * 0.58;
      const rightX = topW * 0.58;
      ctx.beginPath();
      for (let i = 0; i < cols.length; i++) {
        const px = leftX + ((rightX - leftX) * i) / (cols.length - 1);
        const py = surfaceY + cols[i];
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.lineTo(rightX, botY + 12);
      ctx.lineTo(leftX, botY + 12);
      ctx.closePath();

      const fRatio = p.fernet / Math.max(0.001, totalFill);
      const lGrad = ctx.createLinearGradient(0, surfaceY, 0, botY);
      if (fRatio > 0.85) {
        lGrad.addColorStop(0, 'rgba(56, 25, 10, 0.93)');
        lGrad.addColorStop(0.5, 'rgba(26, 11, 5, 0.96)');
        lGrad.addColorStop(1, 'rgba(15, 6, 3, 0.98)');
      } else {
        const topR = Math.round(102 - fRatio * 50 * p.mix);
        const topG = Math.round(44 - fRatio * 20 * p.mix);
        lGrad.addColorStop(0, `rgba(${topR}, ${topG}, 15, 0.9)`);
        lGrad.addColorStop(0.58, 'rgba(40, 16, 6, 0.95)');
        lGrad.addColorStop(1, 'rgba(16, 6, 3, 0.98)');
      }
      ctx.fillStyle = lGrad;
      ctx.fill();

      if (isMine) {
        ctx.fillStyle = 'rgba(245, 215, 175, 0.44)';
        foamBubbles.forEach((fb) => {
          ctx.beginPath();
          ctx.arc(fb.lx, fb.ly, fb.r, 0, Math.PI * 2);
          ctx.fill();
        });
      }
    }

    // Corona de espuma con cúpula y olas
    if (p.foam > 0.005 && totalFill > 0.01) {
      const foamPx = p.foam * usableH;
      const foamTopY = surfaceY - foamPx;
      const leftX = -topW * 0.56;
      const rightX = topW * 0.56;

      ctx.beginPath();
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

      const fGrad = ctx.createLinearGradient(0, foamTopY - 4, 0, surfaceY + 3);
      fGrad.addColorStop(0, '#f5e5cb');
      fGrad.addColorStop(0.55, '#dfc196');
      fGrad.addColorStop(1, '#b68954');
      ctx.fillStyle = fGrad;
      ctx.fill();
    }

    ctx.restore();

    traceShape();
    ctx.strokeStyle = isMine
      ? 'rgba(255, 224, 150, 0.78)'
      : p.vesselMode === 'viajero'
      ? 'rgba(190, 234, 252, 0.52)'
      : 'rgba(255, 250, 240, 0.42)';
    ctx.lineWidth = isMine ? 2.6 : 2.1;
    ctx.stroke();

    // Brillo lateral de vidrio
    ctx.beginPath();
    ctx.moveTo(-topW * 0.37, topY + 12);
    ctx.lineTo(-botW * 0.35, botY - 16);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.stroke();

    if (p.vesselMode === 'viajero') {
      ctx.beginPath();
      if (!p.rimBurned) {
        const teeth = 12;
        for (let i = 0; i <= teeth; i++) {
          const tx = -topW * 0.5 + (topW * i) / teeth;
          const ty = topY + (i % 2 === 0 ? -3.4 : 2.1);
          if (i === 0) ctx.moveTo(tx, ty);
          else ctx.lineTo(tx, ty);
        }
        ctx.strokeStyle = '#d6f2ff';
        ctx.lineWidth = 1.7;
        ctx.stroke();
      } else {
        ctx.moveTo(-topW * 0.5, topY);
        ctx.quadraticCurveTo(0, topY + 2, topW * 0.5, topY);
        ctx.strokeStyle = '#ffd59a';
        ctx.lineWidth = 3.2;
        ctx.stroke();
      }
    }

    // Guía 30% cuando tenés una botella apuntando al vaso
    if (isAimed) {
      const y30 = botY - 0.3 * usableH - 6;
      ctx.beginPath();
      ctx.setLineDash([3, 3]);
      ctx.moveTo(-34, y30);
      ctx.lineTo(34, y30);
      ctx.strokeStyle = '#f3bd5c';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#f3bd5c';
      ctx.font = '700 9.5px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('30%', 38, y30 + 3);
    }

    // Cinta de papel con el nombre en el vaso
    ctx.save();
    ctx.translate(0, 14);
    ctx.rotate(-0.04);
    ctx.beginPath();
    ctx.roundRect(-34, -12, 68, 23, 3);
    ctx.fillStyle = isMine ? '#fff3cf' : '#efe5cf';
    ctx.fill();
    ctx.strokeStyle = 'rgba(90, 65, 35, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#1f1611';
    ctx.font = '700 13.5px "Caveat", "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.name.slice(0, 12), 0, 0);
    ctx.restore();

    ctx.restore();

    ctx.textAlign = 'center';
    ctx.font = '700 10.5px Inter, sans-serif';
    if (isMine) {
      ctx.fillStyle = '#ffe2a4';
      ctx.fillText(p.isServer ? '★ TU VASO · 🍾 BARMAN' : '★ TU VASO (arrastralo)', 0, 16);
    } else if (p.isServer) {
      ctx.fillStyle = '#f3bd5c';
      ctx.fillText(`🍾 Barman G${p.groupNumber}`, 0, 16);
    } else {
      ctx.fillStyle = 'rgba(235, 220, 202, 0.72)';
      ctx.fillText(`Grupo ${p.groupNumber}`, 0, 16);
    }

    if (isToasting) {
      drawSpeechPill(0, -glassH - 18, '🥂 ¡Salud!', '#ffe6a8', '#2a1d12');
    } else if (isAsking) {
      const bounce = Math.sin(now * 0.012) * 4;
      drawSpeechPill(0, -glassH - 16 + bounce, '🙋 ¡Servime!', '#cde8ff', '#132638');
    } else if (isAimed) {
      const tot = p.fernet + p.coca;
      const lbl =
        tot < 0.02
          ? `🧊 ${p.iceCount} hielos`
          : `🌿 ${Math.round((p.fernet / tot) * 100)}% / 🥤 ${100 - Math.round((p.fernet / tot) * 100)}%`;
      drawSpeechPill(0, -glassH - 16, lbl, '#d4f7dc', '#132b19');
    }

    ctx.restore();
  }

  function drawSpeechPill(x, y, text, bg, fg) {
    ctx.save();
    ctx.font = '700 11px Inter, sans-serif';
    const w = ctx.measureText(text).width + 16;
    ctx.beginPath();
    ctx.roundRect(x - w * 0.5, y - 11, w, 22, 11);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function drawBottle(kind, x, y, angle, labelOwner = null, isHeldLocal = false) {
    const h = kind === 'fernet' ? 156 : 162;
    const pivotX = x;
    const pivotY = y - h * 0.52;
    const topY = -h * 0.52;
    const botY = h * 0.52;

    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(angle);

    ctx.beginPath();
    ctx.moveTo(-7, topY);
    ctx.lineTo(7, topY);
    ctx.lineTo(9, topY + 32);
    ctx.bezierCurveTo(12, topY + 50, 22, topY + 58, 22, topY + 76);
    ctx.lineTo(22, botY - 6);
    ctx.quadraticCurveTo(22, botY, 16, botY);
    ctx.lineTo(-16, botY);
    ctx.quadraticCurveTo(-22, botY, -22, botY - 6);
    ctx.lineTo(-22, topY + 76);
    ctx.bezierCurveTo(-22, topY + 58, -12, topY + 50, -9, topY + 32);
    ctx.closePath();

    if (kind === 'fernet') {
      const g = ctx.createLinearGradient(-22, 0, 22, 0);
      g.addColorStop(0, '#122514');
      g.addColorStop(0.45, '#294e2c');
      g.addColorStop(1, '#0f1e10');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.stroke();

      ctx.fillStyle = '#d8c295';
      ctx.fillRect(-7, topY + 11, 14, 15);

      if (!isHeldLocal && !labelOwner) {
        ctx.fillStyle = '#b99b5e';
        ctx.beginPath();
        ctx.roundRect(-7.5, topY - 2, 15, 10, 2);
        ctx.fill();
      }

      ctx.beginPath();
      ctx.roundRect(-17, topY + 74, 34, 50, 4);
      ctx.fillStyle = '#efe2c4';
      ctx.fill();

      ctx.fillStyle = '#1f1a15';
      ctx.font = '800 8px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FERNET', 0, topY + 100);
      ctx.fillStyle = '#9e2a1f';
      ctx.font = '700 6.5px Inter, sans-serif';
      ctx.fillText('1845', 0, topY + 110);
    } else {
      const g = ctx.createLinearGradient(-22, 0, 22, 0);
      g.addColorStop(0, '#170604');
      g.addColorStop(0.45, '#3b110b');
      g.addColorStop(1, '#120403');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.stroke();

      if (!isHeldLocal && !labelOwner) {
        ctx.fillStyle = '#e03124';
        ctx.beginPath();
        ctx.roundRect(-7.5, topY - 2, 15, 10, 2.5);
        ctx.fill();
      }

      ctx.beginPath();
      ctx.roundRect(-21.5, topY + 72, 43, 32, 3);
      ctx.fillStyle = '#d82c20';
      ctx.fill();

      ctx.fillStyle = '#fff';
      ctx.font = 'italic 700 10.5px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('Coca', 0, topY + 91);
    }

    ctx.restore();

    if (labelOwner) {
      drawSpeechPill(x, y - h - 14, `🍾 ${labelOwner}`, 'rgba(243,189,92,0.92)', '#1d140c');
    }
  }

  function drawLighter(x, y, lit) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.roundRect(-9, -42, 18, 42, 4);
    ctx.fillStyle = '#2576d8';
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-8, -53, 12, 11, 2);
    ctx.fillStyle = '#ccd2d8';
    ctx.fill();

    if (lit) {
      const fl = Math.sin(performance.now() * 0.045) * 2;
      ctx.beginPath();
      ctx.ellipse(-2 + fl * 0.3, -64, 4.5, 9.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#ff9c2a';
      ctx.fill();
    }
    ctx.restore();
  }

  function renderBar(now) {
    ctx.clearRect(0, 0, W, H);

    drawWoodenBar();
    drawIceBucket();

    // Ordenar vasos por altura Y (pintor: los de más atrás primero, y TU vaso arriba de los de su misma fila)
    const sortedPlayers = [...currentRoom.players].sort((a, b) => {
      const fa = ensureGlassFX(a);
      const fb = ensureGlassFX(b);
      if (Math.abs(fa.y - fb.y) > 4) return fa.y - fb.y;
      if (a.id === myId) return 1;
      if (b.id === myId) return -1;
      return 0;
    });

    sortedPlayers.forEach((p) => drawNamedGlass(p, now));

    streamDrops.forEach((d) => {
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r || 2.7, 0, Math.PI * 2);
      ctx.fillStyle = d.kind === 'fernet' ? '#3c1808' : '#6b230f';
      ctx.fill();
    });

    if (currentRoom.players.some((p) => p.vesselMode === 'viajero' && !p.rimBurned) || tools.lighter.lit) {
      drawLighter(tools.lighter.x, tools.lighter.y, tools.lighter.lit);
    }

    const heldId =
      pointer.dragging && pointer.dragging.kind === 'bottle' ? pointer.dragging.ref.id : null;

    if (heldId === 'fernet') {
      drawBottle('coca', tools.coca.x, tools.coca.y, tools.coca.angle, null, false);
      drawBottle('fernet', tools.fernet.x, tools.fernet.y, tools.fernet.angle, null, true);
    } else {
      drawBottle('fernet', tools.fernet.x, tools.fernet.y, tools.fernet.angle, null, false);
      drawBottle('coca', tools.coca.x, tools.coca.y, tools.coca.angle, null, heldId === 'coca');
    }

    looseIce.forEach((c) => drawIceCube(c.x, c.y, c.size, c.rot, c.alpha));

    for (const rc of remoteCursors.values()) {
      if (rc.tool === 'fernet' || rc.tool === 'coca') {
        drawBottle(rc.tool, rc.x, rc.y, rc.angle, rc.actorName, true);
      } else if (rc.tool === 'ice') {
        drawIceCube(rc.x, rc.y, 22, 0.15);
        drawSpeechPill(rc.x, rc.y - 24, `🧊 ${rc.actorName}`, 'rgba(205,235,255,0.9)', '#102334');
      } else if (rc.tool === 'lighter') {
        drawLighter(rc.x, rc.y, true);
      }
    }

    sparkles.forEach((sp) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sp.life);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  // ---------- Fondo Ambiente Nocturno ----------
  const stars = [];
  function resizeAmbient() {
    ambientCanvas.width = window.innerWidth;
    ambientCanvas.height = window.innerHeight;
  }
  resizeAmbient();
  window.addEventListener('resize', resizeAmbient);

  for (let i = 0; i < 42; i++) {
    stars.push({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 1 + Math.random() * 2.2,
      vy: -0.12 - Math.random() * 0.3,
      phase: Math.random() * Math.PI * 2
    });
  }

  function renderAmbient(now) {
    const aw = ambientCanvas.width;
    const ah = ambientCanvas.height;
    ambientCtx.clearRect(0, 0, aw, ah);

    stars.forEach((s) => {
      s.y += s.vy;
      if (s.y < -10) {
        s.y = ah + 10;
        s.x = Math.random() * aw;
      }
      const alpha = 0.14 + 0.18 * Math.sin(now * 0.002 + s.phase);
      ambientCtx.beginPath();
      ambientCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ambientCtx.fillStyle = `rgba(245, 205, 130, ${alpha})`;
      ambientCtx.fill();
    });
  }

  function mainLoop(now) {
    stepBarPhysics(now);
    renderBar(now);
    renderAmbient(now);
    requestAnimationFrame(mainLoop);
  }
  requestAnimationFrame(mainLoop);

  // ---------- Rockola Compartida de YouTube ----------
  let jukebox = {
    tracks: [],
    currentIndex: 0,
    isPlaying: false,
    elapsedSec: 0
  };
  let ytPlayer = null;
  let ytReady = false;
  let localMuted = false;
  let loadedVideoId = null;

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));
  }

  function renderPlaylist() {
    if (!jukebox.tracks.length) {
      trackListEl.innerHTML = '<div class="loading-tracks">Pegá un enlace de YouTube arriba para empezar.</div>';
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
          <div class="track-sub">${escapeHtml(tr.channel || 'YouTube')}</div>
        </div>
        <span class="track-added-pill">${escapeHtml(tr.addedBy ? `por ${tr.addedBy}` : tr.duration || 'YT')}</span>
      `;
      btn.addEventListener('click', () => {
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
      nowPlayingMeta.textContent = `${tr.channel || 'YouTube'}${tr.addedBy ? ` · Puesto por ${tr.addedBy}` : ''}`;
      btnOpenYoutube.href = `https://www.youtube.com/watch?v=${encodeURIComponent(tr.videoId)}`;
    }
    eqBars.classList.toggle('paused', !jukebox.isPlaying);
    nowPlayingLabel.textContent = jukebox.isPlaying ? 'SONANDO EN LA SALA' : 'ROCKOLA EN PAUSA';
    btnPlayPause.textContent = jukebox.isPlaying ? '⏸ Pausar sala' : '▶ Play en la sala';
    renderPlaylist();
  }

  function applyPlayerSync(forceSeek = false) {
    if (!ytReady || !ytPlayer || !jukebox.tracks.length) return;
    const tr = jukebox.tracks[jukebox.currentIndex];
    if (!tr) return;

    const startSec = Math.max(0, Math.floor(jukebox.elapsedSec || 0));
    if (loadedVideoId !== tr.videoId) {
      loadedVideoId = tr.videoId;
      if (jukebox.isPlaying) {
        ytPlayer.loadVideoById({ videoId: tr.videoId, startSeconds: startSec });
      } else {
        ytPlayer.cueVideoById({ videoId: tr.videoId, startSeconds: startSec });
      }
    } else {
      if (forceSeek && typeof ytPlayer.getCurrentTime === 'function') {
        const diff = Math.abs(ytPlayer.getCurrentTime() - startSec);
        if (diff > 4) ytPlayer.seekTo(startSec, true);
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
    jukebox = jbSnap;
    updateJukeboxUI();
    applyPlayerSync(forceSeek);
  }

  socket.on('jukebox:sync', (jbSnap) => {
    syncJukeboxFromServer(jbSnap, true);
  });

  function initYouTubePlayer() {
    if (ytPlayer || !window.YT || !window.YT.Player) return;
    const firstId = (jukebox.tracks[0] && jukebox.tracks[0].videoId) || 'b_69rNlGYJQ';

    ytPlayer = new window.YT.Player('ytPlayerContainer', {
      videoId: firstId,
      playerVars: {
        playsinline: 1,
        rel: 0,
        modestbranding: 1,
        origin: window.location.origin
      },
      events: {
        onReady: () => {
          ytReady = true;
          loadedVideoId = firstId;
          applyPlayerSync(true);
        },
        onStateChange: (ev) => {
          if (ev.data === window.YT.PlayerState.PLAYING) {
            playerOverlayHint.classList.add('hidden');
          } else if (ev.data === window.YT.PlayerState.ENDED) {
            if (jukebox.tracks.length > 1) {
              socket.emit('jukebox:select', { index: jukebox.currentIndex + 1 });
            }
          }
        },
        onError: (ev) => {
          const tr = jukebox.tracks[jukebox.currentIndex];
          if (tr && [100, 101, 150, 153].includes(Number(ev.data))) {
            socket.emit('jukebox:replaceBlocked', { badVideoId: tr.videoId });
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

  ytAddForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = ytUrlInput.value.trim();
    if (!val) return;

    playerOverlayHint.classList.add('hidden');
    const prevPlaceholder = ytUrlInput.placeholder;
    ytUrlInput.value = '';
    ytUrlInput.placeholder = '⏳ Buscando / agregando tema a la sala...';

    socket.emit('jukebox:addUrl', { input: val }, (res) => {
      ytUrlInput.placeholder = prevPlaceholder;
      if (res && !res.ok && res.error) {
        liveToastFeed.textContent = `⚠️ ${res.error}`;
      }
    });
  });

  btnPlayPause.addEventListener('click', () => {
    playerOverlayHint.classList.add('hidden');
    socket.emit('jukebox:togglePlay');
    if (ytReady && ytPlayer && !jukebox.isPlaying) {
      ytPlayer.playVideo();
    }
  });

  btnPrevTrack.addEventListener('click', () => {
    playerOverlayHint.classList.add('hidden');
    socket.emit('jukebox:select', { index: jukebox.currentIndex - 1 });
  });

  btnNextTrack.addEventListener('click', () => {
    playerOverlayHint.classList.add('hidden');
    socket.emit('jukebox:select', { index: jukebox.currentIndex + 1 });
  });

  btnMuteLocal.addEventListener('click', () => {
    localMuted = !localMuted;
    if (ytReady && ytPlayer) {
      if (localMuted) ytPlayer.mute();
      else ytPlayer.unMute();
    }
    btnMuteLocal.textContent = localMuted ? '🔇' : '🔊';
  });
})();
