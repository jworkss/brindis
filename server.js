const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');
const { Server } = require('socket.io');

const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');
const MAX_PLAYERS_PER_ROOM = 10;

// ---------- Clásicos de Leo Mattioli (respaldo verificado) ----------
const FALLBACK_TRACKS = [
  {
    videoId: 'b_69rNlGYJQ',
    title: 'Leo Mattioli - Le Pido a Dios',
    channel: 'CumbiaTube Oficial',
    duration: '3:52',
    quote: '«Le pido a Dios que me dé fuerzas para olvidarte...»'
  },
  {
    videoId: 'P17y7B6_xfg',
    title: 'Leo Mattioli - Y Vete Ya',
    channel: 'Leo Mattioli Oficial',
    duration: '3:48',
    quote: '«Y vete ya por favor, que no quiero verte llorar...»'
  },
  {
    videoId: 'B7dCneQ-IYU',
    title: 'Leo Mattioli - Ángel (En Vivo Teatro Gran Rex)',
    channel: 'Leo Mattioli',
    duration: '4:15',
    quote: '«¡Y dice el León Santafesino, con sentimiento!»'
  },
  {
    videoId: 'UtCdFv8xkgA',
    title: 'Leo Mattioli - Para Qué Tomás',
    channel: 'Cumbia Santafesina',
    duration: '3:36',
    quote: '«¿Para qué tomás si sabés cómo te ponés?»'
  },
  {
    videoId: 'RYREEpwPbu0',
    title: 'Leo Mattioli - En Directo Piel con Piel (Los Secretos de Mi Almohada)',
    channel: 'Leo Mattioli Vivo',
    duration: '4:28',
    quote: '«Los secretos de mi almohada saben cuánto te lloré...»'
  },
  {
    videoId: 'lUUAEuR1E7Q',
    title: 'Lo Mejor del León - Leo Mattioli Enganchados Vol. 1',
    channel: 'Clásicos de la Cumbia',
    duration: '28:14',
    quote: '«Enganchados para que alcance para tres fernets seguidos...»'
  }
];

const DESIRED_CLASSICS = [
  { query: 'Leo Mattioli Tramposa y mentirosa letra', quote: '«Tramposa y mentirosa, jugaste conmigo...»' },
  { query: 'Leo Mattioli Lloraras mas de diez veces en vivo', quote: '«Llorarás más de diez veces por amor...»' },
  { query: 'Leo Mattioli Despues de ti letra', quote: '«Después de ti ya no hay más nada...»' },
  { query: 'Leo Mattioli Le pido a Dios', quote: '«Le pido a Dios que me permita enamorarla...»' },
  { query: 'Leo Mattioli Y vete ya', quote: '«Y vete ya por favor, que no quiero verte llorar...»' },
  { query: 'Leo Mattioli Los secretos de mi almohada', quote: '«Los secretos de mi almohada...»' },
  { query: 'Leo Mattioli Gata malvada', quote: '«Esa gata malvada que me vuelve loco...»' },
  { query: 'Leo Mattioli Cancion de amor', quote: '«¡Ay amor! Escuchá esta canción de amor...»' },
  { query: 'Leo Mattioli Como podre', quote: '«¿Cómo podré vivir sin tu cariño?»' },
  { query: 'Leo Mattioli Conmigo te gusto', quote: '«Aunque lo niegues, conmigo te gustó...»' },
  { query: 'Leo Mattioli Si te agarro con otro te mato', quote: '«Cumbia santafesina bien helada como este fernet...»' },
  { query: 'Leo Mattioli Enganchados grandes exitos', quote: '«¡Palmas arriba que canta el León!»' }
];

let cachedTracks = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 1000 * 60 * 35;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

// ---------- Filtro de Nombres Ofensivos (activo en salas comunitarias) ----------
const OFFENSIVE_SUBSTRINGS = [
  'pelotud',
  'bolud',
  'chupapij',
  'porong',
  'conchud',
  'mogolic',
  'maricon',
  'culiad',
  'culead',
  'hijodeput',
  'hijadeput',
  'hdp',
  'lcdtm',
  'lpmqtp',
  'prostitut',
  'pedofil',
  'violador',
  'pajer',
  'forro',
  'forra',
  'sorete',
  'mierda',
  'verga',
  'motherfuck',
  'nigger',
  'nigga',
  'faggot',
  'hitler',
  'esvastic'
];

const OFFENSIVE_EXACT_TOKENS = new Set([
  'puto',
  'putos',
  'puta',
  'putas',
  'putito',
  'putita',
  'pija',
  'pijas',
  'culo',
  'orto',
  'concha',
  'trolo',
  'trola',
  'trava',
  'pene',
  'chota',
  'choto',
  'garcha',
  'pito',
  'teta',
  'tetas',
  'nazi',
  'nazis',
  'fuck',
  'shit',
  'bitch',
  'dick',
  'cock',
  'cunt',
  'slut',
  'whore'
]);

function normalizeForFilter(text) {
  const leetMap = {
    '0': 'o',
    '1': 'i',
    '3': 'e',
    '4': 'a',
    '5': 's',
    '7': 't',
    '@': 'a',
    '$': 's',
    '!': 'i'
  };

  const lowered = String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[013457@$!]/g, (ch) => leetMap[ch] || ch);

  const joinedSingleLetters = lowered.replace(/\b([a-z])(?:[\s._-]+([a-z])){2,}\b/g, (match) =>
    match.replace(/[\s._-]+/g, '')
  );

  return joinedSingleLetters.replace(/([a-z])\1{2,}/g, '$1');
}

function isOffensiveName(rawName) {
  if (!rawName) return false;
  const norm = normalizeForFilter(rawName);
  const compact = norm.replace(/[^a-z0-9]+/g, '');
  if (!compact) return false;

  for (const sub of OFFENSIVE_SUBSTRINGS) {
    if (compact.includes(sub)) return true;
  }

  const tokens = norm.split(/[^a-z0-9]+/).filter(Boolean);
  for (const tok of tokens) {
    const cleanTok = tok.replace(/([a-z])\1+/g, '$1');
    if (OFFENSIVE_EXACT_TOKENS.has(tok) || OFFENSIVE_EXACT_TOKENS.has(cleanTok)) {
      return true;
    }
  }

  const singleCompact = compact.replace(/([a-z])\1+/g, '$1');
  if (OFFENSIVE_EXACT_TOKENS.has(compact) || OFFENSIVE_EXACT_TOKENS.has(singleCompact)) {
    return true;
  }

  return false;
}

// ---------- Extracción de Temas desde YouTube ----------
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

function extractYouTubeId(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const m = trimmed.match(/(?:youtube\.com\/(?:watch\?.*v=|embed\/|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (m) return m[1];
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  return null;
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
      // fallback regex
    }
  }

  if (results.length === 0) {
    const regex = /"videoRenderer":\{"videoId":"([a-zA-Z0-9_-]{11})".*?"title":\{"runs":\[\{"text":"([^"]+)"\}/g;
    let match;
    const seen = new Set();
    while ((match = regex.exec(html)) !== null && results.length < 15) {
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

async function searchYouTube(query, limit = 8, excludeIds = new Set()) {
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
  for (const cand of candidates.slice(0, limit + 5)) {
    const meta = await checkEmbeddable(cand.videoId);
    if (meta) {
      verified.push({
        videoId: cand.videoId,
        title: meta.title || cand.title,
        channel: meta.author || cand.channel,
        duration: cand.duration || '3:45',
        thumbnail: meta.thumbnail || cand.thumbnail
      });
      if (verified.length >= limit) break;
    }
  }
  return verified;
}

async function buildCuratedLeoPlaylist() {
  if (cachedTracks && Date.now() - cacheTimestamp < CACHE_TTL_MS) {
    return { source: 'youtube-live-cache', tracks: cachedTracks.map((t) => ({ ...t })) };
  }

  const seenIds = new Set();
  const collected = [];

  try {
    for (let i = 0; i < DESIRED_CLASSICS.length; i += 4) {
      const batch = DESIRED_CLASSICS.slice(i, i + 4);
      const batchResults = await Promise.all(
        batch.map(async (item) => {
          try {
            const hits = await searchYouTube(item.query, 2, seenIds);
            const chosen = hits.find((h) => !seenIds.has(h.videoId));
            if (chosen) return { ...chosen, quote: item.quote };
          } catch {
            return null;
          }
          return null;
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
      return { source: 'youtube-live', tracks: collected.map((t) => ({ ...t })) };
    }
  } catch {
    // fallback
  }

  return {
    source: 'fallback',
    tracks: FALLBACK_TRACKS.map((t) => ({
      ...t,
      thumbnail: `https://i.ytimg.com/vi/${t.videoId}/hqdefault.jpg`
    }))
  };
}

// ---------- Gestión de Salas (Comunitarias auto-escalables + Salas por nombre, máx 10) ----------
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
  return cleaned || 'comunitaria-1';
}

function isCommunityRoomId(roomId) {
  return roomId === 'comunitaria' || /^comunitaria-\d+$/.test(roomId);
}

function findAvailableCommunityRoomId(excludeSocketId = null) {
  let idx = 1;
  while (idx < 500) {
    const candidateId = `comunitaria-${idx}`;
    if (!rooms.has(candidateId)) return candidateId;
    const room = rooms.get(candidateId);
    const alreadyIn = excludeSocketId && room.players.some((p) => p.id === excludeSocketId);
    if (alreadyIn || room.players.length < MAX_PLAYERS_PER_ROOM) {
      return candidateId;
    }
    idx++;
  }
  return 'comunitaria-1';
}

function cleanOptionalName(raw) {
  return String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 16);
}

function generateGuestName(room) {
  let n = 1;
  while (n < 999) {
    const candidate = `Vaso ${n}`;
    if (!room.players.some((p) => p.name.toLowerCase() === candidate.toLowerCase())) {
      return candidate;
    }
    n++;
  }
  return `Vaso ${Math.floor(Math.random() * 900 + 100)}`;
}

function makeUniqueNameInRoom(room, desiredName, mySocketId = null) {
  if (!desiredName) return generateGuestName(room);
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

function pickInitialGlassPosition(room) {
  const presets = [
    { nx: 0.45, ny: 0.855 },
    { nx: 0.34, ny: 0.855 },
    { nx: 0.56, ny: 0.855 },
    { nx: 0.26, ny: 0.855 },
    { nx: 0.64, ny: 0.855 },
    { nx: 0.39, ny: 0.69 },
    { nx: 0.51, ny: 0.69 },
    { nx: 0.30, ny: 0.69 },
    { nx: 0.60, ny: 0.69 },
    { nx: 0.45, ny: 0.56 }
  ];
  return presets[room.players.length % presets.length];
}

async function getOrCreateRoom(roomId) {
  if (rooms.has(roomId)) return rooms.get(roomId);
  const playlistData = await buildCuratedLeoPlaylist();
  const room = {
    id: roomId,
    isCommunity: isCommunityRoomId(roomId),
    createdAt: Date.now(),
    players: [],
    jukebox: {
      source: playlistData.source,
      tracks: playlistData.tracks,
      currentIndex: 0,
      isPlaying: false,
      startedAt: Date.now(),
      pausedAtSec: 0,
      lastActionBy: null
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
    drinkType: p.drinkType || 'fernet',
    vesselMode: p.vesselMode,
    rimBurned: p.rimBurned,
    tilted: p.tilted,
    iceCount: p.iceCount,
    fernet: Number(p.fernet.toFixed(4)),
    coca: Number(p.coca.toFixed(4)),
    foam: Number(p.foam.toFixed(4)),
    mix: Number(p.mix.toFixed(3)),
    tequila: Number((p.tequila || 0).toFixed(4)),
    hasSalt: Boolean(p.hasSalt),
    hasLime: Boolean(p.hasLime),
    toastingUntil: p.toastingUntil
  };
}

function serializeJukebox(room) {
  return {
    source: room.jukebox.source,
    tracks: room.jukebox.tracks,
    currentIndex: room.jukebox.currentIndex,
    isPlaying: room.jukebox.isPlaying,
    lastActionBy: room.jukebox.lastActionBy,
    elapsedSec: room.jukebox.isPlaying
      ? Math.max(0, (Date.now() - room.jukebox.startedAt) / 1000)
      : room.jukebox.pausedAtSec
  };
}

function serializeRoom(room) {
  return {
    id: room.id,
    isCommunity: room.isCommunity,
    maxPlayers: MAX_PLAYERS_PER_ROOM,
    players: room.players.map(serializePlayer),
    jukebox: serializeJukebox(room)
  };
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

  if (pathname === '/api/tracks') {
    const data = await buildCuratedLeoPlaylist();
    return sendJson(res, 200, data);
  }

  if (pathname === '/api/search') {
    const q = (parsedUrl.searchParams.get('q') || '').trim();
    const exclude = (parsedUrl.searchParams.get('exclude') || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!q) return sendJson(res, 400, { error: 'Falta parámetro q' });

    try {
      const queryWithLeo = /mattioli|le[oó]n/i.test(q) ? q : q;
      const results = await searchYouTube(queryWithLeo, 6, new Set(exclude));
      return sendJson(res, 200, { source: 'youtube-search', tracks: results });
    } catch (err) {
      return sendJson(res, 200, {
        source: 'fallback',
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

// ---------- Socket.IO ----------
const io = new Server(server, {
  cors: {
    origin: '*'
  }
});

buildCuratedLeoPlaylist().catch(() => {});

io.on('connection', (socket) => {
  socket.data.roomId = null;
  socket.data.customName = '';

  function leaveCurrentRoom() {
    const prevId = socket.data.roomId;
    if (!prevId || !rooms.has(prevId)) return;

    const room = rooms.get(prevId);
    const idx = room.players.findIndex((p) => p.id === socket.id);
    if (idx !== -1) {
      room.players.splice(idx, 1);
      socket.to(prevId).emit('bar:bottleGone', { actorId: socket.id });
      socket.leave(prevId);
      if (room.players.length === 0) {
        if (room.id !== 'comunitaria-1') rooms.delete(prevId);
      } else {
        io.to(prevId).emit('room:state', serializeRoom(room));
      }
    }
    socket.data.roomId = null;
  }

  // Cambiar el nombre del propio vaso (con filtro ofensivo en salas comunitarias)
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
    if (room.isCommunity && desired && isOffensiveName(desired)) {
      if (typeof ack === 'function') {
        ack({
          ok: false,
          error: 'Ese nombre no está permitido en las salas comunitarias. Elegí otro.'
        });
      }
      return;
    }

    socket.data.customName = desired;
    me.name = makeUniqueNameInRoom(room, desired, socket.id);
    io.to(room.id).emit('room:state', serializeRoom(room));
    if (typeof ack === 'function') ack({ ok: true, name: me.name });
  });

  // Unirse a sala comunitaria (con auto-apertura al llenarse 10/10) o crear/ingresar a una sala por su nombre
  socket.on('room:join', async (payload, ack) => {
    try {
      const wantCommunity = Boolean(payload && payload.autoCommunity);
      const createNew = Boolean(payload && payload.createNew);
      const explicitOnly = Boolean(payload && payload.joinExistingOnly);
      let rawRequestedId = sanitizeRoomId(payload && payload.roomId);

      if (createNew && (!payload.roomId || !String(payload.roomId).trim())) {
        const code = Math.random().toString(36).slice(2, 6);
        rawRequestedId = `sala-${code}`;
      }

      let targetRoomId = rawRequestedId;
      let overflowedCommunity = false;

      if (wantCommunity || rawRequestedId === 'comunitaria') {
        targetRoomId = findAvailableCommunityRoomId(socket.id);
        overflowedCommunity = targetRoomId !== 'comunitaria-1';
      } else if (isCommunityRoomId(rawRequestedId)) {
        const existingComm = rooms.get(rawRequestedId);
        const alreadyIn = existingComm && existingComm.players.some((p) => p.id === socket.id);
        if (existingComm && !alreadyIn && existingComm.players.length >= MAX_PLAYERS_PER_ROOM) {
          targetRoomId = findAvailableCommunityRoomId(socket.id);
          overflowedCommunity = true;
        }
      } else {
        if (createNew && isCommunityRoomId(targetRoomId)) {
          if (typeof ack === 'function') {
            ack({ ok: false, error: 'Elegí otro nombre distinto de "comunitaria" para tu sala nueva.' });
          }
          return;
        }

        const existsWithPlayers = rooms.has(targetRoomId) && rooms.get(targetRoomId).players.length > 0;
        if (createNew && existsWithPlayers) {
          const alreadyIn = rooms.get(targetRoomId).players.some((p) => p.id === socket.id);
          if (!alreadyIn) {
            if (typeof ack === 'function') {
              ack({
                ok: false,
                error: `La sala "${targetRoomId}" ya está abierta. Usá "Ingresar a sala" si la conocés o elegí otro nombre.`
              });
            }
            return;
          }
        }

        if (explicitOnly && !existsWithPlayers) {
          if (typeof ack === 'function') {
            ack({
              ok: false,
              error: `No hay ninguna sala abierta con el nombre "${targetRoomId}". Podés crearla con "Abrir sala nueva".`
            });
          }
          return;
        }

        if (existsWithPlayers) {
          const existingRoom = rooms.get(targetRoomId);
          const alreadyMember = existingRoom.players.some((p) => p.id === socket.id);
          if (!alreadyMember && existingRoom.players.length >= MAX_PLAYERS_PER_ROOM) {
            if (typeof ack === 'function') {
              ack({
                ok: false,
                error: `¡La sala "${targetRoomId}" ya alcanzó el máximo de ${MAX_PLAYERS_PER_ROOM} personas!`
              });
            }
            return;
          }
        }
      }

      const willBeCommunity = isCommunityRoomId(targetRoomId);
      let desiredName = cleanOptionalName(payload && payload.playerName) || socket.data.customName;
      let nameFiltered = false;

      if (willBeCommunity && desiredName && isOffensiveName(desiredName)) {
        if (payload && payload.explicitName) {
          if (typeof ack === 'function') {
            ack({
              ok: false,
              error: 'Ese nombre no está permitido en las salas comunitarias. Elegí otro.'
            });
          }
          return;
        }
        desiredName = '';
        socket.data.customName = '';
        nameFiltered = true;
      }

      if (socket.data.roomId && socket.data.roomId !== targetRoomId) {
        leaveCurrentRoom();
      }

      const room = await getOrCreateRoom(targetRoomId);
      if (desiredName) socket.data.customName = desiredName;

      let me = room.players.find((p) => p.id === socket.id);
      if (me) {
        if (desiredName) {
          me.name = makeUniqueNameInRoom(room, desiredName, socket.id);
        }
      } else {
        const pos = pickInitialGlassPosition(room);
        me = {
          id: socket.id,
          name: makeUniqueNameInRoom(room, desiredName, socket.id),
          nx: pos.nx,
          ny: pos.ny,
          drinkType: 'fernet',
          vesselMode: 'glass',
          rimBurned: false,
          tilted: false,
          iceCount: 0,
          fernet: 0,
          coca: 0,
          foam: 0,
          mix: 0.25,
          tequila: 0,
          hasSalt: false,
          hasLime: false,
          toastingUntil: 0
        };
        room.players.push(me);
      }

      socket.join(targetRoomId);
      socket.data.roomId = targetRoomId;

      const snap = serializeRoom(room);
      if (typeof ack === 'function') {
        ack({
          ok: true,
          meId: socket.id,
          myName: me.name,
          overflowedCommunity,
          nameFiltered,
          room: snap
        });
      }

      io.to(targetRoomId).emit('room:state', snap);
    } catch {
      if (typeof ack === 'function') {
        ack({ ok: false, error: 'Error al conectar con la sala.' });
      }
    }
  });

  function getRoomAndMe() {
    const roomId = socket.data.roomId;
    if (!roomId || !rooms.has(roomId)) return {};
    const room = rooms.get(roomId);
    const me = room.players.find((p) => p.id === socket.id);
    return { room, me };
  }

  // Movimiento en vivo de botellas / accesorios para que toda la sala vea cuando levantás una botella y cuando vuelve a su lugar
  socket.on('bar:bottleMove', (data) => {
    const { room, me } = getRoomAndMe();
    if (!room || !me || !data || !data.tool) return;

    socket.to(room.id).emit('bar:bottleMoved', {
      actorId: me.id,
      actorName: me.name,
      tool: String(data.tool),
      nx: Number(data.nx) || 0,
      ny: Number(data.ny) || 0,
      angle: Number(data.angle) || 0,
      pouring: Boolean(data.pouring)
    });
  });

  socket.on('bar:bottleRelease', (data) => {
    const { room, me } = getRoomAndMe();
    if (!room || !me) return;
    socket.to(room.id).emit('bar:bottleReleased', {
      actorId: me.id,
      tool: data && data.tool ? String(data.tool) : null
    });
  });

  // Cada jugador SOLO puede mover y servir SU propio vaso
  socket.on('glass:move', (data) => {
    const { room, me } = getRoomAndMe();
    if (!room || !me || !data) return;

    me.nx = Math.max(0.06, Math.min(0.94, Number(data.nx) || me.nx));
    me.ny = Math.max(0.36, Math.min(0.96, Number(data.ny) || me.ny));

    socket.to(room.id).emit('glass:moved', {
      id: me.id,
      nx: me.nx,
      ny: me.ny
    });
  });

  socket.on('glass:syncSelf', (data) => {
    const { room, me } = getRoomAndMe();
    if (!room || !me || !data) return;

    if (typeof data.drinkType === 'string' && ['fernet', 'tequila'].includes(data.drinkType)) {
      me.drinkType = data.drinkType;
    }
    if (typeof data.vesselMode === 'string' && ['glass', 'viajero'].includes(data.vesselMode)) {
      me.vesselMode = data.vesselMode;
    }
    if (typeof data.rimBurned === 'boolean') me.rimBurned = data.rimBurned;
    if (typeof data.tilted === 'boolean') me.tilted = data.tilted;
    if (typeof data.iceCount === 'number') me.iceCount = Math.max(0, Math.min(8, Math.round(data.iceCount)));
    if (typeof data.fernet === 'number') me.fernet = Math.max(0, Math.min(0.98, data.fernet));
    if (typeof data.coca === 'number') me.coca = Math.max(0, Math.min(0.98, data.coca));
    if (typeof data.foam === 'number') me.foam = Math.max(0, Math.min(0.42, data.foam));
    if (typeof data.mix === 'number') me.mix = Math.max(0, Math.min(1, data.mix));
    if (typeof data.tequila === 'number') me.tequila = Math.max(0, Math.min(0.98, data.tequila));
    if (typeof data.hasSalt === 'boolean') me.hasSalt = data.hasSalt;
    if (typeof data.hasLime === 'boolean') me.hasLime = data.hasLime;

    socket.to(room.id).emit('glass:updated', serializePlayer(me));
  });

  socket.on('glass:toast', () => {
    const { room, me } = getRoomAndMe();
    if (!room || !me) return;
    me.toastingUntil = Date.now() + 3600;
    io.to(room.id).emit('glass:updated', serializePlayer(me));
  });

  // ---------- Rockola Sincronizada en Tiempo Real de la Sala ----------
  function emitRoomJukebox(room) {
    io.to(room.id).emit('jukebox:sync', serializeJukebox(room));
  }

  socket.on('jukebox:requestSync', () => {
    const { room } = getRoomAndMe();
    if (!room) return;
    socket.emit('jukebox:sync', serializeJukebox(room));
  });

  socket.on('jukebox:select', ({ index }) => {
    const { room, me } = getRoomAndMe();
    if (!room || !me) return;
    const len = room.jukebox.tracks.length;
    if (!len) return;

    const nextIdx = ((Number(index) % len) + len) % len;
    room.jukebox.currentIndex = nextIdx;
    room.jukebox.isPlaying = true;
    room.jukebox.startedAt = Date.now();
    room.jukebox.pausedAtSec = 0;
    room.jukebox.lastActionBy = me.name;
    emitRoomJukebox(room);
  });

  socket.on('jukebox:togglePlay', () => {
    const { room, me } = getRoomAndMe();
    if (!room || !me) return;
    if (room.jukebox.isPlaying) {
      room.jukebox.pausedAtSec = Math.max(0, (Date.now() - room.jukebox.startedAt) / 1000);
      room.jukebox.isPlaying = false;
    } else {
      room.jukebox.startedAt = Date.now() - room.jukebox.pausedAtSec * 1000;
      room.jukebox.isPlaying = true;
    }
    room.jukebox.lastActionBy = me.name;
    emitRoomJukebox(room);
  });

  socket.on('jukebox:addUrlOrSearch', async ({ input }, ack) => {
    const { room, me } = getRoomAndMe();
    if (!room || !me || !input) return;

    const raw = String(input).trim();
    const directId = extractYouTubeId(raw);

    if (directId) {
      const meta = await checkEmbeddable(directId);
      const track = {
        videoId: directId,
        title: (meta && meta.title) || `Video de YouTube (${directId})`,
        channel: (meta && meta.author) || 'YouTube',
        duration: 'YT',
        quote: '«¡Subile un poquito al volumen que este tema pide brindis!»',
        thumbnail: (meta && meta.thumbnail) || `https://i.ytimg.com/vi/${directId}/hqdefault.jpg`,
        addedBy: me.name
      };

      const existingIdx = room.jukebox.tracks.findIndex((t) => t.videoId === directId);
      if (existingIdx !== -1) {
        room.jukebox.tracks[existingIdx].addedBy = me.name;
        room.jukebox.currentIndex = existingIdx;
      } else {
        room.jukebox.tracks.unshift(track);
        room.jukebox.currentIndex = 0;
      }
      room.jukebox.isPlaying = true;
      room.jukebox.startedAt = Date.now();
      room.jukebox.pausedAtSec = 0;
      room.jukebox.lastActionBy = me.name;

      emitRoomJukebox(room);
      if (typeof ack === 'function') ack({ ok: true, track });
      return;
    }

    try {
      const results = await searchYouTube(raw, 5);
      if (results.length > 0) {
        const chosen = {
          ...results[0],
          addedBy: me.name,
          quote: `«Tema elegido por ${me.name} para toda la sala»`
        };
        const existingIdx = room.jukebox.tracks.findIndex((t) => t.videoId === chosen.videoId);
        if (existingIdx !== -1) {
          room.jukebox.tracks[existingIdx].addedBy = me.name;
          room.jukebox.currentIndex = existingIdx;
        } else {
          room.jukebox.tracks.unshift(chosen);
          room.jukebox.currentIndex = 0;
        }
        room.jukebox.isPlaying = true;
        room.jukebox.startedAt = Date.now();
        room.jukebox.pausedAtSec = 0;
        room.jukebox.lastActionBy = me.name;

        emitRoomJukebox(room);
        if (typeof ack === 'function') ack({ ok: true, track: chosen });
        return;
      }
    } catch {
      // ignore
    }

    if (typeof ack === 'function') {
      ack({ ok: false, error: 'No se encontró ese video en YouTube.' });
    }
  });

  socket.on('jukebox:replaceBlocked', async ({ badVideoId }) => {
    const { room } = getRoomAndMe();
    if (!room) return;
    const idx = room.jukebox.tracks.findIndex((t) => t.videoId === badVideoId);
    if (idx === -1) return;
    const bad = room.jukebox.tracks[idx];

    try {
      const alts = await searchYouTube(`${bad.title} letra en vivo`, 2, new Set([badVideoId]));
      if (alts.length > 0) {
        room.jukebox.tracks[idx] = { ...alts[0], addedBy: bad.addedBy, quote: bad.quote };
        room.jukebox.startedAt = Date.now();
        emitRoomJukebox(room);
      }
    } catch {
      // ignore
    }
  });

  socket.on('disconnect', () => {
    leaveCurrentRoom();
  });
});

// Pulso de sincronización en tiempo real cada 5s para salas con música reproduciéndose
setInterval(() => {
  for (const room of rooms.values()) {
    if (room.players.length > 0 && room.jukebox && room.jukebox.isPlaying) {
      io.to(room.id).emit('jukebox:heartbeat', {
        videoId:
          room.jukebox.tracks[room.jukebox.currentIndex] &&
          room.jukebox.tracks[room.jukebox.currentIndex].videoId,
        currentIndex: room.jukebox.currentIndex,
        isPlaying: true,
        elapsedSec: Math.max(0, (Date.now() - room.jukebox.startedAt) / 1000)
      });
    }
  }
}, 5000);

server.listen(PORT, HOST, () => {
  console.log(`🥂 Brindis (Fernet, Tequila & Leo Mattioli) corriendo en http://localhost:${PORT}`);
});
