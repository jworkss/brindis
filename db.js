const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DEFAULT_DRINKS = ['fernet', 'agua', 'tequila', 'gancia'];
const VIP_DRINKS = [
  'fernet',
  'agua',
  'tequila',
  'gancia',
  'gintonic',
  'campari',
  'mojito',
  'aperol',
  'destornillador'
];

// ---------- Cifrado de contraseñas con scrypt + protección contra enumeración por tiempo ----------
function hashUserPassword(plainPassword) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(plainPassword), salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

const DUMMY_PASSWORD_HASH = hashUserPassword('brindis_dummy_constant_time_guard');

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

// Código único de concepto por usuario (vincula la transferencia bancaria/MP con su cuenta exacta)
function buildUserConceptCode(userId) {
  const digest = crypto
    .createHash('sha256')
    .update(`brindis-concept:${userId}`)
    .digest('hex')
    .slice(0, 6)
    .toUpperCase();
  return `BRINDIS-${digest}`;
}

function computeReceiptFingerprint(rawReceipt) {
  const alnum = String(rawReceipt || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '');
  if (alnum.length < 4) return null;
  const hash = crypto.createHash('sha256').update(`receipt:${alnum}`).digest('hex').slice(0, 40);
  return `manual_fp:${hash}`;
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
      receipt_display TEXT,
      concept_code TEXT,
      resolution_note TEXT,
      amount_cents INTEGER NOT NULL,
      currency TEXT NOT NULL,
      collector_verified INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at INTEGER NOT NULL,
      approved_at INTEGER,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      actor_user_id TEXT,
      target_order_id TEXT,
      details TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
  `);

  // Migraciones suaves para tablas creadas en commits previos
  for (const colSql of [
    'ALTER TABLE transactions ADD COLUMN receipt_display TEXT',
    'ALTER TABLE transactions ADD COLUMN concept_code TEXT',
    'ALTER TABLE transactions ADD COLUMN resolution_note TEXT'
  ]) {
    try {
      db.exec(colSql);
    } catch {
      // columna ya existe
    }
  }
} catch {
  db = null;
}

// Respaldo JSON en caso de host sin node:sqlite
const JSON_FALLBACK_PATH = path.join(DATA_DIR, 'brindis_store.json');
function readJsonStore() {
  try {
    const parsed = JSON.parse(fs.readFileSync(JSON_FALLBACK_PATH, 'utf8'));
    if (!Array.isArray(parsed.audit_logs)) parsed.audit_logs = [];
    return parsed;
  } catch {
    return { users: [], sessions: [], transactions: [], audit_logs: [] };
  }
}
function writeJsonStore(store) {
  fs.writeFileSync(JSON_FALLBACK_PATH, JSON.stringify(store, null, 2), 'utf8');
}

function recordAuditLog({ eventType, actorUserId = null, targetOrderId = null, details = '' }) {
  const id = crypto.randomUUID();
  const now = Date.now();
  const safeDetails = String(details || '').slice(0, 280);
  if (db) {
    db.prepare(
      `INSERT INTO audit_logs (id, event_type, actor_user_id, target_order_id, details, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(id, eventType, actorUserId, targetOrderId, safeDetails, now);
    return;
  }
  const store = readJsonStore();
  store.audit_logs.push({
    id,
    event_type: eventType,
    actor_user_id: actorUserId,
    target_order_id: targetOrderId,
    details: safeDetails,
    created_at: now
  });
  writeJsonStore(store);
}

function formatPublicUser(row) {
  if (!row) return null;
  let unlocked = DEFAULT_DRINKS;
  try {
    unlocked = JSON.parse(row.unlocked_drinks);
  } catch {
    unlocked = row.is_vip ? VIP_DRINKS : DEFAULT_DRINKS;
  }
  const baseSet = row.is_vip ? VIP_DRINKS : DEFAULT_DRINKS;
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    donationConceptCode: buildUserConceptCode(row.id),
    isVip: Boolean(row.is_vip),
    unlockedDrinks: Array.from(new Set([...baseSet, ...unlocked])),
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

  if (!row) {
    // Ejecutar scrypt dummy para mantener tiempo de respuesta constante y evitar enumeración de cuentas
    verifyUserPassword(plainPassword, DUMMY_PASSWORD_HASH);
    return { ok: false, error: 'Usuario o contraseña incorrectos.' };
  }

  if (!verifyUserPassword(plainPassword, row.password_hash)) {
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
      error: 'Ya usaste tu 1 reset gratuito. Con una donación desbloqueás resets ilimitados y todos los tragos.'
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
  const conceptCode = buildUserConceptCode(userId);
  if (db) {
    db.prepare(
      `INSERT INTO transactions (id, user_id, sku, provider, concept_code, amount_cents, currency, collector_verified, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'pending', ?)`
    ).run(id, userId, sku, provider, conceptCode, amountCents, currency, now);
  } else {
    const store = readJsonStore();
    store.transactions.push({
      id,
      user_id: userId,
      sku,
      provider,
      provider_payment_id: null,
      receipt_display: null,
      concept_code: conceptCode,
      resolution_note: null,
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

    recordAuditLog({
      eventType: 'WEBHOOK_OR_GATEWAY_APPROVED',
      actorUserId: tx.user_id,
      targetOrderId: orderId,
      details: `provider=${tx.provider};paymentId=${providerPaymentId}`
    });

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
  recordAuditLog({
    eventType: 'WEBHOOK_OR_GATEWAY_APPROVED',
    actorUserId: tx.user_id,
    targetOrderId: orderId,
    details: `provider=${tx.provider};paymentId=${providerPaymentId}`
  });
  return { ok: true, userId: tx.user_id, user: formatPublicUser(u) };
}

function extractReceiptLabel(row) {
  if (row && row.receipt_display) return row.receipt_display;
  const raw = String((row && row.provider_payment_id) || '');
  const parts = raw.split(':');
  return parts.length >= 3 ? parts.slice(2).join(':') : raw;
}

function maskReceiptForDonorReceipt(label) {
  const s = String(label || '').trim();
  if (s.length <= 4) return s;
  return `${s.slice(0, 2)}•••${s.slice(-3)}`;
}

function getUserPendingDonationReport(userId) {
  if (!userId) return null;
  if (db) {
    const row = db
      .prepare(
        `SELECT id, provider_payment_id, receipt_display, concept_code, amount_cents, created_at
         FROM transactions
         WHERE user_id = ? AND status = 'reported'
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(userId);
    if (!row) return null;
    return {
      orderId: row.id,
      receiptCode: `REC-${row.id.slice(0, 8).toUpperCase()}`,
      conceptCode: row.concept_code || buildUserConceptCode(userId),
      receiptRef: extractReceiptLabel(row),
      amountArs: Math.round((row.amount_cents || 0) / 100),
      createdAt: row.created_at
    };
  }

  const store = readJsonStore();
  const row = store.transactions
    .filter((t) => t.user_id === userId && t.status === 'reported')
    .sort((a, b) => b.created_at - a.created_at)[0];
  if (!row) return null;
  return {
    orderId: row.id,
    receiptCode: `REC-${row.id.slice(0, 8).toUpperCase()}`,
    conceptCode: row.concept_code || buildUserConceptCode(userId),
    receiptRef: extractReceiptLabel(row),
    amountArs: Math.round((row.amount_cents || 0) / 100),
    createdAt: row.created_at
  };
}

/**
 * Devuelve al donante el estado verificable y comprobante digital firmado de su última transacción.
 */
function getUserLatestDonationReceipt(userId, signSealFn = null) {
  if (!userId) return null;
  let row = null;
  if (db) {
    row = db
      .prepare(
        `SELECT * FROM transactions
         WHERE user_id = ? AND status IN ('reported', 'approved', 'rejected')
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(userId);
  } else {
    row = readJsonStore()
      .transactions.filter((t) => t.user_id === userId && ['reported', 'approved', 'rejected'].includes(t.status))
      .sort((a, b) => b.created_at - a.created_at)[0];
  }
  if (!row) return null;

  const receiptCode = `REC-${row.id.slice(0, 8).toUpperCase()}`;
  const conceptCode = row.concept_code || buildUserConceptCode(userId);
  const sealPayload = `${receiptCode}|${userId}|${row.status}|${row.approved_at || row.created_at}`;
  const digitalSeal =
    typeof signSealFn === 'function' ? signSealFn(sealPayload).slice(0, 16).toUpperCase() : null;

  return {
    orderId: row.id,
    receiptCode,
    conceptCode,
    provider: row.provider,
    status: row.status,
    maskedRef: maskReceiptForDonorReceipt(extractReceiptLabel(row)),
    resolutionNote: row.resolution_note || '',
    createdAt: row.created_at,
    approvedAt: row.approved_at || null,
    digitalSeal
  };
}

function reportManualDonation({ userId, receiptRef, amountArs }) {
  const cleanRef = String(receiptRef || '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, 64);

  const fingerprint = computeReceiptFingerprint(cleanRef);
  if (cleanRef.length < 4 || !fingerprint) {
    return {
      ok: false,
      error: 'Ingresá al menos 4 letras o números reales del comprobante de operación.'
    };
  }

  const existingPending = getUserPendingDonationReport(userId);
  if (existingPending) {
    return {
      ok: true,
      alreadyReported: true,
      report: existingPending
    };
  }

  // Protección anti-fraude / anti-reuso: impedir que dos cuentas distintas reclamen el mismo N° de comprobante
  if (db) {
    const duplicate = db
      .prepare('SELECT id, user_id FROM transactions WHERE provider_payment_id = ?')
      .get(fingerprint);
    if (duplicate) {
      return {
        ok: false,
        error: 'Ese número de comprobante ya fue utilizado o registrado en otra operación.'
      };
    }
  } else {
    const store = readJsonStore();
    if (store.transactions.some((t) => t.provider_payment_id === fingerprint)) {
      return {
        ok: false,
        error: 'Ese número de comprobante ya fue utilizado o registrado en otra operación.'
      };
    }
  }

  const id = crypto.randomUUID();
  const now = Date.now();
  const conceptCode = buildUserConceptCode(userId);
  const amountCents = Math.max(100, Math.round((Number(amountArs) || 2000) * 100));

  if (db) {
    db.prepare(
      `INSERT INTO transactions (id, user_id, sku, provider, provider_payment_id, receipt_display, concept_code, amount_cents, currency, collector_verified, status, created_at)
       VALUES (?, ?, 'donacion_brindis', 'transferencia_directa', ?, ?, ?, ?, 'ARS', 0, 'reported', ?)`
    ).run(id, userId, fingerprint, cleanRef, conceptCode, amountCents, now);
  } else {
    const store = readJsonStore();
    store.transactions.push({
      id,
      user_id: userId,
      sku: 'donacion_brindis',
      provider: 'transferencia_directa',
      provider_payment_id: fingerprint,
      receipt_display: cleanRef,
      concept_code: conceptCode,
      resolution_note: null,
      amount_cents: amountCents,
      currency: 'ARS',
      collector_verified: 0,
      status: 'reported',
      created_at: now,
      approved_at: null
    });
    writeJsonStore(store);
  }

  recordAuditLog({
    eventType: 'DONATION_REPORTED',
    actorUserId: userId,
    targetOrderId: id,
    details: `concept=${conceptCode};fp=${fingerprint.slice(-12)}`
  });

  return {
    ok: true,
    report: {
      orderId: id,
      receiptCode: `REC-${id.slice(0, 8).toUpperCase()}`,
      conceptCode,
      receiptRef: cleanRef,
      amountArs: Math.round(amountCents / 100),
      createdAt: now
    }
  };
}

function listReportedDonations() {
  if (db) {
    const rows = db
      .prepare(
        `SELECT t.id, t.user_id, t.provider_payment_id, t.receipt_display, t.concept_code, t.amount_cents, t.created_at, u.username, u.display_name
         FROM transactions t
         JOIN users u ON u.id = t.user_id
         WHERE t.status = 'reported'
         ORDER BY t.created_at ASC`
      )
      .all();
    return rows.map((r) => ({
      orderId: r.id,
      receiptCode: `REC-${r.id.slice(0, 8).toUpperCase()}`,
      userId: r.user_id,
      username: r.username,
      displayName: r.display_name,
      conceptCode: r.concept_code || buildUserConceptCode(r.user_id),
      receiptRef: extractReceiptLabel(r),
      amountArs: Math.round((r.amount_cents || 0) / 100),
      createdAt: r.created_at
    }));
  }

  const store = readJsonStore();
  return store.transactions
    .filter((t) => t.status === 'reported')
    .map((t) => {
      const u = store.users.find((x) => x.id === t.user_id);
      return {
        orderId: t.id,
        receiptCode: `REC-${t.id.slice(0, 8).toUpperCase()}`,
        userId: t.user_id,
        username: u ? u.username : 'usuario',
        displayName: u ? u.display_name : 'Usuario',
        conceptCode: t.concept_code || buildUserConceptCode(t.user_id),
        receiptRef: extractReceiptLabel(t),
        amountArs: Math.round((t.amount_cents || 0) / 100),
        createdAt: t.created_at
      };
    });
}

function approveReportedDonationByOrderId(orderId, adminUserId = null) {
  if (db) {
    const tx = db.prepare("SELECT * FROM transactions WHERE id = ? AND status = 'reported'").get(orderId);
    if (!tx) return { ok: false, error: 'Aviso de donación no encontrado o ya procesado.' };
    const now = Date.now();
    db.exec('BEGIN');
    try {
      db.prepare(
        `UPDATE transactions
         SET status = 'approved', collector_verified = 1, resolution_note = 'Verificada en billetera oficial', approved_at = ?
         WHERE id = ?`
      ).run(now, orderId);
      db.prepare('UPDATE users SET is_vip = 1, unlocked_drinks = ? WHERE id = ?').run(
        JSON.stringify(VIP_DRINKS),
        tx.user_id
      );
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    recordAuditLog({
      eventType: 'ADMIN_APPROVED_DONATION',
      actorUserId: adminUserId,
      targetOrderId: orderId,
      details: `beneficiary=${tx.user_id}`
    });
    return { ok: true, userId: tx.user_id, user: getUserById(tx.user_id) };
  }

  const store = readJsonStore();
  const tx = store.transactions.find((t) => t.id === orderId && t.status === 'reported');
  if (!tx) return { ok: false, error: 'Aviso de donación no encontrado o ya procesado.' };
  tx.status = 'approved';
  tx.collector_verified = 1;
  tx.resolution_note = 'Verificada en billetera oficial';
  tx.approved_at = Date.now();
  const u = store.users.find((x) => x.id === tx.user_id);
  if (u) {
    u.is_vip = 1;
    u.unlocked_drinks = JSON.stringify(VIP_DRINKS);
  }
  writeJsonStore(store);
  recordAuditLog({
    eventType: 'ADMIN_APPROVED_DONATION',
    actorUserId: adminUserId,
    targetOrderId: orderId,
    details: `beneficiary=${tx.user_id}`
  });
  return { ok: true, userId: tx.user_id, user: formatPublicUser(u) };
}

function rejectReportedDonationByOrderId(orderId, adminUserId = null, reason = 'No se encontró la transferencia en la billetera') {
  const safeReason = String(reason || 'No verificada').trim().slice(0, 120);
  let targetUserId = null;
  if (db) {
    const tx = db.prepare("SELECT user_id FROM transactions WHERE id = ? AND status = 'reported'").get(orderId);
    if (tx) targetUserId = tx.user_id;
    // Liberamos provider_payment_id al rechazar solo si hubo error de tipeo del propio usuario, prefijándolo con rejected:
    db.prepare(
      `UPDATE transactions
       SET status = 'rejected',
           resolution_note = ?,
           provider_payment_id = 'rejected:' || id
       WHERE id = ? AND status = 'reported'`
    ).run(safeReason, orderId);
  } else {
    const store = readJsonStore();
    const tx = store.transactions.find((t) => t.id === orderId && t.status === 'reported');
    if (tx) {
      targetUserId = tx.user_id;
      tx.status = 'rejected';
      tx.resolution_note = safeReason;
      tx.provider_payment_id = `rejected:${tx.id}`;
      writeJsonStore(store);
    }
  }
  recordAuditLog({
    eventType: 'ADMIN_REJECTED_DONATION',
    actorUserId: adminUserId,
    targetOrderId: orderId,
    details: safeReason
  });
  return { ok: true, userId: targetUserId };
}

function findUserByConceptCode(rawConceptCode) {
  const target = String(rawConceptCode || '').trim().toUpperCase();
  if (!/^BRINDIS-[0-9A-F]{6}$/.test(target)) return null;
  if (db) {
    const rows = db.prepare('SELECT * FROM users').all();
    const match = rows.find((r) => buildUserConceptCode(r.id) === target);
    return formatPublicUser(match || null);
  }
  const store = readJsonStore();
  const match = store.users.find((r) => buildUserConceptCode(r.id) === target);
  return formatPublicUser(match || null);
}

module.exports = {
  DEFAULT_DRINKS,
  VIP_DRINKS,
  buildUserConceptCode,
  findUserByConceptCode,
  createUser,
  authenticateUser,
  createSession,
  getUserBySessionToken,
  getUserById,
  deleteSession,
  updateUserBac,
  consumeBacReset,
  createPendingTransaction,
  approveTransactionAndGrantVip,
  getUserPendingDonationReport,
  getUserLatestDonationReceipt,
  reportManualDonation,
  listReportedDonations,
  approveReportedDonationByOrderId,
  rejectReportedDonationByOrderId
};
