const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');
const { Server } = require('socket.io');

const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');
const MAX_PLAYERS_PER_ROOM = 15;

// ---------- Listado base verificado de Leo Mattioli en YouTube ----------
const FALLBACK_TRACKS = [
  {
    videoId: 'b_69rNlGYJQ',
    title: 'Leo Mattioli - Le Pido a Dios',
    channel: 'CumbiaTube Oficial',
    duration: '3:52',
    addedBy: 'El León'
  },
  {
    videoId: 'P17y7B6_xfg',
    title: 'Leo Mattioli - Y Vete Ya',
    channel: 'Leo Mattioli Oficial',
    duration: '3:48',
    addedBy: 'El León'
  },
  {
    videoId: 'B7dCneQ-IYU',
    title: 'Leo Mattioli - Ángel (En Vivo Teatro Gran Rex)',
    channel: 'Leo Mattioli',
    duration: '4:15',
    addedBy: 'El León'
  },
  {
    videoId: 'UtCdFv8xkgA',
    title: 'Leo Mattioli - Para Qué Tomás',
    channel: 'Cumbia Santafesina',
    duration: '3:36',
    addedBy: 'El León'
  },
  {
    videoId: 'RYREEpwPbu0',
    title: 'Leo Mattioli - En Directo Piel con Piel (Los Secretos de Mi Almohada)',
    channel: 'Leo Mattioli Vivo',
    duration: '4:28',
    addedBy: 'El León'
  },
  {
    videoId: 'lUUAEuR1E7Q',
    title: 'Lo Mejor del León - Leo Mattioli Enganchados Vol. 1',
    channel: 'Clásicos de la Cumbia',
    duration: '28:14',
    addedBy: 'El León'
  }
];

const DESIRED_CLASSICS = [
  'Leo Mattioli Tramposa y mentirosa letra',
  'Leo Mattioli Lloraras mas de diez veces en vivo',
  'Leo Mattioli Despues de ti letra',
  'Leo Mattioli Le pido a Dios',
  'Leo Mattioli Y vete ya',
  'Leo Mattioli Los secretos de mi almohada',
  'Leo Mattioli Gata malvada',
  'Leo Mattioli Cancion de amor',
  'Leo Mattioli Como podre',
  'Leo Mattioli Conmigo te gusto',
  'Leo Mattioli Enganchados grandes exitos'
];

let cachedTracks = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 1000 * 60 * 40;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

// ---------- Helpers de Contraseña ----------
function hashPassword(pw) {
  return crypto.createHash('sha256').update(String(pw)).digest('hex');
}

function verifyPassword(pw, expectedHash) {
  if (!expectedHash) return true;
  if (!pw) return false;
  const candidate = Buffer.from(hashPassword(pw), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

// ---------- Helpers de YouTube (oEmbed + búsqueda) ----------
async function checkEmbeddable(videoId) {
  try {
    const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(
      `https://www.youtube.com/watch?v=${videoId}`
    )}&format=json`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      signal: AbortSignal.timeout(4500)
    });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      title: data.title,
      author: data.author_name,
      thumbnail: data.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
    };
  } catch {
    return null;
  }
}

function extractVideoRenderers(html) {
  const results = [];
  const marker = 'var ytInitialData = ';
  let idx = html.indexOf(marker);
  let jsonStr = null;

  if (idx !== -1) {
    const start = idx + marker.length;
    const end = html.indexOf(';</script>', start);
    if (end !== -1) jsonStr = html.slice(start, end);
  } else {
    const altMarker = 'ytInitialData = ';
    idx = html.indexOf(altMarker);
    if (idx !== -1) {
      const start = idx + altMarker.length;
      const end = html.indexOf(';</script>', start);
      if (end !== -1) jsonStr = html.slice(start, end);
    }
  }

  if (jsonStr) {
    try {
      const data = JSON.parse(jsonStr);
      const walk = (node) => {
        if (!node || typeof node !== 'object') return;
        if (node.videoRenderer && node.videoRenderer.videoId) {
          const vr = node.videoRenderer;
          const title =
            (vr.title && vr.title.runs && vr.title.runs.map((r) => r.text).join('')) ||
            (vr.title && vr.title.simpleText) ||
            '';
          const channel =
            (vr.ownerText && vr.ownerText.runs && vr.ownerText.runs[0] && vr.ownerText.runs[0].text) ||
            (vr.longBylineText && vr.longBylineText.runs && vr.longBylineText.runs[0] && vr.longBylineText.runs[0].text) ||
            'YouTube';
          const duration =
            (vr.lengthText && vr.lengthText.simpleText) ||
            (vr.lengthText && vr.lengthText.runs && vr.lengthText.runs[0] && vr.lengthText.runs[0].text) ||
            '';
          const isTopic = /- Topic$/i.test(channel);
          if (title && duration) {
            results.push({
              videoId: vr.videoId,
              title,
              channel,
              duration,
              isTopic,
              thumbnail: `https://i.ytimg.com/vi/${vr.videoId}/hqdefault.jpg`
            });
          }
          return;
        }
        if (Array.isArray(node)) {
          for (const item of node) walk(item);
        } else {
          for (const key of Object.keys(node)) walk(node[key]);
        }
      };
      walk(data);
    } catch {
      // Regex fallback below
    }
  }

  if (results.length === 0) {
    const regex = /"videoRenderer":\{"videoId":"([a-zA-Z0-9_-]{11})".*?"title":\{"runs":\[\{"text":"([^"]+)"\}/g;
    let match;
    const seen = new Set();
    while ((match = regex.exec(html)) !== null && results.length < 12) {
      if (!seen.has(match[1])) {
        seen.add(match[1]);
        results.push({
          videoId: match[1],
          title: match[2],
          channel: 'YouTube',
          duration: '3:50',
          isTopic: false,
          thumbnail: `https://i.ytimg.com/vi/${match[1]}/hqdefault.jpg`
        });
      }
    }
  }

  results.sort((a, b) => Number(a.isTopic) - Number(b.isTopic));
  return results;
}

async function searchYouTube(query, limit = 6, excludeIds = new Set()) {
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=es-419`;
  const res = await fetch(searchUrl, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept-Language': 'es-AR,es;q=0.9,en;q=0.8'
    },
    signal: AbortSignal.timeout(7000)
  });
  if (!res.ok) throw new Error(`YouTube HTTP ${res.status}`);
  const html = await res.text();
  const candidates = extractVideoRenderers(html).filter((c) => !excludeIds.has(c.videoId));

  const verified = [];
  for (const cand of candidates.slice(0, limit + 4)) {
    const meta = await checkEmbeddable(cand.videoId);
    if (meta) {
      verified.push({
        videoId: cand.videoId,
        title: meta.title || cand.title,
        channel: meta.author || cand.channel,
        duration: cand.duration || '3:45',
        thumbnail: meta.thumbnail || cand.thumbnail,
        addedBy: 'El León'
      });
      if (verified.length >= limit) break;
    }
  }
  return verified;
}

async function getInitialLeoTracks() {
  if (cachedTracks && Date.now() - cacheTimestamp < CACHE_TTL_MS) {
    return cachedTracks.map((t) => ({ ...t }));
  }

  const seenIds = new Set();
  const collected = [];

  try {
    for (let i = 0; i < DESIRED_CLASSICS.length; i += 4) {
      const batch = DESIRED_CLASSICS.slice(i, i + 4);
      const batchResults = await Promise.all(
        batch.map(async (q) => {
          try {
            const hits = await searchYouTube(q, 2, seenIds);
            return hits[0] || null;
          } catch {
            return null;
          }
        })
      );
      for (const track of batchResults) {
        if (track && !seenIds.has(track.videoId)) {
          seenIds.add(track.videoId);
          collected.push(track);
        }
      }
    }
    if (collected.length >= 4) {
      cachedTracks = collected;
      cacheTimestamp = Date.now();
      return collected.map((t) => ({ ...t }));
    }
  } catch {
    // fallback
  }

  return FALLBACK_TRACKS.map((t) => ({
    ...t,
    thumbnail: `https://i.ytimg.com/vi/${t.videoId}/hqdefault.jpg`
  }));
}

function extractYouTubeId(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const m = trimmed.match(/(?:youtube\.com\/(?:watch\?.*v=|embed\/|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (m) return m[1];
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  return null;
}

// ---------- Gestión de Salas Multijugador (Socket.IO) ----------
const rooms = new Map();

function sanitizeRoomId(raw) {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  return cleaned || 'general-1';
}

function isGeneralRoomId(roomId) {
  return roomId === 'general' || /^general-\d+$/.test(roomId);
}

function findAvailableGeneralRoomId(excludeSocketId = null) {
  let idx = 1;
  while (idx < 500) {
    const candidateId = `general-${idx}`;
    if (!rooms.has(candidateId)) return candidateId;
    const room = rooms.get(candidateId);
    const alreadyIn = excludeSocketId && room.players.some((p) => p.id === excludeSocketId);
    if (alreadyIn || room.players.length < MAX_PLAYERS_PER_ROOM) {
      return candidateId;
    }
    idx++;
  }
  return 'general-1';
}

function cleanOptionalName(raw) {
  return String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 16);
}

function generateAutoGuestName(room) {
  let n = 1;
  while (n < 999) {
    const candidate = `Invitado ${n}`;
    if (!room.players.some((p) => p.name.toLowerCase() === candidate.toLowerCase())) {
      return candidate;
    }
    n++;
  }
  return `Invitado ${Math.floor(Math.random() * 900 + 100)}`;
}

function makeUniqueNameInRoom(room, desiredName, mySocketId = null) {
  if (!desiredName) return generateAutoGuestName(room);
  let finalName = desiredName;
  let suffix = 2;
  while (
    room.players.some(
      (p) => p.id !== mySocketId && p.name.toLowerCase() === finalName.toLowerCase()
    )
  ) {
    finalName = `${desiredName.slice(0, 13)} ${suffix++}`;
  }
  return finalName;
}

/**
 * Calcula una posición inicial libre en la mesa/barra (normalizada 0..1) para un nuevo vaso,
 * y luego cada jugador puede mover su vaso libremente por donde quiera.
 */
function pickInitialGlassPosition(room) {
  const count = room.players.length;
  // Distribuir en posiciones cómodas entre x=0.22..0.74, y=0.62..0.88
  const presets = [
    { nx: 0.46, ny: 0.86 },
    { nx: 0.34, ny: 0.86 },
    { nx: 0.58, ny: 0.86 },
    { nx: 0.24, ny: 0.86 },
    { nx: 0.68, ny: 0.86 },
    { nx: 0.40, ny: 0.66 },
    { nx: 0.52, ny: 0.66 },
    { nx: 0.28, ny: 0.66 },
    { nx: 0.64, ny: 0.66 },
    { nx: 0.19, ny: 0.76 },
    { nx: 0.73, ny: 0.76 },
    { nx: 0.35, ny: 0.54 },
    { nx: 0.57, ny: 0.54 },
    { nx: 0.46, ny: 0.54 },
    { nx: 0.24, ny: 0.54 }
  ];
  return presets[count % presets.length];
}

function rebalanceServers(room) {
  const players = room.players;
  const totalGroups = Math.ceil(players.length / 3);
  const newlyPromoted = [];

  for (let g = 0; g < totalGroups; g++) {
    const chunk = players.slice(g * 3, g * 3 + 3);
    chunk.forEach((p) => {
      p.groupNumber = g + 1;
    });

    const currentServers = chunk.filter((p) => p.isServer);
    if (currentServers.length === 0 && chunk.length > 0) {
      chunk[0].isServer = true;
      newlyPromoted.push(chunk[0]);
    } else if (currentServers.length > 1) {
      for (let i = 1; i < currentServers.length; i++) {
        currentServers[i].isServer = false;
      }
    }
  }

  return newlyPromoted;
}

async function getOrCreateRoom(roomId, options = {}) {
  if (rooms.has(roomId)) return rooms.get(roomId);

  const initialTracks = await getInitialLeoTracks();
  const canBePrivate = !isGeneralRoomId(roomId) && Boolean(options.isPrivate) && Boolean(options.password);

  const room = {
    id: roomId,
    isGeneral: isGeneralRoomId(roomId),
    isPrivate: canBePrivate,
    passwordHash: canBePrivate ? hashPassword(options.password) : null,
    createdAt: Date.now(),
    players: [],
    jukebox: {
      tracks: initialTracks,
      currentIndex: 0,
      isPlaying: false,
      startedAt: Date.now(),
      pausedAtSec: 0
    }
  };
  rooms.set(roomId, room);
  return room;
}

function serializePlayer(p) {
  return {
    id: p.id,
    name: p.name,
    nx: Number(p.nx.toFixed(4)),
    ny: Number(p.ny.toFixed(4)),
    isServer: p.isServer,
    groupNumber: p.groupNumber,
    vesselMode: p.vesselMode,
    rimBurned: p.rimBurned,
    tilted: p.tilted,
    iceCount: p.iceCount,
    fernet: Number(p.fernet.toFixed(4)),
    coca: Number(p.coca.toFixed(4)),
    foam: Number(p.foam.toFixed(4)),
    mix: Number(p.mix.toFixed(3)),
    foamRings: p.foamRings,
    askingUntil: p.askingUntil,
    toastingUntil: p.toastingUntil
  };
}

function serializeRoom(room) {
  return {
    id: room.id,
    isGeneral: room.isGeneral,
    isPrivate: room.isPrivate,
    maxPlayers: MAX_PLAYERS_PER_ROOM,
    serverCount: room.players.filter((p) => p.isServer).length,
    players: room.players.map(serializePlayer),
    jukebox: {
      tracks: room.jukebox.tracks,
      currentIndex: room.jukebox.currentIndex,
      isPlaying: room.jukebox.isPlaying,
      elapsedSec: room.jukebox.isPlaying
        ? Math.max(0, (Date.now() - room.jukebox.startedAt) / 1000)
        : room.jukebox.pausedAtSec
    }
  };
}

function getPublicRoomsSummary() {
  const list = [];
  for (const room of rooms.values()) {
    if (room.players.length > 0) {
      list.push({
        id: room.id,
        isGeneral: room.isGeneral,
        isPrivate: room.isPrivate,
        count: room.players.length,
        max: MAX_PLAYERS_PER_ROOM,
        servers: room.players.filter((p) => p.isServer).length
      });
    }
  }
  if (!list.some((r) => r.id === 'general-1')) {
    list.unshift({
      id: 'general-1',
      isGeneral: true,
      isPrivate: false,
      count: 0,
      max: MAX_PLAYERS_PER_ROOM,
      servers: 0
    });
  }
  return list.slice(0, 15);
}

// ---------- Servidor HTTP ----------
function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(payload));
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || `localhost:${PORT}`}`);
  const pathname = parsedUrl.pathname;

  if (pathname === '/api/health') {
    return sendJson(res, 200, { ok: true, rooms: rooms.size });
  }

  if (pathname === '/api/rooms') {
    return sendJson(res, 200, { rooms: getPublicRoomsSummary() });
  }

  if (pathname === '/api/tracks') {
    const tracks = await getInitialLeoTracks();
    return sendJson(res, 200, { tracks });
  }

  if (pathname === '/api/search') {
    const q = (parsedUrl.searchParams.get('q') || '').trim();
    const exclude = (parsedUrl.searchParams.get('exclude') || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!q) return sendJson(res, 400, { error: 'Falta parámetro q' });

    try {
      const queryWithLeo = /mattioli|le[oó]n/i.test(q) ? q : `Leo Mattioli ${q}`;
      const results = await searchYouTube(queryWithLeo, 6, new Set(exclude));
      return sendJson(res, 200, { tracks: results });
    } catch (err) {
      return sendJson(res, 200, {
        error: err.message,
        tracks: FALLBACK_TRACKS.filter((t) => !exclude.includes(t.videoId)).map((t) => ({
          ...t,
          thumbnail: `https://i.ytimg.com/vi/${t.videoId}/hqdefault.jpg`
        }))
      });
    }
  }

  let safePath = pathname === '/' ? '/index.html' : pathname;
  safePath = path.normalize(safePath).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(PUBLIC_DIR, safePath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(err.code === 'ENOENT' ? 404 : 500, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end(err.code === 'ENOENT' ? 'No encontrado' : 'Error interno');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Referrer-Policy': 'strict-origin-when-cross-origin'
    });
    res.end(content);
  });
});

// ---------- Servidor Socket.IO ----------
const io = new Server(server, {
  cors: {
    origin: '*'
  }
});

getInitialLeoTracks().catch(() => {});

io.on('connection', (socket) => {
  socket.data.roomId = null;
  socket.data.customName = '';

  socket.emit('lobby:rooms', getPublicRoomsSummary());

  function leaveCurrentRoom() {
    const prevRoomId = socket.data.roomId;
    if (!prevRoomId || !rooms.has(prevRoomId)) return;

    const room = rooms.get(prevRoomId);
    const idx = room.players.findIndex((p) => p.id === socket.id);
    if (idx !== -1) {
      const [removed] = room.players.splice(idx, 1);
      socket.leave(prevRoomId);
      socket.to(prevRoomId).emit('bar:cursorClear', { actorId: socket.id });

      if (room.players.length === 0) {
        if (room.id !== 'general-1') {
          rooms.delete(prevRoomId);
        }
      } else {
        rebalanceServers(room);
        io.to(prevRoomId).emit('room:state', serializeRoom(room));
        io.to(prevRoomId).emit('room:toast', {
          text: `👋 ${removed.name} dejó la barra.`
        });
      }
      io.emit('lobby:rooms', getPublicRoomsSummary());
    }
    socket.data.roomId = null;
  }

  socket.on('player:setName', ({ playerName }, ack) => {
    const roomId = socket.data.roomId;
    if (!roomId || !rooms.has(roomId)) {
      if (typeof ack === 'function') ack({ ok: false, error: 'No estás en ninguna sala.' });
      return;
    }
    const room = rooms.get(roomId);
    const me = room.players.find((p) => p.id === socket.id);
    if (!me) return;

    const desired = cleanOptionalName(playerName);
    socket.data.customName = desired;
    const oldName = me.name;
    const nextName = makeUniqueNameInRoom(room, desired, socket.id);
    me.name = nextName;

    io.to(room.id).emit('room:state', serializeRoom(room));
    if (oldName !== nextName) {
      io.to(room.id).emit('room:toast', {
        text: `✏️ ${oldName} ahora tiene escrito "${nextName}" en su vaso.`
      });
    }
    if (typeof ack === 'function') ack({ ok: true, name: nextName });
  });

  socket.on('room:join', async (payload, ack) => {
    try {
      const wantAutoGeneral = Boolean(payload && payload.autoGeneral);
      const rawRequestedId = sanitizeRoomId(payload && payload.roomId);
      const requestedPassword = String((payload && payload.password) || '').trim();
      const wantPrivate = Boolean(payload && payload.isPrivate) && requestedPassword.length > 0;
      const desiredName = cleanOptionalName(payload && payload.playerName) || socket.data.customName;

      let targetRoomId = rawRequestedId;
      let overflowedFromGeneral = false;

      if (wantAutoGeneral || rawRequestedId === 'general') {
        targetRoomId = findAvailableGeneralRoomId(socket.id);
        overflowedFromGeneral = targetRoomId !== 'general-1';
      } else if (isGeneralRoomId(rawRequestedId)) {
        const existingGeneral = rooms.get(rawRequestedId);
        const alreadyInIt =
          existingGeneral && existingGeneral.players.some((p) => p.id === socket.id);
        if (existingGeneral && !alreadyInIt && existingGeneral.players.length >= MAX_PLAYERS_PER_ROOM) {
          targetRoomId = findAvailableGeneralRoomId(socket.id);
          overflowedFromGeneral = true;
        }
      }

      const roomAlreadyExists = rooms.has(targetRoomId) && rooms.get(targetRoomId).players.length > 0;

      if (roomAlreadyExists) {
        const existingRoom = rooms.get(targetRoomId);
        const alreadyMember = existingRoom.players.some((p) => p.id === socket.id);

        if (existingRoom.isPrivate && !alreadyMember) {
          if (!requestedPassword) {
            if (typeof ack === 'function') {
              ack({
                ok: false,
                requiresPassword: true,
                roomId: targetRoomId,
                error: `🔒 La sala "#${targetRoomId}" es privada. Ingresá su contraseña.`
              });
            }
            return;
          }
          if (!verifyPassword(requestedPassword, existingRoom.passwordHash)) {
            if (typeof ack === 'function') {
              ack({
                ok: false,
                requiresPassword: true,
                roomId: targetRoomId,
                error: '❌ Contraseña incorrecta para esta sala privada.'
              });
            }
            return;
          }
        }

        if (!alreadyMember && existingRoom.players.length >= MAX_PLAYERS_PER_ROOM) {
          if (typeof ack === 'function') {
            ack({
              ok: false,
              error: `¡La sala "#${targetRoomId}" está llena (${MAX_PLAYERS_PER_ROOM}/${MAX_PLAYERS_PER_ROOM})! Probá otra sala o entrá a Sala General.`
            });
          }
          return;
        }
      } else if (rooms.has(targetRoomId) && rooms.get(targetRoomId).players.length === 0) {
        const emptyRoom = rooms.get(targetRoomId);
        if (!emptyRoom.isGeneral) {
          emptyRoom.isPrivate = wantPrivate;
          emptyRoom.passwordHash = wantPrivate ? hashPassword(requestedPassword) : null;
        }
      }

      if (socket.data.roomId && socket.data.roomId !== targetRoomId) {
        leaveCurrentRoom();
      }

      const room = await getOrCreateRoom(targetRoomId, {
        isPrivate: wantPrivate,
        password: requestedPassword
      });

      if (desiredName) {
        socket.data.customName = desiredName;
      }

      let me = room.players.find((p) => p.id === socket.id);
      if (me) {
        if (desiredName) {
          me.name = makeUniqueNameInRoom(room, desiredName, socket.id);
        }
      } else {
        const finalName = makeUniqueNameInRoom(room, desiredName, socket.id);
        const pos = pickInitialGlassPosition(room);
        me = {
          id: socket.id,
          name: finalName,
          nx: pos.nx,
          ny: pos.ny,
          isServer: false,
          groupNumber: 1,
          vesselMode: 'glass',
          rimBurned: false,
          tilted: false,
          iceCount: 0,
          fernet: 0,
          coca: 0,
          foam: 0,
          mix: 0.25,
          foamRings: [],
          askingUntil: 0,
          toastingUntil: 0
        };
        room.players.push(me);
      }

      socket.join(targetRoomId);
      socket.data.roomId = targetRoomId;
      rebalanceServers(room);

      const stateSnap = serializeRoom(room);

      if (typeof ack === 'function') {
        ack({
          ok: true,
          meId: socket.id,
          myName: me.name,
          overflowedFromGeneral,
          room: stateSnap
        });
      }

      io.to(targetRoomId).emit('room:state', stateSnap);
      io.to(targetRoomId).emit('room:toast', {
        text: `🥃 ¡${me.name} entró a #${room.id}! (${room.players.length}/${MAX_PLAYERS_PER_ROOM})`
      });
      io.emit('lobby:rooms', getPublicRoomsSummary());
    } catch {
      if (typeof ack === 'function') {
        ack({ ok: false, error: 'No se pudo conectar a la sala.' });
      }
    }
  });

  function getRoomAndActor() {
    const roomId = socket.data.roomId;
    if (!roomId || !rooms.has(roomId)) return {};
    const room = rooms.get(roomId);
    const actor = room.players.find((p) => p.id === socket.id);
    return { room, actor };
  }

  // Movimiento libre 2D de tu propio vaso por toda la pantalla/barra
  socket.on('glass:move', (data) => {
    const { room, actor } = getRoomAndActor();
    if (!room || !actor || !data) return;

    actor.nx = Math.max(0.06, Math.min(0.94, Number(data.nx) || actor.nx));
    actor.ny = Math.max(0.32, Math.min(0.96, Number(data.ny) || actor.ny));

    socket.volatile.to(room.id).emit('glass:moved', {
      id: actor.id,
      nx: actor.nx,
      ny: actor.ny
    });
  });

  // Sincronización fluida 60fps de tu propio vaso cuando te servís vos mismo
  socket.on('glass:syncSelf', (data) => {
    const { room, actor } = getRoomAndActor();
    if (!room || !actor || !data) return;

    if (typeof data.iceCount === 'number') {
      actor.iceCount = Math.max(0, Math.min(8, Math.round(data.iceCount)));
    }
    if (typeof data.fernet === 'number') {
      actor.fernet = Math.max(0, Math.min(0.98, data.fernet));
    }
    if (typeof data.coca === 'number') {
      actor.coca = Math.max(0, Math.min(0.98, data.coca));
    }
    if (typeof data.foam === 'number') {
      actor.foam = Math.max(0, Math.min(0.42, data.foam));
    }
    if (typeof data.mix === 'number') {
      actor.mix = Math.max(0, Math.min(1, data.mix));
    }
    if (typeof data.tilted === 'boolean') {
      actor.tilted = data.tilted;
    }
    if (typeof data.rimBurned === 'boolean') {
      actor.rimBurned = data.rimBurned;
    }
    if (Array.isArray(data.foamRings)) {
      actor.foamRings = data.foamRings.slice(0, 4).map((n) => Number(n) || 0);
    }
    actor.askingUntil = 0;

    socket.volatile.to(room.id).emit('room:glassUpdate', {
      glass: serializePlayer(actor),
      fx: data.fx || 'sync'
    });
  });

  // Telemetría en tiempo real de botellas / hielos / encendedor (cualquiera puede servirse a sí mismo)
  socket.on('bar:cursor', (data) => {
    const { room, actor } = getRoomAndActor();
    if (!room || !actor) return;
    socket.volatile.to(room.id).emit('bar:cursor', {
      actorId: actor.id,
      actorName: actor.name,
      tool: data && data.tool,
      nx: Number(data && data.nx) || 0,
      ny: Number(data && data.ny) || 0,
      angle: Number(data && data.angle) || 0,
      pouring: Boolean(data && data.pouring),
      targetId: (data && data.targetId) || null
    });
  });

  socket.on('bar:cursorClear', () => {
    const { room } = getRoomAndActor();
    if (!room) return;
    socket.to(room.id).emit('bar:cursorClear', { actorId: socket.id });
  });

  // Servir hielo/bebida: siempre permitido en tu propio vaso, y los encargados también pueden servir a otros
  socket.on('bar:addIce', ({ targetId }) => {
    const { room, actor } = getRoomAndActor();
    if (!room || !actor) return;
    const target = room.players.find((p) => p.id === (targetId || actor.id));
    if (!target) return;
    if (target.id !== actor.id && !actor.isServer) return;
    if (target.iceCount >= 8) return;

    target.iceCount += 1;
    target.askingUntil = 0;
    io.to(room.id).emit('room:glassUpdate', {
      glass: serializePlayer(target),
      fx: 'ice',
      byName: actor.name
    });
  });

  socket.on('bar:pour', ({ targetId, kind, amount, foamGain }) => {
    const { room, actor } = getRoomAndActor();
    if (!room || !actor) return;
    const target = room.players.find((p) => p.id === (targetId || actor.id));
    if (!target) return;
    if (target.id !== actor.id && !actor.isServer) return;

    const amt = Math.max(0, Math.min(0.06, Number(amount) || 0.014));
    const fGain = Math.max(0, Math.min(0.08, Number(foamGain) || 0));

    if (kind === 'fernet') {
      if (target.fernet + target.coca < 0.98) {
        target.fernet = Math.min(0.98 - target.coca, target.fernet + amt);
        target.foam = Math.min(0.14, target.foam + amt * 0.12);
      }
    } else if (kind === 'coca') {
      if (target.fernet + target.coca < 0.98) {
        target.coca = Math.min(0.98 - target.fernet, target.coca + amt);
      }
      const effectiveFoam = target.tilted ? fGain * 0.32 : fGain;
      target.foam = Math.min(0.36, target.foam + effectiveFoam);
      target.mix = Math.min(1, target.mix + 0.025);
    }

    target.askingUntil = 0;
    io.to(room.id).emit('room:glassUpdate', {
      glass: serializePlayer(target),
      fx: kind
    });
  });

  socket.on('bar:burnRim', ({ targetId }) => {
    const { room, actor } = getRoomAndActor();
    if (!room || !actor) return;
    const target = room.players.find((p) => p.id === (targetId || actor.id));
    if (!target || target.vesselMode !== 'viajero' || target.rimBurned) return;
    if (target.id !== actor.id && !actor.isServer) return;

    target.rimBurned = true;
    io.to(room.id).emit('room:state', serializeRoom(room));
    io.to(room.id).emit('room:toast', {
      text:
        target.id === actor.id
          ? `🔥 ${actor.name} le quemó el borde a su viajero.`
          : `🔥 ${actor.name} le quemó el borde al viajero de ${target.name}.`
    });
  });

  socket.on('bar:passServer', () => {
    const { room, actor } = getRoomAndActor();
    if (!room || !actor || !actor.isServer) return;

    const groupPeers = room.players.filter(
      (p) => p.groupNumber === actor.groupNumber && p.id !== actor.id
    );
    if (groupPeers.length === 0) return;

    actor.isServer = false;
    groupPeers[0].isServer = true;
    socket.to(room.id).emit('bar:cursorClear', { actorId: actor.id });
    io.to(room.id).emit('room:state', serializeRoom(room));
    io.to(room.id).emit('room:toast', {
      text: `🔄 ${actor.name} le pasó la posta de servir a ${groupPeers[0].name}.`
    });
  });

  socket.on('glass:drink', () => {
    const { room, actor } = getRoomAndActor();
    if (!room || !actor) return;
    const total = actor.fernet + actor.coca;
    if (total < 0.05) return;

    if (actor.foam > 0.02) {
      actor.foamRings.push(Number(Math.min(0.92, total + actor.foam * 0.45).toFixed(3)));
      if (actor.foamRings.length > 4) actor.foamRings.shift();
    }

    const factor = total < 0.28 ? 0 : 0.62;
    actor.fernet *= factor;
    actor.coca *= factor;
    actor.foam *= factor * 0.8;
    if (actor.fernet + actor.coca < 0.04) {
      actor.fernet = 0;
      actor.coca = 0;
      actor.foam = 0;
      if (actor.iceCount > 0) actor.iceCount = Math.max(0, actor.iceCount - 1);
    }

    io.to(room.id).emit('room:glassUpdate', {
      glass: serializePlayer(actor),
      fx: 'drink',
      byName: actor.name
    });
  });

  socket.on('glass:toggleTilt', () => {
    const { room, actor } = getRoomAndActor();
    if (!room || !actor) return;
    actor.tilted = !actor.tilted;
    io.to(room.id).emit('room:glassUpdate', {
      glass: serializePlayer(actor),
      fx: 'tilt'
    });
  });

  socket.on('glass:toggleVessel', () => {
    const { room, actor } = getRoomAndActor();
    if (!room || !actor) return;
    actor.vesselMode = actor.vesselMode === 'glass' ? 'viajero' : 'glass';
    actor.rimBurned = false;
    io.to(room.id).emit('room:state', serializeRoom(room));
  });

  socket.on('glass:stir', () => {
    const { room, actor } = getRoomAndActor();
    if (!room || !actor) return;
    if (actor.fernet + actor.coca < 0.08) return;
    actor.mix = Math.min(1, actor.mix + 0.14);
    actor.foam = Math.max(0.05, actor.foam - 0.015);
    io.to(room.id).emit('room:glassUpdate', {
      glass: serializePlayer(actor),
      fx: 'stir'
    });
  });

  socket.on('glass:reset', ({ targetId } = {}) => {
    const { room, actor } = getRoomAndActor();
    if (!room || !actor) return;
    const target =
      targetId && actor.isServer
        ? room.players.find((p) => p.id === targetId)
        : actor;
    if (!target) return;

    target.iceCount = 0;
    target.fernet = 0;
    target.coca = 0;
    target.foam = 0;
    target.mix = 0.25;
    target.foamRings = [];
    target.tilted = false;
    io.to(room.id).emit('room:glassUpdate', {
      glass: serializePlayer(target),
      fx: 'reset'
    });
  });

  socket.on('glass:askServe', () => {
    const { room, actor } = getRoomAndActor();
    if (!room || !actor) return;
    actor.askingUntil = Date.now() + 7500;
    io.to(room.id).emit('room:glassUpdate', {
      glass: serializePlayer(actor),
      fx: 'ask'
    });
    io.to(room.id).emit('room:toast', {
      text: `🙋 ¡${actor.name} pide que le armen un 70/30!`
    });
  });

  socket.on('glass:toast', () => {
    const { room, actor } = getRoomAndActor();
    if (!room || !actor) return;
    actor.toastingUntil = Date.now() + 4200;
    io.to(room.id).emit('room:glassUpdate', {
      glass: serializePlayer(actor),
      fx: 'toast'
    });
    io.to(room.id).emit('room:toast', {
      text: `🥂 ¡${actor.name} levanta su vaso: Salud y felices fiestas!`
    });
  });

  // ---------- Rockola Compartida ----------
  function emitJukebox(room) {
    io.to(room.id).emit('jukebox:sync', serializeRoom(room).jukebox);
  }

  socket.on('jukebox:addUrl', async ({ input }, ack) => {
    const { room, actor } = getRoomAndActor();
    if (!room || !actor || !input) return;

    const raw = String(input).trim();
    const videoId = extractYouTubeId(raw);

    if (videoId) {
      const meta = await checkEmbeddable(videoId);
      const newTrack = {
        videoId,
        title: (meta && meta.title) || `Tema de YouTube (${videoId})`,
        channel: (meta && meta.author) || 'YouTube',
        duration: 'YT',
        thumbnail: (meta && meta.thumbnail) || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        addedBy: actor.name
      };

      const existingIdx = room.jukebox.tracks.findIndex((t) => t.videoId === videoId);
      if (existingIdx !== -1) {
        room.jukebox.currentIndex = existingIdx;
      } else {
        room.jukebox.tracks.unshift(newTrack);
        room.jukebox.currentIndex = 0;
      }
      room.jukebox.isPlaying = true;
      room.jukebox.startedAt = Date.now();
      room.jukebox.pausedAtSec = 0;

      emitJukebox(room);
      io.to(room.id).emit('room:toast', {
        text: `🎵 ${actor.name} puso en la rockola: "${newTrack.title}"`
      });
      if (typeof ack === 'function') ack({ ok: true });
      return;
    }

    try {
      const results = await searchYouTube(raw, 1);
      if (results.length > 0) {
        const found = { ...results[0], addedBy: actor.name };
        room.jukebox.tracks.unshift(found);
        room.jukebox.currentIndex = 0;
        room.jukebox.isPlaying = true;
        room.jukebox.startedAt = Date.now();
        room.jukebox.pausedAtSec = 0;
        emitJukebox(room);
        io.to(room.id).emit('room:toast', {
          text: `🎵 ${actor.name} buscó y puso: "${found.title}"`
        });
        if (typeof ack === 'function') ack({ ok: true });
        return;
      }
    } catch {
      // ignore
    }

    if (typeof ack === 'function') {
      ack({ ok: false, error: 'No se encontró ese enlace o video en YouTube.' });
    }
  });

  socket.on('jukebox:select', ({ index }) => {
    const { room, actor } = getRoomAndActor();
    if (!room || !actor) return;
    const len = room.jukebox.tracks.length;
    if (!len) return;

    const nextIdx = ((Number(index) % len) + len) % len;
    room.jukebox.currentIndex = nextIdx;
    room.jukebox.isPlaying = true;
    room.jukebox.startedAt = Date.now();
    room.jukebox.pausedAtSec = 0;
    emitJukebox(room);
  });

  socket.on('jukebox:togglePlay', () => {
    const { room, actor } = getRoomAndActor();
    if (!room || !actor) return;
    if (room.jukebox.isPlaying) {
      room.jukebox.pausedAtSec = Math.max(0, (Date.now() - room.jukebox.startedAt) / 1000);
      room.jukebox.isPlaying = false;
    } else {
      room.jukebox.startedAt = Date.now() - room.jukebox.pausedAtSec * 1000;
      room.jukebox.isPlaying = true;
    }
    emitJukebox(room);
  });

  socket.on('jukebox:replaceBlocked', async ({ badVideoId }) => {
    const { room } = getRoomAndActor();
    if (!room) return;
    const idx = room.jukebox.tracks.findIndex((t) => t.videoId === badVideoId);
    if (idx === -1) return;
    const bad = room.jukebox.tracks[idx];

    try {
      const alts = await searchYouTube(`${bad.title} letra en vivo`, 2, new Set([badVideoId]));
      if (alts.length > 0) {
        room.jukebox.tracks[idx] = { ...alts[0], addedBy: bad.addedBy || 'El León' };
        room.jukebox.startedAt = Date.now();
        emitJukebox(room);
      }
    } catch {
      // ignore
    }
  });

  socket.on('disconnect', () => {
    leaveCurrentRoom();
  });
});

server.listen(PORT, HOST, () => {
  console.log(`🥂 Barra Fernetera Multijugador corriendo en http://localhost:${PORT}`);
});
