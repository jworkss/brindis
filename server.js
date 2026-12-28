const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');
const { Server } = require('socket.io');

const db = require('./db');
const paySec = require('./payment-security');

const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  Boolean(process.env.RENDER) ||
  Boolean(process.env.RAILWAY_ENVIRONMENT);
const PUBLIC_BASE_URL = (process.env.PUBLIC_BASE_URL || `http://localhost:${PORT}`).replace(/\/+$/, '');
const PUBLIC_DIR = path.join(__dirname, 'public');
const MAX_PLAYERS_PER_ROOM = 10;

const FREE_DRINKS = new Set(db.DEFAULT_DRINKS);
const ALL_VALID_DRINKS = new Set(db.VIP_DRINKS);
const VIP_ONLY_TOOLS = new Set([
  'gin',
  'tonic',
  'campari',
  'orange',
  'rum',
  'soda',
  'aperol',
  'prosecco',
  'vodka'
]);

// Interruptor para activar o pausar temporalmente la capa Premium / Donaciones sin borrar su código
function isPremiumEnabled() {
  return process.env.ENABLE_PREMIUM_PAYMENTS === 'true';
}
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

// Rate limiters contra fuerza bruta y abuso de endpoints
const authLimiter = new paySec.SlidingRateLimiter(15, 60 * 1000);
const payLimiter = new paySec.SlidingRateLimiter(10, 60 * 1000);
const resetLimiter = new paySec.SlidingRateLimiter(20, 60 * 1000);
const roomPinLimiter = new paySec.SlidingRateLimiter(12, 60 * 1000);

// Control de 1 reset gratuito para invitados sin cuenta (por cookie firmada + hash de IP)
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

// ---------- Filtro de Nombres Ofensivos (activo en salas comunitarias y registro de usuarios) ----------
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

// ---------- Helpers de Autenticación, Cookies e IP ----------
function getClientIp(req) {
  if (process.env.TRUST_PROXY === '1' && req.headers['x-forwarded-for']) {
    return String(req.headers['x-forwarded-for']).split(',')[0].trim();
  }
  return req.socket.remoteAddress || '0.0.0.0';
}

function hashIp(ip) {
  return crypto.createHash('sha256').update(`brindis-ip:${ip}`).digest('hex').slice(0, 24);
}

function getAuthSession(cookieHeader) {
  const cookies = paySec.parseCookies(cookieHeader);
  const rawToken = paySec.unsignCookieValue(cookies.brindis_sid);
  if (!rawToken) return { user: null, rawToken: null, guestId: cookies.brindis_gid || null };
  const user = db.getUserBySessionToken(rawToken);
  return { user, rawToken, guestId: cookies.brindis_gid || null };
}

function getOrIssueGuestId(req, res) {
  const cookies = paySec.parseCookies(req.headers.cookie);
  let gid = paySec.unsignCookieValue(cookies.brindis_gid);
  if (!gid) {
    gid = crypto.randomBytes(16).toString('hex');
    // Reutilizamos firma HMAC mediante cookie HttpOnly para invitados
    const signedCookie = paySec
      .buildSessionSetCookie(gid, IS_PROD)
      .replace(/^brindis_sid=/, 'brindis_gid=');
    res.setHeader('Set-Cookie', signedCookie);
  }
  return gid;
}

function isUserAdmin(user) {
  if (!user || !user.username) return false;
  const rawAdmin = process.env.ADMIN_USERNAME;
  if (IS_PROD && !rawAdmin) return false;
  const expected = String(rawAdmin || 'jay').trim().toLowerCase();
  return Boolean(expected) && user.username.toLowerCase() === expected;
}

function isReservedAdminUsername(rawUsername) {
  const rawAdmin = process.env.ADMIN_USERNAME;
  if (!rawAdmin) return false;
  return String(rawUsername || '').trim().toLowerCase() === String(rawAdmin).trim().toLowerCase();
}

function getPaymentCapabilities() {
  const premiumEnabled = isPremiumEnabled();
  const mpConfigured = Boolean(process.env.MP_ACCESS_TOKEN);
  const stripeConfigured = Boolean(process.env.STRIPE_SECRET_KEY);
  const adminPinRequired = Boolean(String(process.env.ADMIN_SECRET_PIN || '').trim());
  const product = paySec.PRODUCTS_CATALOG.pack_mecenas;
  const donationDestination = paySec.getPinnedDonationDestination();
  return {
    premiumEnabled,
    mpConfigured,
    stripeConfigured,
    adminPinRequired,
    devDemoAllowed: !IS_PROD && !mpConfigured && !stripeConfigured,
    sku: product.sku,
    title: product.title,
    priceArs: product.priceArs,
    priceUsdCents: product.priceUsdCents,
    donationDestination
  };
}

function readRawBody(req, maxBytes = 32768) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        req.destroy();
        reject(new Error('PAYLOAD_TOO_LARGE'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function readJsonBody(req) {
  const raw = await readRawBody(req, 16384);
  if (!raw) return {};
  return JSON.parse(raw);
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
    isVip: Boolean(p.isVip),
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

// ---------- Servidor HTTP + Rutas de Usuarios, Alcoholímetro y Pagos Seguros ----------
function sendJson(res, status, payload) {
  paySec.applySecurityHeaders(res, IS_PROD);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(payload));
}

let io = null;

function notifyUserDonationUpdate(userId) {
  if (!io || !userId) return;
  const freshUser = db.getUserById(userId);
  const latestReceipt = db.getUserLatestDonationReceipt(userId, paySec.signReceiptData);
  const pendingReport = db.getUserPendingDonationReport(userId);
  for (const sock of io.sockets.sockets.values()) {
    if (sock.data.userId === userId) {
      sock.emit('donation:statusChanged', {
        user: freshUser,
        pendingDonationReport: pendingReport,
        latestDonationReceipt: latestReceipt
      });
    }
  }
}

function notifyUserVipUnlocked(userId, updatedUser) {
  if (!io || !userId || !updatedUser) return;
  const latestReceipt = db.getUserLatestDonationReceipt(userId, paySec.signReceiptData);
  for (const sock of io.sockets.sockets.values()) {
    if (sock.data.userId === userId) {
      sock.data.isVip = true;
      sock.data.unlockedDrinks = new Set(updatedUser.unlockedDrinks);
      sock.emit('auth:vipUnlocked', {
        user: updatedUser,
        latestDonationReceipt: latestReceipt
      });

      const rId = sock.data.roomId;
      if (rId && rooms.has(rId)) {
        const room = rooms.get(rId);
        const me = room.players.find((p) => p.id === sock.id);
        if (me) {
          me.isVip = true;
          io.to(rId).emit('room:state', serializeRoom(room));
        }
      }
    }
  }
}

const server = http.createServer(async (req, res) => {
  paySec.applySecurityHeaders(res, IS_PROD);
  const parsedUrl = new URL(req.url, `http://${req.headers.host || `localhost:${PORT}`}`);
  const pathname = parsedUrl.pathname;
  const ip = getClientIp(req);

  try {
    if (pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, rooms: rooms.size });
    }

    // ---------- Vista Previa de Sala en Tiempo Real para la Pantalla de Bienvenida ----------
    if (pathname === '/api/rooms/preview' && req.method === 'GET') {
      const rawSala = (parsedUrl.searchParams.get('sala') || '').trim();
      const targetId = rawSala ? sanitizeRoomId(rawSala) : findAvailableCommunityRoomId();
      const targetRoom = rooms.get(targetId);
      let totalOnline = 0;
      for (const r of rooms.values()) totalOnline += r.players.length;
      return sendJson(res, 200, {
        ok: true,
        roomId: targetId,
        isCommunity: isCommunityRoomId(targetId),
        isPrivate: Boolean(targetRoom && targetRoom.isPrivate),
        count: targetRoom ? targetRoom.players.length : 0,
        maxPlayers: MAX_PLAYERS_PER_ROOM,
        totalOnline
      });
    }

    // ---------- Estado de Sesión, Reset Gratis y Configuración de Donación ----------
    if (pathname === '/api/auth/me' && req.method === 'GET') {
      const { user } = getAuthSession(req.headers.cookie);
      let guestFreeResetsLeft = 1;
      if (!user) {
        const gid = getOrIssueGuestId(req, res);
        const used = guestResetsUsedByGid.has(gid) || guestResetsUsedByIp.has(hashIp(ip));
        guestFreeResetsLeft = used ? 0 : 1;
      }
      return sendJson(res, 200, {
        ok: true,
        user: user || null,
        isAdmin: isUserAdmin(user),
        pendingDonationReport: user ? db.getUserPendingDonationReport(user.id) : null,
        latestDonationReceipt: user ? db.getUserLatestDonationReceipt(user.id, paySec.signReceiptData) : null,
        guestFreeResetsLeft,
        payments: getPaymentCapabilities()
      });
    }

    // ---------- Registro de Usuario ----------
    if (pathname === '/api/auth/register' && req.method === 'POST') {
      if (!paySec.verifyCsrfRequest(req)) {
        return sendJson(res, 403, { ok: false, error: 'Solicitud bloqueada por protección CSRF.' });
      }
      if (!authLimiter.allow(ip)) {
        return sendJson(res, 429, { ok: false, error: 'Demasiados intentos. Esperá un minuto.' });
      }

      const body = await readJsonBody(req);
      const username = String(body.username || '').trim();
      const password = String(body.password || '');

      if (!/^[a-zA-Z0-9_.-]{3,16}$/.test(username)) {
        return sendJson(res, 400, {
          ok: false,
          error: 'El usuario debe tener entre 3 y 16 caracteres (letras, números, guion o punto).'
        });
      }
      if (isOffensiveName(username)) {
        return sendJson(res, 400, {
          ok: false,
          error: 'Ese nombre de usuario no está permitido. Elegí otro.'
        });
      }
      if (password.length < 6 || password.length > 72) {
        return sendJson(res, 400, {
          ok: false,
          error: 'La contraseña debe tener entre 6 y 72 caracteres.'
        });
      }

      // Impedir que terceros registren el nombre de usuario reservado al administrador si hay ADMIN_SECRET_PIN configurado
      if (isReservedAdminUsername(username) && !paySec.verifyAdminSecretPin(body.adminPin)) {
        return sendJson(res, 403, {
          ok: false,
          error: 'Ese nombre de usuario está reservado al administrador del sitio.'
        });
      }

      const created = db.createUser(username, password);
      if (!created.ok) {
        return sendJson(res, 409, created);
      }

      // Rotación de sesión (anti-session-fixation)
      const prevSess = getAuthSession(req.headers.cookie);
      if (prevSess.rawToken) db.deleteSession(prevSess.rawToken);

      const sessionToken = db.createSession(created.user.id);
      res.setHeader('Set-Cookie', paySec.buildSessionSetCookie(sessionToken, IS_PROD));
      return sendJson(res, 201, {
        ok: true,
        user: created.user,
        isAdmin: isUserAdmin(created.user),
        pendingDonationReport: null,
        latestDonationReceipt: null,
        payments: getPaymentCapabilities()
      });
    }

    // ---------- Login de Usuario ----------
    if (pathname === '/api/auth/login' && req.method === 'POST') {
      if (!paySec.verifyCsrfRequest(req)) {
        return sendJson(res, 403, { ok: false, error: 'Solicitud bloqueada por protección CSRF.' });
      }
      if (!authLimiter.allow(ip)) {
        return sendJson(res, 429, { ok: false, error: 'Demasiados intentos. Esperá un minuto.' });
      }

      const body = await readJsonBody(req);
      const auth = db.authenticateUser(body.username, body.password);
      if (!auth.ok) {
        return sendJson(res, 401, auth);
      }

      // Rotación de sesión (anti-session-fixation)
      const prevSess = getAuthSession(req.headers.cookie);
      if (prevSess.rawToken) db.deleteSession(prevSess.rawToken);

      const sessionToken = db.createSession(auth.user.id);
      res.setHeader('Set-Cookie', paySec.buildSessionSetCookie(sessionToken, IS_PROD));
      return sendJson(res, 200, {
        ok: true,
        user: auth.user,
        isAdmin: isUserAdmin(auth.user),
        pendingDonationReport: db.getUserPendingDonationReport(auth.user.id),
        latestDonationReceipt: db.getUserLatestDonationReceipt(auth.user.id, paySec.signReceiptData),
        payments: getPaymentCapabilities()
      });
    }

    // ---------- Cerrar Sesión ----------
    if (pathname === '/api/auth/logout' && req.method === 'POST') {
      if (!paySec.verifyCsrfRequest(req)) {
        return sendJson(res, 403, { ok: false, error: 'Solicitud bloqueada por protección CSRF.' });
      }
      const { rawToken } = getAuthSession(req.headers.cookie);
      if (rawToken) db.deleteSession(rawToken);
      res.setHeader('Set-Cookie', paySec.buildClearSessionCookie(IS_PROD));
      return sendJson(res, 200, { ok: true });
    }

    // ---------- Consumir 1 Reset Gratuito de Alcohol en Sangre (o ilimitado si es VIP) ----------
    if (pathname === '/api/bac/reset' && req.method === 'POST') {
      if (!paySec.verifyCsrfRequest(req)) {
        return sendJson(res, 403, { ok: false, error: 'Solicitud bloqueada por protección CSRF.' });
      }
      if (!resetLimiter.allow(ip)) {
        return sendJson(res, 429, { ok: false, error: 'Esperá unos segundos antes de volver a resetear.' });
      }

      const { user } = getAuthSession(req.headers.cookie);
      if (user) {
        const result = db.consumeBacReset(user.id);
        if (!result.ok) {
          return sendJson(res, 402, result);
        }
        if (io) {
          for (const sock of io.sockets.sockets.values()) {
            if (sock.data.userId === user.id && sock.data.roomId && rooms.has(sock.data.roomId)) {
              const room = rooms.get(sock.data.roomId);
              const me = room.players.find((p) => p.id === sock.id);
              if (me) me.bac = 0;
            }
          }
        }
        return sendJson(res, 200, result);
      }

      const gid = getOrIssueGuestId(req, res);
      const ipHash = hashIp(ip);
      if (guestResetsUsedByGid.has(gid) || guestResetsUsedByIp.has(ipHash)) {
        return sendJson(res, 402, {
          ok: false,
          needsUpgrade: true,
          error:
            'Ya usaste tu 1 reset gratuito. Iniciá sesión y hacé una donación para desbloquear resets ilimitados y más tragos.'
        });
      }

      guestResetsUsedByGid.add(gid);
      guestResetsUsedByIp.add(ipHash);
      return sendJson(res, 200, { ok: true, freeResetsLeft: 0, isVip: false });
    }

    // ---------- Informar Donación Enviada por Transferencia (Ualá / Prex / AstroPay) ----------
    if (pathname === '/api/donations/report' && req.method === 'POST') {
      if (!paySec.verifyCsrfRequest(req)) {
        return sendJson(res, 403, { ok: false, error: 'Solicitud bloqueada por protección CSRF.' });
      }
      if (!payLimiter.allow(ip)) {
        return sendJson(res, 429, { ok: false, error: 'Demasiados intentos. Esperá un minuto.' });
      }

      const { user } = getAuthSession(req.headers.cookie);
      if (!user) {
        return sendJson(res, 401, {
          ok: false,
          needsLogin: true,
          error: 'Iniciá sesión primero para registrar tu donación.'
        });
      }
      if (user.isVip) {
        return sendJson(res, 200, { ok: true, alreadyVip: true, user });
      }

      const body = await readJsonBody(req);
      // Verificación bilateral anti-suplantación: comprobar que el canal/sello que vio el donante coincide con el servidor
      const destCheck = paySec.verifyDisplayedDestination({
        displayedAlias: body.displayedAlias,
        displayedTecitoUrl: body.displayedTecitoUrl,
        displayedSeal: body.displayedSeal
      });
      if (!destCheck.ok) {
        return sendJson(res, 409, destCheck);
      }

      const reported = db.reportManualDonation({
        userId: user.id,
        receiptRef: body.receiptRef,
        amountArs: body.amountArs
      });
      if (!reported.ok) {
        return sendJson(res, 400, reported);
      }

      return sendJson(res, 200, {
        ...reported,
        latestDonationReceipt: db.getUserLatestDonationReceipt(user.id, paySec.signReceiptData)
      });
    }

    // ---------- Preparar Enlace Oficial de Tecito Verificado (Privacidad Bancaria) ----------
    if (pathname === '/api/payments/prepare-tecito-link' && req.method === 'POST') {
      if (!paySec.verifyCsrfRequest(req)) {
        return sendJson(res, 403, { ok: false, error: 'Solicitud bloqueada por protección CSRF.' });
      }
      if (!payLimiter.allow(ip)) {
        return sendJson(res, 429, { ok: false, error: 'Demasiadas solicitudes. Esperá un minuto.' });
      }

      const { user } = getAuthSession(req.headers.cookie);
      if (!user) {
        return sendJson(res, 401, {
          ok: false,
          needsLogin: true,
          error: 'Iniciá sesión primero para vincular la donación de Tecito a tu cuenta.'
        });
      }

      const dest = paySec.getPinnedDonationDestination();
      if (!dest.tecitoUrl || !paySec.isAllowedCheckoutUrl(dest.tecitoUrl)) {
        return sendJson(res, 400, {
          ok: false,
          error: 'Tecito aún no está configurado en TECITO_URL dentro del archivo .env del servidor.'
        });
      }

      return sendJson(res, 200, {
        ok: true,
        checkoutUrl: dest.tecitoUrl,
        conceptCode: user.donationConceptCode
      });
    }

    // ---------- Preparar Enlace Oficial de Stripe con Orden Vinculada al Usuario (client_reference_id) ----------
    if (pathname === '/api/payments/prepare-stripe-link' && req.method === 'POST') {
      if (!paySec.verifyCsrfRequest(req)) {
        return sendJson(res, 403, { ok: false, error: 'Solicitud bloqueada por protección CSRF.' });
      }
      if (!payLimiter.allow(ip)) {
        return sendJson(res, 429, { ok: false, error: 'Demasiadas solicitudes. Esperá un minuto.' });
      }

      const { user } = getAuthSession(req.headers.cookie);
      if (!user) {
        return sendJson(res, 401, {
          ok: false,
          needsLogin: true,
          error: 'Iniciá sesión primero para vincular la donación de Stripe a tu cuenta.'
        });
      }

      const dest = paySec.getPinnedDonationDestination();
      const product = paySec.PRODUCTS_CATALOG.pack_mecenas;

      if (dest.stripePaymentLink) {
        const orderId = db.createPendingTransaction({
          userId: user.id,
          sku: product.sku,
          provider: 'stripe_link',
          amountCents: product.priceUsdCents,
          currency: 'USD'
        });
        const u = new URL(dest.stripePaymentLink);
        u.searchParams.set('client_reference_id', orderId);
        const trackedUrl = u.toString();
        if (!paySec.isAllowedCheckoutUrl(trackedUrl)) {
          return sendJson(res, 400, { ok: false, error: 'Enlace de Stripe rechazado por lista blanca.' });
        }
        return sendJson(res, 200, { ok: true, checkoutUrl: trackedUrl, orderId });
      }

      if (process.env.STRIPE_SECRET_KEY) {
        const orderId = db.createPendingTransaction({
          userId: user.id,
          sku: product.sku,
          provider: 'stripe',
          amountCents: product.priceUsdCents,
          currency: 'USD'
        });
        const checkoutUrl = await paySec.createStripeCheckout({
          orderId,
          product,
          publicBaseUrl: PUBLIC_BASE_URL
        });
        return sendJson(res, 200, { ok: true, checkoutUrl, orderId });
      }

      return sendJson(res, 400, {
        ok: false,
        error: 'Stripe aún no está configurado en el archivo .env del servidor.'
      });
    }

    // ---------- Panel Admin: Listar y Acreditar Donaciones Recibidas (bloqueado en producción) ----------
    if (pathname === '/api/donations/admin/pending' && req.method === 'GET') {
      if (IS_PROD) {
        return sendJson(res, 403, {
          ok: false,
          error: 'La acreditación manual de donaciones está bloqueada en producción.'
        });
      }
      const { user } = getAuthSession(req.headers.cookie);
      if (!isUserAdmin(user)) {
        return sendJson(res, 403, { ok: false, error: 'Acceso reservado al administrador.' });
      }
      return sendJson(res, 200, { ok: true, reports: db.listReportedDonations() });
    }

    if (pathname === '/api/donations/admin/decide' && req.method === 'POST') {
      if (IS_PROD) {
        return sendJson(res, 403, {
          ok: false,
          error: 'La acreditación de donaciones está bloqueada en producción.'
        });
      }
      if (!paySec.verifyCsrfRequest(req)) {
        return sendJson(res, 403, { ok: false, error: 'Solicitud bloqueada por protección CSRF.' });
      }
      const { user } = getAuthSession(req.headers.cookie);
      if (!isUserAdmin(user)) {
        return sendJson(res, 403, { ok: false, error: 'Acceso reservado al administrador.' });
      }

      const body = await readJsonBody(req);
      if (!paySec.verifyAdminSecretPin(body.adminPin)) {
        return sendJson(res, 403, { ok: false, error: 'PIN de seguridad de administrador incorrecto.' });
      }

      const orderId = String(body.orderId || '');
      const action = String(body.action || '');
      if (!orderId) return sendJson(res, 400, { ok: false, error: 'Falta orderId.' });

      if (action === 'approve') {
        const approved = db.approveReportedDonationByOrderId(orderId, user.id);
        if (!approved.ok) return sendJson(res, 404, approved);
        notifyUserVipUnlocked(approved.userId, approved.user);
        return sendJson(res, 200, { ok: true, reports: db.listReportedDonations() });
      }

      if (action === 'reject') {
        const rej = db.rejectReportedDonationByOrderId(
          orderId,
          user.id,
          body.reason || 'No se encontró la transferencia con ese comprobante; verificá el número e intentá de nuevo.'
        );
        if (rej.userId) notifyUserDonationUpdate(rej.userId);
        return sendJson(res, 200, { ok: true, reports: db.listReportedDonations() });
      }

      return sendJson(res, 400, { ok: false, error: 'Acción inválida.' });
    }

    // ---------- Crear Checkout Seguro (Mercado Pago / Stripe, sin tocar tarjetas ni permitir túneles) ----------
    if (pathname === '/api/payments/create-checkout' && req.method === 'POST') {
      if (!paySec.verifyCsrfRequest(req)) {
        return sendJson(res, 403, { ok: false, error: 'Solicitud bloqueada por protección CSRF.' });
      }
      if (!payLimiter.allow(ip)) {
        return sendJson(res, 429, { ok: false, error: 'Demasiadas solicitudes de pago. Esperá un minuto.' });
      }

      const { user } = getAuthSession(req.headers.cookie);
      if (!user) {
        return sendJson(res, 401, {
          ok: false,
          needsLogin: true,
          error: 'Ingresá o creá tu usuario primero para que tus tragos comprados queden guardados en tu cuenta.'
        });
      }
      if (user.isVip) {
        return sendJson(res, 200, { ok: true, alreadyVip: true, user });
      }

      const body = await readJsonBody(req);
      const provider = String(body.provider || '');
      // Precio, moneda y billetera salen EXCLUSIVAMENTE de PRODUCTS_CATALOG y variables del servidor
      const product = paySec.PRODUCTS_CATALOG.pack_mecenas;

      if (provider === 'mercadopago') {
        const orderId = db.createPendingTransaction({
          userId: user.id,
          sku: product.sku,
          provider: 'mercadopago',
          amountCents: Math.round(product.priceArs * 100),
          currency: 'ARS'
        });
        const checkoutUrl = await paySec.createMercadoPagoCheckout({
          orderId,
          product,
          publicBaseUrl: PUBLIC_BASE_URL
        });
        return sendJson(res, 200, { ok: true, checkoutUrl, orderId });
      }

      if (provider === 'stripe') {
        const orderId = db.createPendingTransaction({
          userId: user.id,
          sku: product.sku,
          provider: 'stripe',
          amountCents: product.priceUsdCents,
          currency: 'USD'
        });
        const checkoutUrl = await paySec.createStripeCheckout({
          orderId,
          product,
          publicBaseUrl: PUBLIC_BASE_URL
        });
        return sendJson(res, 200, { ok: true, checkoutUrl, orderId });
      }

      return sendJson(res, 400, { ok: false, error: 'Proveedor de pago inválido.' });
    }

    // ---------- Simulación Local de Desarrollo (BLOQUEADA estrictamente en producción) ----------
    if (pathname === '/api/payments/dev-simulate' && req.method === 'POST') {
      if (IS_PROD) {
        return sendJson(res, 403, {
          ok: false,
          error: 'La simulación y acreditación de donaciones están bloqueadas en producción.'
        });
      }
      if (!paySec.verifyCsrfRequest(req)) {
        return sendJson(res, 403, { ok: false, error: 'Solicitud bloqueada por protección CSRF.' });
      }
      const caps = getPaymentCapabilities();
      if (!caps.devDemoAllowed) {
        return sendJson(res, 403, {
          ok: false,
          error: 'La simulación de desarrollo está deshabilitada cuando hay pasarelas reales o entorno de producción.'
        });
      }

      const { user } = getAuthSession(req.headers.cookie);
      if (!user) {
        return sendJson(res, 401, {
          ok: false,
          needsLogin: true,
          error: 'Ingresá con tu usuario primero para probar el desbloqueo de tragos.'
        });
      }

      const product = paySec.PRODUCTS_CATALOG.pack_mecenas;
      const orderId = db.createPendingTransaction({
        userId: user.id,
        sku: product.sku,
        provider: 'dev-sandbox',
        amountCents: Math.round(product.priceArs * 100),
        currency: 'ARS'
      });
      const approved = db.approveTransactionAndGrantVip({
        orderId,
        providerPaymentId: `dev_${orderId}`,
        collectorVerified: true
      });
      notifyUserVipUnlocked(user.id, approved.user);
      return sendJson(res, 200, { ok: true, user: approved.user });
    }

    // ---------- Webhooks Criptográficos Oficiales (Mercado Pago y Stripe) ----------
    if (pathname === '/api/webhooks/mercadopago' && req.method === 'POST') {
      const raw = await readRawBody(req, 32768);
      const bodyJson = raw ? JSON.parse(raw) : {};
      const verified = await paySec.verifyMercadoPagoWebhook({
        headers: req.headers,
        queryParams: parsedUrl.searchParams,
        bodyJson
      });

      if (verified.approved && verified.orderId) {
        const approved = db.approveTransactionAndGrantVip(verified);
        if (approved.ok && approved.userId && approved.user) {
          notifyUserVipUnlocked(approved.userId, approved.user);
        }
      }
      return sendJson(res, 200, { received: true });
    }

    if (pathname === '/api/webhooks/stripe' && req.method === 'POST') {
      const rawBody = await readRawBody(req, 65536);
      const verified = paySec.verifyStripeWebhook({
        headers: req.headers,
        rawBody
      });

      if (verified.approved && verified.orderId) {
        const approved = db.approveTransactionAndGrantVip(verified);
        if (approved.ok && approved.userId && approved.user) {
          notifyUserVipUnlocked(approved.userId, approved.user);
        }
      }
      return sendJson(res, 200, { received: true });
    }

    if (pathname === '/api/webhooks/tecito' && req.method === 'POST') {
      const rawBody = await readRawBody(req, 32768);
      const verified = paySec.verifyTecitoWebhook({
        headers: req.headers,
        rawBody
      });

      if (verified.approved && verified.conceptCode) {
        const donor = db.findUserByConceptCode(verified.conceptCode);
        if (donor) {
          const product = paySec.PRODUCTS_CATALOG.pack_mecenas;
          const orderId = db.createPendingTransaction({
            userId: donor.id,
            sku: product.sku,
            provider: 'tecito',
            amountCents: Math.round(product.priceArs * 100),
            currency: 'ARS'
          });
          const approved = db.approveTransactionAndGrantVip({
            orderId,
            providerPaymentId: verified.providerPaymentId,
            collectorVerified: true
          });
          if (approved.ok && approved.user) {
            notifyUserVipUnlocked(donor.id, approved.user);
          }
        }
      }
      return sendJson(res, 200, { received: true });
    }

    // ---------- Endpoints de Rockola ----------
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
        const results = await searchYouTube(q, 6, new Set(exclude));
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

    // ---------- Archivos Estáticos ----------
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
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream'
      });
      res.end(content);
    });
  } catch (err) {
    if (err && err.message === 'PAYLOAD_TOO_LARGE') {
      return sendJson(res, 413, { ok: false, error: 'Solicitud demasiado grande.' });
    }
    if (pathname.startsWith('/api/webhooks/')) {
      return sendJson(res, 401, { ok: false, error: err.message || 'Firma de webhook rechazada.' });
    }
    return sendJson(res, 500, { ok: false, error: err.message || 'Error interno del servidor.' });
  }
});

// ---------- Socket.IO ----------
io = new Server(server, {
  cors: {
    origin: IS_PROD ? PUBLIC_BASE_URL : true,
    credentials: true
  }
});

buildCuratedLeoPlaylist().catch(() => {});

io.on('connection', (socket) => {
  const { user } = getAuthSession(socket.request.headers.cookie);
  socket.data.userId = user ? user.id : null;
  socket.data.accountName = user ? user.displayName : '';
  socket.data.isVip = Boolean(user && user.isVip);
  socket.data.unlockedDrinks = new Set(
    !isPremiumEnabled() ? db.VIP_DRINKS : user ? user.unlockedDrinks : db.DEFAULT_DRINKS
  );
  socket.data.initialBac = user ? Number(user.bacLevel) || 0 : 0;
  socket.data.roomId = null;
  socket.data.customName = user ? user.displayName : '';

  function canUseDrink(drinkId) {
    if (!isPremiumEnabled()) return ALL_VALID_DRINKS.has(drinkId);
    return FREE_DRINKS.has(drinkId) || (socket.data.unlockedDrinks && socket.data.unlockedDrinks.has(drinkId));
  }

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
            // Conservamos 90s la sala privada vacía por si el streamer recarga o tiene un microcorte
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

    const desired = cleanOptionalName(playerName) || socket.data.accountName;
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
      // Refrescar permisos del usuario desde DB por si acaba de comprar VIP
      if (socket.data.userId) {
        const freshUser = db.getUserById(socket.data.userId);
        if (freshUser) {
          socket.data.isVip = freshUser.isVip;
          socket.data.unlockedDrinks = new Set(freshUser.unlockedDrinks);
          socket.data.initialBac = freshUser.bacLevel;
        }
      }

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
                  error: '🔒 Esta sala es privada. Ingresá el PIN para entrar.'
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
                  error: '❌ PIN incorrecto para esta sala privada.'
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
      let desiredName =
        cleanOptionalName(payload && payload.playerName) ||
        socket.data.customName ||
        socket.data.accountName;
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
        desiredName = socket.data.accountName || '';
        socket.data.customName = desiredName;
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
        me.isVip = Boolean(socket.data.isVip);
        if (desiredName) {
          me.name = makeUniqueNameInRoom(room, desiredName, socket.id);
        }
      } else {
        const pos = pickInitialGlassPosition(room);
        me = {
          id: socket.id,
          name: makeUniqueNameInRoom(room, desiredName, socket.id),
          isVip: Boolean(socket.data.isVip),
          bac: socket.data.initialBac || 0,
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
          isVip: me.isVip,
          unlockedDrinks: !isPremiumEnabled()
            ? Array.from(ALL_VALID_DRINKS)
            : Array.from(socket.data.unlockedDrinks),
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

  // Movimiento en vivo de botellas / accesorios (validando autorización VIP de botellas)
  socket.on('bar:bottleMove', (data) => {
    const { room, me } = getRoomAndMe();
    if (!room || !me || !data || !data.tool) return;
    const tool = String(data.tool);
    if (!ALLOWED_BAR_TOOLS.has(tool)) return;
    if (isPremiumEnabled() && VIP_ONLY_TOOLS.has(tool) && !socket.data.isVip) return;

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

  // Cada jugador SOLO puede mover y servir SU propio vaso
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

  // Sincronizar nivel de alcohol en sangre del jugador
  socket.on('player:syncBac', (data) => {
    const { room, me } = getRoomAndMe();
    const clamped = Math.max(0, Math.min(3.5, Number(data && data.bac) || 0));
    if (me) me.bac = clamped;
    if (socket.data.userId) {
      db.updateUserBac(socket.data.userId, clamped);
    }
    if (room && me) {
      socket.to(room.id).emit('glass:updated', serializePlayer(me));
    }
  });

  socket.on('glass:syncSelf', (data) => {
    const { room, me } = getRoomAndMe();
    if (!room || !me || !data) return;

    if (typeof data.drinkType === 'string' && ALL_VALID_DRINKS.has(data.drinkType)) {
      // Validación estricta del lado del servidor: no se puede equipar un trago VIP sin haberlo desbloqueado
      me.drinkType = canUseDrink(data.drinkType) ? data.drinkType : 'fernet';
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
      if (socket.data.userId) db.updateUserBac(socket.data.userId, me.bac);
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

  // Choque sonoro en tiempo real entre cualesquiera dos vasos, shots o copas de la sala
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
  console.log(`🥂 Brindis corriendo en http://localhost:${PORT}`);
});
