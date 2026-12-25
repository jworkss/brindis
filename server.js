const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

// Verified fallback list of real Leo Mattioli YouTube videos in case offline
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
const CACHE_TTL_MS = 1000 * 60 * 30; // 30 minutes

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

async function checkEmbeddable(videoId) {
  try {
    const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`;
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
    if (end !== -1) {
      jsonStr = html.slice(start, end);
    }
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
      // fallback regex below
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
    return { source: 'youtube-live-cache', tracks: cachedTracks };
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
            if (chosen) {
              return { ...chosen, quote: item.quote };
            }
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
      return { source: 'youtube-live', tracks: collected };
    }
  } catch {
    // Fall through to fallback
  }

  return {
    source: 'fallback',
    tracks: FALLBACK_TRACKS.map((t) => ({
      ...t,
      thumbnail: `https://i.ytimg.com/vi/${t.videoId}/hqdefault.jpg`
    }))
  };
}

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
      const queryWithLeo = /mattioli|le[oó]n/i.test(q) ? q : `Leo Mattioli ${q}`;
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

  // Static files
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

server.listen(PORT, () => {
  console.log(`🦁 Claudio IA (Edición Fernet & Leo Mattioli) corriendo en http://localhost:${PORT}`);
});
