const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');
const { Server } = require('socket.io');

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';
const PUBLIC_DIR = path.join(__dirname, 'public');
const MAX_PLAYERS_PER_ROOM = 10;

// Secreto efímero en memoria por instancia para firmar cookies de sesión de invitado (sin exponer claves en repo ni .env)
const INSTANCE_COOKIE_SECRET = crypto.randomBytes(32).toString('hex');

const ALL_VALID_DRINKS = new Set([
  'fernet',
  'agua',
  'tequila',
  'gancia',
  'gintonic',
  'campari',
  'mojito',
  'aperol',
  'destornillador'
]);

const ALLOWED_BAR_TOOLS = new Set([
  'fernet',
  'coca',
  'water',
  'tequila',
  'gancia',
  'sprite',
  'gin',
  'tonic',
  'campari',
  'orange',
  'rum',
  'soda',
  'aperol',
  'prosecco',
  'vodka',
  'salt',
  'lighter'
]);

// ---------- Seguridad HTTP, CSRF, Cookies Firmadas y Rate Limiting ----------
class SlidingRateLimiter {
  constructor(maxRequests, windowMs) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    this.hits = new Map();
  }

  allow(key) {
    const now = Date.now();
    const arr = (this.hits.get(key) || []).filter((t) => now - t < this.windowMs);
    if (arr.length >= this.maxRequests) {
      this.hits.set(key, arr);
      return false;
    }
    arr.push(now);
    this.hits.set(key, arr);
    return true;
  }
}

const resetLimiter = new SlidingRateLimiter(20, 60 * 1000);
const roomPinLimiter = new SlidingRateLimiter(12, 60 * 1000);
const searchLimiter = new SlidingRateLimiter(25, 60 * 1000);

function applySecurityHeaders(res) {
  const csp = [
    "default-src 'self'",
    "script-src 'self' https://www.youtube.com https://s.ytimg.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: https://i.ytimg.com https://*.ytimg.com",
    "frame-src https://www.youtube.com https://www.youtube-nocookie.com",
    "connect-src 'self' ws: wss: https://www.youtube.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'"
  ].join('; ');

  res.setHeader('Content-Security-Policy', csp);
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (IS_PROD) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
}

function verifySameOriginRequest(req) {
  if (req.headers['x-requested-with'] !== 'BrindisApp') return false;
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return false;
    } catch {
      return false;
    }
  }
  return true;
}

function signToken(rawToken) {
  const sig = crypto.createHmac('sha256', INSTANCE_COOKIE_SECRET).update(rawToken).digest('hex');
  return `${rawToken}.${sig}`;
}

function unsignToken(signedVal) {
  if (!signedVal || typeof signedVal !== 'string') return null;
  const idx = signedVal.lastIndexOf('.');
  if (idx === -1) return null;
  const rawToken = signedVal.slice(0, idx);
  const sigHex = signedVal.slice(idx + 1);
  const expectedHex = crypto.createHmac('sha256', INSTANCE_COOKIE_SECRET).update(rawToken).digest('hex');
  if (sigHex.length !== expectedHex.length) return null;
  try {
    const ok = crypto.timingSafeEqual(Buffer.from(sigHex, 'hex'), Buffer.from(expectedHex, 'hex'));
    return ok ? rawToken : null;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  cookieHeader.split(';').forEach((pair) => {
    const eq = pair.indexOf('=');
    if (eq === -1) return;
    const k = pair.slice(0, eq).trim();
    const v = pair.slice(eq + 1).trim();
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  });
  return out;
}

function getOrIssueGuestId(req, res) {
  const cookies = parseCookies(req.headers.cookie);
  let gid = unsignToken(cookies.brindis_gid);
  if (!gid) {
    gid = crypto.randomBytes(16).toString('hex');
    const signed = encodeURIComponent(signToken(gid));
    const parts = [
      `brindis_gid=${signed}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      `Max-Age=${60 * 60 * 24 * 7}`
    ];
    if (IS_PROD) parts.push('Secure');
    res.setHeader('Set-Cookie', parts.join('; '));
  }
  return gid;
}

function getClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (IS_PROD && xff) {
    return String(xff).split(',')[0].trim();
  }
  return (req.socket && req.socket.remoteAddress) || '0.0.0.0';
}

function hashIp(ip) {
  return crypto.createHash('sha256').update(`brindis-ip:${ip}`).digest('hex').slice(0, 24);
}

// Control de 1 reset gratuito por sesión (por cookie HttpOnly firmada + hash de IP)
const guestResetsUsedByGid = new Set();
const guestResetsUsedByIp = new Set();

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

// ---------- Extracción Pública de Temas desde YouTube para la Rocola ----------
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

// ---------- Gestión de Salas (Comunitarias auto-escalables + Salas por nombre/PIN, máx 10) ----------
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
    { nx: 0.50, ny: 0.88 },
    { nx: 0.39, ny: 0.88 },
    { nx: 0.61, ny: 0.88 },
    { nx: 0.29, ny: 0.88 },
    { nx: 0.71, ny: 0.88 },
    { nx: 0.44, ny: 0.72 },
    { nx: 0.56, ny: 0.72 },
    { nx: 0.34, ny: 0.72 },
    { nx: 0.66, ny: 0.72 },
    { nx: 0.50, ny: 0.58 }
  ];
  return presets[room.players.length % presets.length];
}

async function getOrCreateRoom(roomId) {
  if (rooms.has(roomId)) {
    const existing = rooms.get(roomId);
    if (existing.cleanupTimer) {
      clearTimeout(existing.cleanupTimer);
      existing.cleanupTimer = null;
    }
    return existing;
  }
  const playlistData = await buildCuratedLeoPlaylist();
  const room = {
    id: roomId,
    isCommunity: isCommunityRoomId(roomId),
    isPrivate: false,
    pinSalt: null,
    pinHash: null,
    cleanupTimer: null,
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

function setRoomPin(room, rawPin) {
  const cleaned = String(rawPin || '').trim();
  if (!cleaned || room.isCommunity) {
    room.isPrivate = false;
    room.pinSalt = null;
    room.pinHash = null;
    return;
  }
  const salt = crypto.randomBytes(12).toString('hex');
  const hash = crypto.createHash('sha256').update(`${salt}:${cleaned}`).digest('hex');
  room.isPrivate = true;
  room.pinSalt = salt;
  room.pinHash = hash;
}

function verifyRoomPin(room, candidatePin) {
  if (!room || !room.isPrivate || !room.pinHash || !room.pinSalt) return true;
  const cleaned = String(candidatePin || '').trim();
  if (!cleaned) return false;
  const candidateHash = crypto.createHash('sha256').update(`${room.pinSalt}:${cleaned}`).digest('hex');
  const a = Buffer.from(room.pinHash, 'hex');
  const b = Buffer.from(candidateHash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function serializePlayer(p) {
  return {
    id: p.id,
    name: p.name,
    bac: Number((p.bac || 0).toFixed(2)),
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
    gin: Number((p.gin || 0).toFixed(4)),
    tonic: Number((p.tonic || 0).toFixed(4)),
    campari: Number((p.campari || 0).toFixed(4)),
    orange: Number((p.orange || 0).toFixed(4)),
    primaryFill: Number((p.primaryFill || 0).toFixed(4)),
    mixerFill: Number((p.mixerFill || 0).toFixed(4)),
    hasGarnish: Boolean(p.hasGarnish),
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
    isPrivate: Boolean(room.isPrivate),
    maxPlayers: MAX_PLAYERS_PER_ROOM,
    players: room.players.map(serializePlayer),
    jukebox: serializeJukebox(room)
  };
}

// ---------- Servidor HTTP Estático + Endpoints Internos Mínimos ----------
function sendJson(res, status, payload) {
  applySecurityHeaders(res);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(payload));
}

const server = http.createServer(async (req, res) => {
  applySecurityHeaders(res);
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;
  const ip = getClientIp(req);

  try {
    // Estado inicial de reset gratuito de agua para la sesión actual
    if (pathname === '/session/status' && req.method === 'GET') {
      const gid = getOrIssueGuestId(req, res);
      const used = guestResetsUsedByGid.has(gid) || guestResetsUsedByIp.has(hashIp(ip));
      return sendJson(res, 200, {
        ok: true,
        freeResetsLeft: used ? 0 : 1
      });
    }

    // Consumir 1 Reset Gratuito de Alcohol en Sangre
    if (pathname === '/session/bac-reset' && req.method === 'POST') {
      if (!verifySameOriginRequest(req)) {
        return sendJson(res, 403, { ok: false, error: 'Solicitud no autorizada.' });
      }
      if (!resetLimiter.allow(ip)) {
        return sendJson(res, 429, { ok: false, error: 'Esperá unos segundos antes de volver a resetear.' });
      }

      const gid = getOrIssueGuestId(req, res);
      const ipHash = hashIp(ip);
      if (guestResetsUsedByGid.has(gid) || guestResetsUsedByIp.has(ipHash)) {
        return sendJson(res, 400, {
          ok: false,
          exhausted: true,
          error: 'Ya usaste tu reset gratuito de agua en esta sesión.'
        });
      }

      guestResetsUsedByGid.add(gid);
      guestResetsUsedByIp.add(ipHash);
      return sendJson(res, 200, { ok: true, freeResetsLeft: 0 });
    }

    // Lista curada inicial para la Rocola
    if (pathname === '/jukebox/tracks' && req.method === 'GET') {
      const data = await buildCuratedLeoPlaylist();
      return sendJson(res, 200, data);
    }

    // Archivos estáticos de /public
    let safePath = pathname === '/' ? '/index.html' : pathname;
    safePath = path.normalize(safePath).replace(/^(\.\.[/\\])+/, '');
    const filePath = path.join(PUBLIC_DIR, safePath);

    if (!filePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Forbidden');
    }

    fs.readFile(filePath, (err, content) => {
      if (err) {
        res.writeHead(err.code === 'ENOENT' ? 404 : 500, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end(err.code === 'ENOENT' ? 'No encontrado' : 'Error interno');
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream'
      });
      res.end(content);
    });
  } catch {
    return sendJson(res, 500, { ok: false, error: 'Error interno del servidor.' });
  }
});

// ---------- Socket.IO ----------
const io = new Server(server);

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
        if (room.id !== 'comunitaria-1') {
          if (room.isPrivate) {
            if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
            room.cleanupTimer = setTimeout(() => {
              const cur = rooms.get(prevId);
              if (cur && cur.players.length === 0) rooms.delete(prevId);
            }, 90000);
            if (typeof room.cleanupTimer.unref === 'function') room.cleanupTimer.unref();
          } else {
            rooms.delete(prevId);
          }
        }
      } else {
        io.to(prevId).emit('room:state', serializeRoom(room));
      }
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

  socket.on('room:join', async (payload, ack) => {
    try {
      const wantCommunity = Boolean(payload && payload.autoCommunity);
      const createNew = Boolean(payload && payload.createNew);
      const explicitOnly = Boolean(payload && payload.joinExistingOnly);
      const rawPin = String((payload && payload.roomPin) || '').trim();
      const wantPrivate = Boolean(createNew && ((payload && payload.isPrivate) || rawPin.length > 0));
      let rawRequestedId = sanitizeRoomId(payload && payload.roomId);

      if (createNew && wantPrivate && (rawPin.length < 3 || rawPin.length > 16)) {
        if (typeof ack === 'function') {
          ack({
            ok: false,
            error: 'Elegí un PIN de 3 a 16 caracteres para crear tu sala privada.'
          });
        }
        return;
      }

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
        if (createNew) {
          if (typeof ack === 'function') {
            ack({ ok: false, error: 'Elegí otro nombre distinto de "comunitaria" para tu sala nueva.' });
          }
          return;
        }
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

        const existingRoom = rooms.get(targetRoomId);
        const existsWithPlayers = Boolean(existingRoom && existingRoom.players.length > 0);
        const existsReservedPrivate = Boolean(existingRoom && existingRoom.isPrivate);

        if (createNew && (existsWithPlayers || existsReservedPrivate)) {
          const alreadyIn = existsWithPlayers && existingRoom.players.some((p) => p.id === socket.id);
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

        if (explicitOnly && !existsWithPlayers && !existsReservedPrivate) {
          if (typeof ack === 'function') {
            ack({
              ok: false,
              error: `No hay ninguna sala abierta con el nombre "${targetRoomId}". Podés crearla con "Abrir sala nueva".`
            });
          }
          return;
        }

        if (existingRoom) {
          const alreadyMember = existingRoom.players.some((p) => p.id === socket.id);
          if (existingRoom.isPrivate && !alreadyMember) {
            if (!rawPin) {
              if (typeof ack === 'function') {
                ack({
                  ok: false,
                  needsPin: true,
                  roomId: targetRoomId,
                  error: 'Esta sala es privada. Ingresá el PIN para entrar.'
                });
              }
              return;
            }
            const sockIp = getClientIp(socket.request);
            if (!roomPinLimiter.allow(sockIp)) {
              if (typeof ack === 'function') {
                ack({
                  ok: false,
                  needsPin: true,
                  roomId: targetRoomId,
                  error: 'Demasiados intentos de PIN. Esperá un minuto.'
                });
              }
              return;
            }
            if (!verifyRoomPin(existingRoom, rawPin)) {
              if (typeof ack === 'function') {
                ack({
                  ok: false,
                  needsPin: true,
                  roomId: targetRoomId,
                  error: 'PIN incorrecto para esta sala privada.'
                });
              }
              return;
            }
          }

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
      if (createNew && !room.isCommunity) {
        setRoomPin(room, wantPrivate ? rawPin : '');
      }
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
          bac: 0,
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
          gin: 0,
          tonic: 0,
          campari: 0,
          orange: 0,
          primaryFill: 0,
          mixerFill: 0,
          hasGarnish: false,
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
          unlockedDrinks: Array.from(ALL_VALID_DRINKS),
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

  socket.on('bar:bottleMove', (data) => {
    const { room, me } = getRoomAndMe();
    if (!room || !me || !data || !data.tool) return;
    const tool = String(data.tool);
    if (!ALLOWED_BAR_TOOLS.has(tool)) return;

    socket.to(room.id).emit('bar:bottleMoved', {
      actorId: me.id,
      actorName: me.name,
      tool,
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

  socket.on('glass:move', (data) => {
    const { room, me } = getRoomAndMe();
    if (!room || !me || !data) return;

    me.nx = Math.max(0.04, Math.min(0.96, Number(data.nx) || me.nx));
    me.ny = Math.max(0.16, Math.min(0.97, Number(data.ny) || me.ny));

    socket.to(room.id).emit('glass:moved', {
      id: me.id,
      nx: me.nx,
      ny: me.ny
    });
  });

  socket.on('player:syncBac', (data) => {
    const { room, me } = getRoomAndMe();
    const clamped = Math.max(0, Math.min(3.5, Number(data && data.bac) || 0));
    if (me) me.bac = clamped;
    if (room && me) {
      socket.to(room.id).emit('glass:updated', serializePlayer(me));
    }
  });

  socket.on('glass:syncSelf', (data) => {
    const { room, me } = getRoomAndMe();
    if (!room || !me || !data) return;

    if (typeof data.drinkType === 'string' && ALL_VALID_DRINKS.has(data.drinkType)) {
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
    if (typeof data.gin === 'number') me.gin = Math.max(0, Math.min(0.98, data.gin));
    if (typeof data.tonic === 'number') me.tonic = Math.max(0, Math.min(0.98, data.tonic));
    if (typeof data.campari === 'number') me.campari = Math.max(0, Math.min(0.98, data.campari));
    if (typeof data.orange === 'number') me.orange = Math.max(0, Math.min(0.98, data.orange));
    if (typeof data.primaryFill === 'number') me.primaryFill = Math.max(0, Math.min(0.98, data.primaryFill));
    if (typeof data.mixerFill === 'number') me.mixerFill = Math.max(0, Math.min(0.98, data.mixerFill));
    if (typeof data.hasGarnish === 'boolean') me.hasGarnish = data.hasGarnish;
    if (typeof data.bac === 'number') {
      me.bac = Math.max(0, Math.min(3.5, data.bac));
    }

    socket.to(room.id).emit('glass:updated', serializePlayer(me));
  });

  socket.on('glass:toast', () => {
    const { room, me } = getRoomAndMe();
    if (!room || !me) return;
    me.toastingUntil = Date.now() + 3600;
    io.to(room.id).emit('glass:updated', serializePlayer(me));
    socket.to(room.id).emit('glass:toasted', {
      actorId: me.id,
      actorName: me.name
    });
  });

  socket.on('glass:bump', (data) => {
    const { room, me } = getRoomAndMe();
    if (!room || !me || !data) return;
    const now = Date.now();
    if (now - (socket.data.lastBumpAt || 0) < 220) return;
    socket.data.lastBumpAt = now;

    const target = room.players.find((p) => p.id === String(data.targetId || ''));
    if (!target || target.id === me.id) return;
    const intensity = Math.max(0.2, Math.min(1, Number(data.intensity) || 0.65));

    socket.to(room.id).emit('glass:bumped', {
      aId: me.id,
      bId: target.id,
      aName: me.name,
      bName: target.name,
      aType: me.drinkType || 'fernet',
      bType: target.drinkType || 'fernet',
      aVessel: me.vesselMode || 'glass',
      bVessel: target.vesselMode || 'glass',
      intensity
    });
  });

  // ---------- Rocola Sincronizada en Tiempo Real de la Sala ----------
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

    const sockIp = getClientIp(socket.request);
    if (!searchLimiter.allow(sockIp)) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Esperá unos segundos antes de buscar otro tema.' });
      return;
    }

    const raw = String(input).trim().slice(0, 140);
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
  console.log('🥂 Brindis activo');
});
