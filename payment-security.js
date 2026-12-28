const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');

/**
 * Catálogo inmutable del lado del servidor.
 * NUNCA se acepta precio, moneda ni cuenta destino desde el cliente.
 */
const PRODUCTS_CATALOG = Object.freeze({
  pack_mecenas: Object.freeze({
    sku: 'pack_mecenas',
    title: 'Donación Brindis (Tragos Desbloqueados + Resets Ilimitados + Insignia)',
    priceArs: Number(process.env.SUGGESTED_DONATION_ARS || process.env.PACK_PRICE_ARS) || 2000,
    priceUsdCents: Number(process.env.PACK_PRICE_USD_CENTS) || 250
  })
});

/**
 * Lista blanca estricta de dominios oficiales para impedir redirecciones o túneles a billeteras falsas.
 */
const OFFICIAL_CHECKOUT_HOSTS = [
  'tecito.app',
  'www.tecito.app',
  'checkout.stripe.com',
  'buy.stripe.com',
  'donate.stripe.com',
  'www.mercadopago.com.ar',
  'www.mercadopago.com',
  'mercadopago.com.ar',
  'mercadopago.com',
  'www.matecito.co',
  'matecito.co',
  'checkout.ualabis.com.ar',
  'ualabis.com.ar',
  'pay.astropay.com',
  'onetouch.astropay.com'
];

function isAllowedCheckoutUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    return OFFICIAL_CHECKOUT_HOSTS.some(
      (host) => u.hostname === host || u.hostname.endsWith(`.${host}`)
    );
  } catch {
    return false;
  }
}

function getSafeLocalQrImagePath() {
  const rawPath = String(process.env.DONATION_QR_IMAGE || '').trim();
  if (!rawPath) return '';
  if (!/^\/[a-zA-Z0-9._/-]+\.(png|jpg|jpeg|svg|webp)$/i.test(rawPath)) return '';
  if (rawPath.includes('..') || rawPath.includes('//')) return '';
  const diskPath = path.join(__dirname, 'public', rawPath.replace(/^\//, ''));
  return fs.existsSync(diskPath) ? rawPath : '';
}

function getSafeTecitoUrl() {
  const raw = String(process.env.TECITO_URL || '').trim();
  if (!raw) return '';
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:') return '';
    const okHost = ['tecito.app', 'www.tecito.app'].includes(u.hostname);
    if (!okHost || !u.pathname || u.pathname === '/') return '';
    return u.toString();
  } catch {
    return '';
  }
}

function getSafeStripePaymentLink() {
  const raw = String(process.env.STRIPE_PAYMENT_LINK || '').trim();
  if (!raw) return '';
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:') return '';
    const okHost = ['buy.stripe.com', 'donate.stripe.com', 'checkout.stripe.com'].includes(u.hostname);
    return okHost ? raw : '';
  } catch {
    return '';
  }
}

function computeDestinationSeal({
  tecitoUrl,
  stripePaymentLink,
  walletLabel,
  alias,
  cvu,
  holder,
  qrImagePath,
  qrText
}) {
  const canonical = [
    tecitoUrl,
    stripePaymentLink,
    walletLabel,
    alias,
    cvu,
    holder,
    qrImagePath,
    qrText
  ].join('|');
  return crypto.createHash('sha256').update(`brindis-wallet-pin:${canonical}`).digest('hex').slice(0, 12).toUpperCase();
}

/**
 * Canales oficiales de donación con privacidad primero (Tecito + Stripe fijados en servidor).
 * Si DONATION_ALIAS y DONATION_CVU están vacíos (por defecto), NO expone ningún dato bancario ni nombre personal.
 */
function getPinnedDonationDestination() {
  const tecitoUrl = getSafeTecitoUrl();
  const stripePaymentLink = getSafeStripePaymentLink();
  const alias = String(process.env.DONATION_ALIAS || '').trim();
  const cvu = String(process.env.DONATION_CVU || '').replace(/\s+/g, '');
  const hasDirectTransfer = Boolean(alias || cvu);
  const walletLabel = hasDirectTransfer
    ? String(process.env.DONATION_WALLET_LABEL || 'Transferencia directa').trim()
    : '';
  const holder = hasDirectTransfer ? String(process.env.DONATION_HOLDER || '').trim() : '';
  const suggestedArs = PRODUCTS_CATALOG.pack_mecenas.priceArs;
  const rawExtUrl = String(process.env.DONATION_EXTERNAL_URL || '').trim();
  const externalUrl = rawExtUrl && isAllowedCheckoutUrl(rawExtUrl) ? rawExtUrl : '';
  const qrImagePath = hasDirectTransfer ? getSafeLocalQrImagePath() : '';
  const qrText = hasDirectTransfer ? String(process.env.DONATION_QR_TEXT || '').trim().slice(0, 260) : '';

  const integritySeal = computeDestinationSeal({
    tecitoUrl,
    stripePaymentLink,
    walletLabel,
    alias,
    cvu,
    holder,
    qrImagePath,
    qrText
  });

  return Object.freeze({
    tecitoUrl,
    stripePaymentLink,
    suggestedArs,
    externalUrl,
    hasDirectTransfer,
    walletLabel,
    alias,
    cvu,
    holder,
    qrImagePath,
    qrText,
    mpTransferUrl: hasDirectTransfer ? 'https://www.mercadopago.com.ar/money-out/transfer' : '',
    integritySeal
  });
}

function verifyDisplayedDestination({ displayedAlias, displayedTecitoUrl, displayedSeal }) {
  const official = getPinnedDonationDestination();
  if (displayedSeal && String(displayedSeal).trim() !== official.integritySeal) {
    return {
      ok: false,
      error:
        'Alerta de seguridad: el sello del canal de donación en tu navegador no coincide con el servidor oficial. Recargá la página.'
    };
  }
  if (
    official.tecitoUrl &&
    displayedTecitoUrl &&
    String(displayedTecitoUrl).trim() !== official.tecitoUrl
  ) {
    return {
      ok: false,
      error:
        'Alerta de seguridad: el enlace de Tecito en pantalla fue alterado respecto al perfil oficial del servidor.'
    };
  }
  if (official.alias && displayedAlias && String(displayedAlias).trim() !== official.alias) {
    return {
      ok: false,
      error:
        'Alerta de seguridad: el Alias mostrado en pantalla fue alterado respecto al Alias oficial del servidor.'
    };
  }
  return { ok: true };
}

function verifyAdminSecretPin(candidatePin) {
  const configuredPin = String(process.env.ADMIN_SECRET_PIN || '').trim();
  if (!configuredPin) return true;
  const candBuf = Buffer.from(String(candidatePin || '').trim(), 'utf8');
  const expBuf = Buffer.from(configuredPin, 'utf8');
  if (candBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(candBuf, expBuf);
}

// ---------- Cabeceras de Seguridad HTTP (CSP, Anti-Clickjacking, HSTS) ----------
function applySecurityHeaders(res, isProd = false) {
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
  res.setHeader('Permissions-Policy', 'payment=(), camera=(), microphone=(), geolocation=()');
  if (isProd) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
}

// ---------- Protección CSRF en endpoints autenticados ----------
function verifyCsrfRequest(req) {
  const customHeader = req.headers['x-requested-with'];
  if (customHeader !== 'BrindisApp') return false;

  const origin = req.headers.origin;
  const host = req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) return false;
    } catch {
      return false;
    }
  }
  return true;
}

// ---------- Rate Limiter en memoria contra fuerza bruta ----------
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

// ---------- Cookies de Sesión Firmadas con HMAC-SHA256 ----------
const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

function signCookieValue(rawToken) {
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(rawToken).digest('hex');
  return `${rawToken}.${sig}`;
}

function unsignCookieValue(signedVal) {
  if (!signedVal || typeof signedVal !== 'string') return null;
  const idx = signedVal.lastIndexOf('.');
  if (idx === -1) return null;
  const rawToken = signedVal.slice(0, idx);
  const sigHex = signedVal.slice(idx + 1);
  const expectedHex = crypto.createHmac('sha256', SESSION_SECRET).update(rawToken).digest('hex');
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
    out[k] = decodeURIComponent(v);
  });
  return out;
}

function buildSessionSetCookie(rawToken, isProd = false) {
  const signed = encodeURIComponent(signCookieValue(rawToken));
  const parts = [
    `brindis_sid=${signed}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${60 * 60 * 24 * 14}`
  ];
  if (isProd) parts.push('Secure');
  return parts.join('; ');
}

function buildClearSessionCookie(isProd = false) {
  const parts = ['brindis_sid=', 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (isProd) parts.push('Secure');
  return parts.join('; ');
}

// ---------- Creación Segura de Checkout (Mercado Pago / Stripe) ----------
async function createMercadoPagoCheckout({ orderId, product, publicBaseUrl }) {
  const accessToken = process.env.MP_ACCESS_TOKEN;
  if (!accessToken) {
    throw new Error('MP_ACCESS_TOKEN no configurado en el servidor.');
  }

  const body = {
    items: [
      {
        id: product.sku,
        title: product.title,
        quantity: 1,
        currency_id: 'ARS',
        unit_price: product.priceArs
      }
    ],
    external_reference: orderId,
    back_urls: {
      success: `${publicBaseUrl}/?pago=exito`,
      failure: `${publicBaseUrl}/?pago=fallo`,
      pending: `${publicBaseUrl}/?pago=pendiente`
    },
    auto_return: 'approved',
    notification_url: `${publicBaseUrl}/api/webhooks/mercadopago`,
    statement_descriptor: 'BRINDIS JAY'
  };

  const res = await fetch('https://api.mercadopago.com/checkout/preferences', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'X-Idempotency-Key': orderId
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000)
  });

  if (!res.ok) {
    throw new Error(`Mercado Pago rechazó crear la preferencia (HTTP ${res.status}).`);
  }

  const pref = await res.json();
  // Verificar que la preferencia creada pertenezca exactamente a TU collector_id (anti-túnel de billetera)
  if (
    process.env.MP_EXPECTED_COLLECTOR_ID &&
    String(pref.collector_id) !== String(process.env.MP_EXPECTED_COLLECTOR_ID)
  ) {
    throw new Error('Alerta de seguridad: collector_id de Mercado Pago no coincide con tu billetera.');
  }

  const checkoutUrl = pref.init_point;
  if (!isAllowedCheckoutUrl(checkoutUrl)) {
    throw new Error('URL de checkout bloqueada por política de dominios oficiales.');
  }

  return checkoutUrl;
}

async function createStripeCheckout({ orderId, product, publicBaseUrl }) {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error('STRIPE_SECRET_KEY no configurado en el servidor.');
  }

  const form = new URLSearchParams();
  form.set('mode', 'payment');
  form.set('client_reference_id', orderId);
  form.set('success_url', `${publicBaseUrl}/?pago=exito`);
  form.set('cancel_url', `${publicBaseUrl}/?pago=cancelado`);
  form.set('line_items[0][quantity]', '1');
  form.set('line_items[0][price_data][currency]', 'usd');
  form.set('line_items[0][price_data][unit_amount]', String(product.priceUsdCents));
  form.set('line_items[0][price_data][product_data][name]', product.title);

  const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'Idempotency-Key': orderId
    },
    body: form.toString(),
    signal: AbortSignal.timeout(8000)
  });

  if (!res.ok) {
    throw new Error(`Stripe rechazó crear la sesión (HTTP ${res.status}).`);
  }

  const session = await res.json();
  if (!isAllowedCheckoutUrl(session.url)) {
    throw new Error('URL de Stripe bloqueada por lista blanca de dominios.');
  }
  return session.url;
}

// ---------- Verificación Criptográfica de Webhooks y Billetera Destino ----------
async function verifyMercadoPagoWebhook({ headers, queryParams, bodyJson }) {
  const webhookSecret = process.env.MP_WEBHOOK_SECRET;
  const accessToken = process.env.MP_ACCESS_TOKEN;
  const expectedCollectorId = process.env.MP_EXPECTED_COLLECTOR_ID;

  if (!webhookSecret || !accessToken || !expectedCollectorId) {
    throw new Error('Configuración incompleta de secretos de Mercado Pago.');
  }

  const xSignature = headers['x-signature'] || '';
  const xRequestId = headers['x-request-id'] || '';
  const dataId =
    queryParams.get('data.id') ||
    (bodyJson && bodyJson.data && bodyJson.data.id) ||
    queryParams.get('id');

  if (!xSignature || !dataId) {
    throw new Error('Falta firma o data.id en webhook de Mercado Pago.');
  }

  let ts = '';
  let v1 = '';
  xSignature.split(',').forEach((part) => {
    const [k, val] = part.split('=');
    if (k && val) {
      if (k.trim() === 'ts') ts = val.trim();
      if (k.trim() === 'v1') v1 = val.trim();
    }
  });

  // Protección anti-replay (máximo 5 minutos de antigüedad)
  const ageSec = Math.abs(Date.now() / 1000 - Number(ts));
  if (!ts || !v1 || Number.isNaN(ageSec) || ageSec > 300) {
    throw new Error('Firma de webhook expirada o inválida.');
  }

  const manifest = `id:${dataId};request-id:${xRequestId};ts:${ts};`;
  const expectedHmac = crypto
    .createHmac('sha256', webhookSecret)
    .update(manifest)
    .digest('hex');

  if (
    v1.length !== expectedHmac.length ||
    !crypto.timingSafeEqual(Buffer.from(v1, 'hex'), Buffer.from(expectedHmac, 'hex'))
  ) {
    throw new Error('Firma HMAC inválida en webhook de Mercado Pago.');
  }

  // Consultar estado real directo en la API oficial de Mercado Pago con TU token privado
  const payRes = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(dataId)}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(7000)
  });
  if (!payRes.ok) throw new Error('No se pudo verificar el pago en la API de Mercado Pago.');
  const payment = await payRes.json();

  // Verificación crítica anti-túnel: la plata DEBE haber entrado a TU collector_id exacto
  if (String(payment.collector_id) !== String(expectedCollectorId)) {
    throw new Error('ALERTA: El collector_id del pago no corresponde a la billetera oficial.');
  }

  const product = PRODUCTS_CATALOG.pack_mecenas;
  if (
    payment.status !== 'approved' ||
    payment.currency_id !== 'ARS' ||
    Number(payment.transaction_amount) < product.priceArs
  ) {
    return { approved: false };
  }

  return {
    approved: true,
    orderId: payment.external_reference,
    providerPaymentId: String(payment.id),
    collectorVerified: true
  };
}

function verifyStripeWebhook({ headers, rawBody }) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) throw new Error('STRIPE_WEBHOOK_SECRET no configurado.');

  const sigHeader = headers['stripe-signature'] || '';
  let t = '';
  let v1 = '';
  sigHeader.split(',').forEach((part) => {
    const [k, val] = part.split('=');
    if (k === 't') t = val;
    if (k === 'v1') v1 = val;
  });

  const ageSec = Math.abs(Date.now() / 1000 - Number(t));
  if (!t || !v1 || Number.isNaN(ageSec) || ageSec > 300) {
    throw new Error('Firma de Stripe expirada o ausente.');
  }

  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${t}.${rawBody}`)
    .digest('hex');

  if (
    v1.length !== expected.length ||
    !crypto.timingSafeEqual(Buffer.from(v1, 'hex'), Buffer.from(expected, 'hex'))
  ) {
    throw new Error('Firma HMAC de Stripe inválida.');
  }

  const event = JSON.parse(rawBody);
  if (
    process.env.STRIPE_EXPECTED_ACCOUNT_ID &&
    event.account &&
    event.account !== process.env.STRIPE_EXPECTED_ACCOUNT_ID
  ) {
    throw new Error('Cuenta receptora de Stripe no coincide con la billetera oficial.');
  }

  if (event.type !== 'checkout.session.completed') {
    return { approved: false };
  }

  const session = event.data && event.data.object;
  const product = PRODUCTS_CATALOG.pack_mecenas;
  if (
    !session ||
    session.payment_status !== 'paid' ||
    Number(session.amount_total) < product.priceUsdCents
  ) {
    return { approved: false };
  }

  return {
    approved: true,
    orderId: session.client_reference_id,
    providerPaymentId: String(session.payment_intent || session.id),
    collectorVerified: true
  };
}

function signReceiptData(payload) {
  return crypto.createHmac('sha256', SESSION_SECRET).update(String(payload)).digest('hex');
}

function verifyTecitoWebhook({ headers, rawBody }) {
  const secret = String(process.env.TECITO_WEBHOOK_SECRET || '').trim();
  if (!secret) throw new Error('TECITO_WEBHOOK_SECRET no configurado.');

  const authHeader = String(headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  const headerToken = String(headers['x-webhook-secret'] || headers['x-tecito-secret'] || authHeader).trim();
  const hmacSig = String(headers['x-tecito-signature'] || '').trim();

  let verified = false;
  if (headerToken) {
    const a = Buffer.from(headerToken, 'utf8');
    const b = Buffer.from(secret, 'utf8');
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) verified = true;
  }
  if (!verified && hmacSig) {
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    if (
      hmacSig.length === expected.length &&
      crypto.timingSafeEqual(Buffer.from(hmacSig, 'hex'), Buffer.from(expected, 'hex'))
    ) {
      verified = true;
    }
  }
  if (!verified) {
    throw new Error('Firma o secreto de webhook de Tecito inválido.');
  }

  const payload = JSON.parse(rawBody || '{}');
  const textBag = JSON.stringify(payload);
  const conceptMatch = textBag.match(/BRINDIS-[0-9A-F]{6}/i);
  const paymentId = String(payload.id || (payload.data && payload.data.id) || '');
  if (!conceptMatch || !paymentId) {
    return { approved: false };
  }

  return {
    approved: true,
    conceptCode: conceptMatch[0].toUpperCase(),
    providerPaymentId: `tecito_${paymentId}`,
    collectorVerified: true
  };
}

module.exports = {
  PRODUCTS_CATALOG,
  isAllowedCheckoutUrl,
  getPinnedDonationDestination,
  verifyDisplayedDestination,
  verifyAdminSecretPin,
  signReceiptData,
  applySecurityHeaders,
  verifyCsrfRequest,
  SlidingRateLimiter,
  unsignCookieValue,
  parseCookies,
  buildSessionSetCookie,
  buildClearSessionCookie,
  createMercadoPagoCheckout,
  createStripeCheckout,
  verifyMercadoPagoWebhook,
  verifyStripeWebhook,
  verifyTecitoWebhook
};
