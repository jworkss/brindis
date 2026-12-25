const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DEFAULT_DRINKS = ['fernet', 'tequila'];
const VIP_DRINKS = ['fernet', 'tequila', 'gintonic', 'campari'];

// ---------- Cifrado de contraseñas con scrypt + comparación en tiempo constante ----------
function hashUserPassword(plainPassword) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(plainPassword), salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyUserPassword(plainPassword, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  const candidate = crypto.scryptSync(String(plainPassword), salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function hashSessionToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

// ---------- Almacenamiento SQLite nativo (con respaldo JSON si Node < 22.5) ----------
let db = null;
try {
  const { DatabaseSync } = require('node:sqlite');
  db = new DatabaseSync(path.join(DATA_DIR, 'brindis.sqlite'));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      is_vip INTEGER NOT NULL DEFAULT 0,
      unlocked_drinks TEXT NOT NULL DEFAULT '["fernet","tequila"]',
      free_resets_left INTEGER NOT NULL DEFAULT 1,
      bac_level REAL NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      sku TEXT NOT NULL,
      provider TEXT NOT NULL,
      provider_payment_id TEXT UNIQUE,
      amount_cents INTEGER NOT NULL,
      currency TEXT NOT NULL,
      collector_verified INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at INTEGER NOT NULL,
      approved_at INTEGER,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);
} catch {
  db = null;
}

// Respaldo JSON en caso de host sin node:sqlite
const JSON_FALLBACK_PATH = path.join(DATA_DIR, 'brindis_store.json');
function readJsonStore() {
  try {
    return JSON.parse(fs.readFileSync(JSON_FALLBACK_PATH, 'utf8'));
  } catch {
    return { users: [], sessions: [], transactions: [] };
  }
}
function writeJsonStore(store) {
  fs.writeFileSync(JSON_FALLBACK_PATH, JSON.stringify(store, null, 2), 'utf8');
}

function formatPublicUser(row) {
  if (!row) return null;
  let unlocked = DEFAULT_DRINKS;
  try {
    unlocked = JSON.parse(row.unlocked_drinks);
  } catch {
    unlocked = row.is_vip ? VIP_DRINKS : DEFAULT_DRINKS;
  }
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    isVip: Boolean(row.is_vip),
    unlockedDrinks: Array.from(new Set([...DEFAULT_DRINKS, ...unlocked])),
    freeResetsLeft: Number(row.free_resets_left ?? 1),
    bacLevel: Number((row.bac_level || 0).toFixed(3))
  };
}

function createUser(rawUsername, plainPassword) {
  const displayName = String(rawUsername || '').trim();
  const username = displayName.toLowerCase();
  const id = crypto.randomUUID();
  const passwordHash = hashUserPassword(plainPassword);
  const now = Date.now();

  if (db) {
    const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (existing) {
      return { ok: false, error: 'Ese nombre de usuario ya está registrado.' };
    }
    db.prepare(
      `INSERT INTO users (id, username, display_name, password_hash, is_vip, unlocked_drinks, free_resets_left, bac_level, created_at)
       VALUES (?, ?, ?, ?, 0, ?, 1, 0, ?)`
    ).run(id, username, displayName, passwordHash, JSON.stringify(DEFAULT_DRINKS), now);

    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    return { ok: true, user: formatPublicUser(row) };
  }

  const store = readJsonStore();
  if (store.users.some((u) => u.username === username)) {
    return { ok: false, error: 'Ese nombre de usuario ya está registrado.' };
  }
  const row = {
    id,
    username,
    display_name: displayName,
    password_hash: passwordHash,
    is_vip: 0,
    unlocked_drinks: JSON.stringify(DEFAULT_DRINKS),
    free_resets_left: 1,
    bac_level: 0,
    created_at: now
  };
  store.users.push(row);
  writeJsonStore(store);
  return { ok: true, user: formatPublicUser(row) };
}

function authenticateUser(rawUsername, plainPassword) {
  const username = String(rawUsername || '').trim().toLowerCase();
  let row = null;

  if (db) {
    row = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  } else {
    row = readJsonStore().users.find((u) => u.username === username) || null;
  }

  if (!row || !verifyUserPassword(plainPassword, row.password_hash)) {
    return { ok: false, error: 'Usuario o contraseña incorrectos.' };
  }
  return { ok: true, user: formatPublicUser(row) };
}

function createSession(userId, ttlMs = 1000 * 60 * 60 * 24 * 14) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const now = Date.now();
  const expiresAt = now + ttlMs;

  if (db) {
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now);
    db.prepare(
      'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
    ).run(tokenHash, userId, expiresAt, now);
  } else {
    const store = readJsonStore();
    store.sessions = store.sessions.filter((s) => s.expires_at >= now);
    store.sessions.push({ token_hash: tokenHash, user_id: userId, expires_at: expiresAt, created_at: now });
    writeJsonStore(store);
  }
  return rawToken;
}

function getUserBySessionToken(rawToken) {
  if (!rawToken) return null;
  const tokenHash = hashSessionToken(rawToken);
  const now = Date.now();

  if (db) {
    const row = db
      .prepare(
        `SELECT u.* FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.expires_at >= ?`
      )
      .get(tokenHash, now);
    return formatPublicUser(row);
  }

  const store = readJsonStore();
  const sess = store.sessions.find((s) => s.token_hash === tokenHash && s.expires_at >= now);
  if (!sess) return null;
  const u = store.users.find((x) => x.id === sess.user_id);
  return formatPublicUser(u);
}

function getUserById(userId) {
  if (!userId) return null;
  if (db) {
    return formatPublicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(userId));
  }
  const u = readJsonStore().users.find((x) => x.id === userId);
  return formatPublicUser(u);
}

function deleteSession(rawToken) {
  if (!rawToken) return;
  const tokenHash = hashSessionToken(rawToken);
  if (db) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
  } else {
    const store = readJsonStore();
    store.sessions = store.sessions.filter((s) => s.token_hash !== tokenHash);
    writeJsonStore(store);
  }
}

function updateUserBac(userId, bacLevel) {
  if (!userId) return;
  const clamped = Math.max(0, Math.min(3.5, Number(bacLevel) || 0));
  if (db) {
    db.prepare('UPDATE users SET bac_level = ? WHERE id = ?').run(clamped, userId);
  } else {
    const store = readJsonStore();
    const u = store.users.find((x) => x.id === userId);
    if (u) {
      u.bac_level = clamped;
      writeJsonStore(store);
    }
  }
}

function consumeBacReset(userId) {
  const user = getUserById(userId);
  if (!user) return { ok: false, error: 'Usuario no encontrado.' };

  if (user.isVip) {
    updateUserBac(userId, 0);
    return { ok: true, freeResetsLeft: user.freeResetsLeft, isVip: true };
  }

  if (user.freeResetsLeft <= 0) {
    return {
      ok: false,
      needsUpgrade: true,
      error: 'Ya usaste tu 1 reset gratuito. Desbloqueá el Pack Mecenas para resets ilimitados y tragos VIP.'
    };
  }

  const nextLeft = user.freeResetsLeft - 1;
  if (db) {
    db.prepare('UPDATE users SET free_resets_left = ?, bac_level = 0 WHERE id = ?').run(nextLeft, userId);
  } else {
    const store = readJsonStore();
    const u = store.users.find((x) => x.id === userId);
    if (u) {
      u.free_resets_left = nextLeft;
      u.bac_level = 0;
      writeJsonStore(store);
    }
  }
  return { ok: true, freeResetsLeft: nextLeft, isVip: false };
}

function createPendingTransaction({ userId, sku, provider, amountCents, currency }) {
  const id = crypto.randomUUID();
  const now = Date.now();
  if (db) {
    db.prepare(
      `INSERT INTO transactions (id, user_id, sku, provider, amount_cents, currency, collector_verified, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, 'pending', ?)`
    ).run(id, userId, sku, provider, amountCents, currency, now);
  } else {
    const store = readJsonStore();
    store.transactions.push({
      id,
      user_id: userId,
      sku,
      provider,
      provider_payment_id: null,
      amount_cents: amountCents,
      currency,
      collector_verified: 0,
      status: 'pending',
      created_at: now,
      approved_at: null
    });
    writeJsonStore(store);
  }
  return id;
}

/**
 * Aprueba de forma idempotente una transacción tras verificar criptográficamente el webhook y la billetera destino.
 */
function approveTransactionAndGrantVip({ orderId, providerPaymentId, collectorVerified }) {
  if (!collectorVerified) {
    return { ok: false, error: 'Billetera receptora no verificada.' };
  }

  const now = Date.now();
  if (db) {
    const alreadyUsed = db
      .prepare('SELECT id FROM transactions WHERE provider_payment_id = ?')
      .get(String(providerPaymentId));
    if (alreadyUsed) {
      return { ok: true, alreadyProcessed: true };
    }

    const tx = db.prepare('SELECT * FROM transactions WHERE id = ?').get(orderId);
    if (!tx) return { ok: false, error: 'Orden inexistente.' };

    db.exec('BEGIN');
    try {
      db.prepare(
        `UPDATE transactions
         SET status = 'approved', provider_payment_id = ?, collector_verified = 1, approved_at = ?
         WHERE id = ?`
      ).run(String(providerPaymentId), now, orderId);

      db.prepare(
        `UPDATE users
         SET is_vip = 1, unlocked_drinks = ?
         WHERE id = ?`
      ).run(JSON.stringify(VIP_DRINKS), tx.user_id);

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return { ok: true, userId: tx.user_id, user: getUserById(tx.user_id) };
  }

  const store = readJsonStore();
  if (store.transactions.some((t) => t.provider_payment_id === String(providerPaymentId))) {
    return { ok: true, alreadyProcessed: true };
  }
  const tx = store.transactions.find((t) => t.id === orderId);
  if (!tx) return { ok: false, error: 'Orden inexistente.' };

  tx.status = 'approved';
  tx.provider_payment_id = String(providerPaymentId);
  tx.collector_verified = 1;
  tx.approved_at = now;

  const u = store.users.find((x) => x.id === tx.user_id);
  if (u) {
    u.is_vip = 1;
    u.unlocked_drinks = JSON.stringify(VIP_DRINKS);
  }
  writeJsonStore(store);
  return { ok: true, userId: tx.user_id, user: formatPublicUser(u) };
}

module.exports = {
  DEFAULT_DRINKS,
  VIP_DRINKS,
  createUser,
  authenticateUser,
  createSession,
  getUserBySessionToken,
  getUserById,
  deleteSession,
  updateUserBac,
  consumeBacReset,
  createPendingTransaction,
  approveTransactionAndGrantVip
};
