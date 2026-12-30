/* ==========================================================================
   Brindis — Fernet, Tequila, Tragos VIP, Alcoholímetro & Leo Mattioli
   - Cuentas de usuario opcionales + Pagos seguros (Mercado Pago / Stripe)
   - Catálogo desplegable con tragos gratuitos y tragos VIP desbloqueables
   - Alcoholímetro (g/L) con efecto real al agarrar objetos y al escuchar música
   - 1 Reset gratuito validado en servidor (resets ilimitados con Pack Mecenas)
   ========================================================================== */

(() => {
  'use strict';

  // ---------- Metadatos de Frutas y Guarniciones Interactivas ----------
  const FRUIT_META = {
    lime: {
      key: 'lime',
      label: 'LIMA',
      btnText: '🍋‍🟩 +Lima',
      addedText: '🍋‍🟩 Lima',
      outer: '#2fa334',
      inner: '#a8e85f',
      sparkle: '#b9f668'
    },
    lemon: {
      key: 'lemon',
      label: 'LIMÓN',
      btnText: '🍋 +Limón',
      addedText: '🍋 Limón',
      outer: '#d4af17',
      inner: '#fff176',
      sparkle: '#fff59d'
    },
    orange: {
      key: 'orange',
      label: 'NARANJA',
      btnText: '🍊 +Naranja',
      addedText: '🍊 Naranja',
      outer: '#e06d1b',
      inner: '#ffb347',
      sparkle: '#ffcc80'
    },
    mint_lime: {
      key: 'mint_lime',
      label: 'LIMA Y MENTA',
      btnText: '🌿 +Lima y Menta',
      addedText: '🌿 Lima y menta',
      outer: '#2fa334',
      inner: '#9be654',
      sparkle: '#81c784',
      hasMint: true
    },
    cucumber_lime: {
      key: 'cucumber_lime',
      label: 'PEPINO Y LIMA',
      btnText: '🥒 +Pepino y Lima',
      addedText: '🥒 Pepino y lima',
      outer: '#267339',
      inner: '#c8f0b8',
      sparkle: '#a5d6a7',
      hasCucumber: true
    }
  };

  // ---------- Catálogo Escalable de Bebidas y Agua ----------
  const DRINKS_CATALOG = [
    {
      id: 'fernet',
      label: '🥃 Fernet con Coca',
      desc: 'Gratis · Vaso largo o viajero · Hielo, Branca y Coca',
      vip: false,
      usesIce: true,
      fruit: null,
      bottles: ['fernet', 'coca'],
      abvFactor: 2.65,
      vesselShape: 'tall',
      metrics: { topW: 92, bottomW: 68, height: 148 }
    },
    {
      id: 'agua',
      label: '💧 Agua Mineral Fresca',
      desc: 'Gratis · 0% alcohol · Hidrata, con hielo y rodaja de limón',
      vip: false,
      usesIce: true,
      fruit: 'lemon',
      bottles: ['water'],
      abvFactor: 0,
      vesselShape: 'tall',
      metrics: { topW: 84, bottomW: 64, height: 142 }
    },
    {
      id: 'tequila',
      label: '🍋‍🟩 Shot de Tequila',
      desc: 'Gratis · Vasito caballito chico · Sal, Tequila y Lima',
      vip: false,
      usesIce: false,
      fruit: 'lime',
      bottles: ['tequila'],
      abvFactor: 1.0,
      vesselShape: 'shot',
      metrics: { topW: 36, bottomW: 25, height: 56 }
    },
    {
      id: 'gancia',
      label: '🍋 Gancia con Sprite',
      desc: 'Gratis · Clásico argentino · Hielo, Gancia, Sprite y Limón',
      vip: false,
      usesIce: true,
      fruit: 'lemon',
      bottles: ['gancia', 'sprite'],
      abvFactor: 1.55,
      vesselShape: 'tall',
      metrics: { topW: 86, bottomW: 64, height: 146 }
    },
    {
      id: 'gintonic',
      label: '🍸 Gin Tonic Botánico',
      desc: 'Donantes · Copa balón · Hielo, Gin azul, Tónica, pepino y lima',
      vip: true,
      usesIce: true,
      fruit: 'cucumber_lime',
      bottles: ['gin', 'tonic'],
      abvFactor: 2.7,
      vesselShape: 'copa',
      metrics: { topW: 94, bottomW: 54, height: 144 }
    },
    {
      id: 'campari',
      label: '🍹 Campari con Naranja',
      desc: 'Donantes · Garibaldi · Hielo, Campari rojo, exprimido y naranja',
      vip: true,
      usesIce: true,
      fruit: 'orange',
      bottles: ['campari', 'orange'],
      abvFactor: 1.85,
      vesselShape: 'tall',
      metrics: { topW: 86, bottomW: 64, height: 148 }
    },
    {
      id: 'mojito',
      label: '🌿 Mojito Cubano',
      desc: 'Donantes · Refrescante · Hielo, Ron blanco, Soda, lima y menta',
      vip: true,
      usesIce: true,
      fruit: 'mint_lime',
      bottles: ['rum', 'soda'],
      abvFactor: 2.45,
      vesselShape: 'tall',
      metrics: { topW: 86, bottomW: 66, height: 146 }
    },
    {
      id: 'aperol',
      label: '🍊 Aperol Spritz',
      desc: 'Donantes · Copa spritz · Hielo, Aperol, Prosecco y naranja',
      vip: true,
      usesIce: true,
      fruit: 'orange',
      bottles: ['aperol', 'prosecco'],
      abvFactor: 1.4,
      vesselShape: 'copa',
      metrics: { topW: 94, bottomW: 52, height: 144 }
    },
    {
      id: 'destornillador',
      label: '🍊 Vodka con Naranja',
      desc: 'Donantes · Trago largo · Hielo, Vodka helado, exprimido y naranja',
      vip: true,
      usesIce: true,
      fruit: 'orange',
      bottles: ['vodka', 'orange'],
      abvFactor: 2.65,
      vesselShape: 'tall',
      metrics: { topW: 86, bottomW: 64, height: 146 }
    }
  ];

  // Lista blanca estricta en cliente antes de redirigir a enlaces oficiales de donación
  const ALLOWED_CHECKOUT_HOSTS = [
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

  function isSafeExternalCheckoutUrl(rawUrl) {
    try {
      const u = new URL(rawUrl);
      if (u.protocol !== 'https:') return false;
      return ALLOWED_CHECKOUT_HOSTS.some(
        (h) => u.hostname === h || u.hostname.endsWith(`.${h}`)
      );
    } catch {
      return false;
    }
  }

  async function csrfFetch(url, options = {}) {
    const headers = {
      'X-Requested-With': 'BrindisApp',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {})
    };
    const res = await fetch(url, {
      credentials: 'same-origin',
      ...options,
      headers
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, ok: res.ok, data };
  }

  // ---------- Iconos SVG Uniformes (cero emojis en botones de interfaz) ----------
  const UI_ICONS = {
    toast: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 22h8M12 15v7M6 3h12l-1.6 7.4a4.4 4.4 0 0 1-8.8 0L6 3Z"/><path d="M7 7h10"/></svg>',
    ice: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M12 8v8M8 12h8"/></svg>',
    pour: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3h4v4l-3 3-1 9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2l1-9 7-7Z"/><path d="M5 19c0-2 1.5-3.5 3.5-3.5"/></svg>',
    sip: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10l-1.2 14.5a2 2 0 0 1-2 1.8h-3.6a2 2 0 0 1-2-1.8L7 4Z"/><path d="M7.6 10h8.8"/></svg>',
    fruit: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 14a7 7 0 0 0 14 0H5Z"/><path d="M12 14v7M12 14l4.5 4.5M12 14l-4.5 4.5"/></svg>',
    tilt: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h8l-2.5 16a2 2 0 0 1-2 1.7H9.5a2 2 0 0 1-2-2.3L9 3Z" transform="rotate(22 12 12)"/></svg>',
    viajero: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9c1.5 1.2 3-1.2 4.5 0s3-1.2 5.5 0l-1 10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2L7 9Z"/></svg>',
    salt: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7a3 3 0 0 1 6 0l1.5 12a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2L9 7Z"/><path d="M10 4h4"/></svg>',
    share: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>',
    check: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>',
    soundOn: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>',
    soundOff: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="m22 9-6 6M16 9l6 6"/></svg>',
    play: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><polygon points="7 5 19 12 7 19 7 5" fill="currentColor" stroke="none"/></svg>',
    pause: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/></svg>',
    drop: '<svg class="ui-ico ui-ico-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3s6 6.7 6 11a6 6 0 0 1-12 0c0-4.3 6-11 6-11Z"/></svg>',
    wave: '<svg class="ui-ico ui-ico-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h3l2.5-6 4 12 3-8 2.5 2H21"/></svg>',
    user: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>',
    heart: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7-4.4-7-10.2a4.3 4.3 0 0 1 7-3.3 4.3 4.3 0 0 1 7 3.3c0 5.8-7 10.2-7 10.2Z"/></svg>',
    eye: '<svg class="ui-ico ui-ico-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
    eyeOff: '<svg class="ui-ico ui-ico-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M17.9 17.9A10.6 10.6 0 0 1 12 19c-6.2 0-10-7-10-7a18.2 18.2 0 0 1 5.1-5.9M9.9 5.2A9.8 9.8 0 0 1 12 5c6.2 0 10 7 10 7a18.4 18.4 0 0 1-2.2 3.2"/><path d="M3 3l18 18"/></svg>'
  };

  function setBtnSvgLabel(btn, iconKey, labelText) {
    if (!btn) return;
    const svg = UI_ICONS[iconKey] || '';
    btn.innerHTML = labelText ? `${svg}<span>${escapeHtml(labelText)}</span>` : svg;
  }

  const reducedMotionMedia = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };
  function isReducedMotion() {
    return Boolean(reducedMotionMedia && reducedMotionMedia.matches);
  }

  // ---------- Referencias DOM ----------
  const ambientCanvas = document.getElementById('ambientCanvas');
  const ambientCtx = ambientCanvas.getContext('2d');
  const canvas = document.getElementById('fernetCanvas');
  const ctx = canvas.getContext('2d');
  const workspaceEl = document.querySelector('.workspace');

  // Bienvenida y Franja de Cuenta Regresiva a 2027
  const welcomeScreen = document.getElementById('welcomeScreen');
  const welcomeLiveCount = document.getElementById('welcomeLiveCount');
  const welcomeCountdown = document.getElementById('welcomeCountdown');
  const welcomeForm = document.getElementById('welcomeForm');
  const welcomeNameInput = document.getElementById('welcomeNameInput');
  const countdownStrip = document.getElementById('countdownStrip');
  const countdownStripLabel = document.getElementById('countdownStripLabel');
  const patioCountdownText = document.getElementById('patioCountdownText');
  const connectionBanner = document.getElementById('connectionBanner');
  const roomMembersStrip = document.getElementById('roomMembersStrip');
  const roomMembersList = document.getElementById('roomMembersList');
  const btnSoloInvite = document.getElementById('btnSoloInvite');

  const roomPill = document.getElementById('roomPill');
  const roomPillText = document.getElementById('roomPillText');
  const btnToggleHideRoom = document.getElementById('btnToggleHideRoom');
  const btnMobileMenuToggle = document.getElementById('btnMobileMenuToggle');
  const topbarMenuDrawer = document.getElementById('topbarMenuDrawer');
  const btnOpenAuthModal = document.getElementById('btnOpenAuthModal');
  const btnOpenDonateModal = document.getElementById('btnOpenDonateModal');
  const btnCopyRoom = document.getElementById('btnCopyRoom');
  const btnOpenRoomModal = document.getElementById('btnOpenRoomModal');
  const btnSoundToggle = document.getElementById('btnSoundToggle');

  // Modal 1: Ingresar / Cuenta
  const authModal = document.getElementById('authModal');
  const btnCloseAuthModal = document.getElementById('btnCloseAuthModal');
  const authDonatePromptBanner = document.getElementById('authDonatePromptBanner');
  const authLoggedOutBox = document.getElementById('authLoggedOutBox');
  const authLoggedInBox = document.getElementById('authLoggedInBox');
  const tabBtnLogin = document.getElementById('tabBtnLogin');
  const tabBtnRegister = document.getElementById('tabBtnRegister');
  const authForm = document.getElementById('authForm');
  const authUsername = document.getElementById('authUsername');
  const authPassword = document.getElementById('authPassword');
  const btnAuthSubmit = document.getElementById('btnAuthSubmit');
  const authProfileBadge = document.getElementById('authProfileBadge');
  const authProfileStatus = document.getElementById('authProfileStatus');
  const btnLogout = document.getElementById('btnLogout');
  const authMessage = document.getElementById('authMessage');

  // Modal 2: Enviar Donación
  const donateModal = document.getElementById('donateModal');
  const btnCloseDonateModal = document.getElementById('btnCloseDonateModal');
  const donateActiveUserLabel = document.getElementById('donateActiveUserLabel');
  const donIntegritySealBadge = document.getElementById('donIntegritySealBadge');
  const vipPriceTag = document.getElementById('vipPriceTag');
  const vipAlreadyUnlockedMsg = document.getElementById('vipAlreadyUnlockedMsg');
  const donateSendOptionsBox = document.getElementById('donateSendOptionsBox');
  const donateStep1Box = document.getElementById('donateStep1Box');
  const donateStep2Box = document.getElementById('donateStep2Box');
  const donateStep2Title = document.getElementById('donateStep2Title');
  const donateConceptCard = document.getElementById('donateConceptCard');
  const btnSelectDonateTecito = document.getElementById('btnSelectDonateTecito');
  const btnSelectDonateStripe = document.getElementById('btnSelectDonateStripe');
  const btnSelectDonateTransfer = document.getElementById('btnSelectDonateTransfer');
  const btnSelectDonateMp = document.getElementById('btnSelectDonateMp');
  const btnDonateBackStep1 = document.getElementById('btnDonateBackStep1');
  const tecitoMethodGroup = document.getElementById('tecitoMethodGroup');
  const btnPayTecito = document.getElementById('btnPayTecito');
  const btnToggleTecitoQr = document.getElementById('btnToggleTecitoQr');
  const tecitoQrPanel = document.getElementById('tecitoQrPanel');
  const tecitoQrGraphic = document.getElementById('tecitoQrGraphic');
  const tecitoQrCaption = document.getElementById('tecitoQrCaption');
  const directTransferMethodGroup = document.getElementById('directTransferMethodGroup');
  const donWalletLabel = document.getElementById('donWalletLabel');
  const donHolderRow = document.getElementById('donHolderRow');
  const donHolderValue = document.getElementById('donHolderValue');
  const donAliasValue = document.getElementById('donAliasValue');
  const btnCopyAlias = document.getElementById('btnCopyAlias');
  const donCvuRow = document.getElementById('donCvuRow');
  const donCvuValue = document.getElementById('donCvuValue');
  const btnCopyCvu = document.getElementById('btnCopyCvu');
  const donConceptValue = document.getElementById('donConceptValue');
  const btnCopyConcept = document.getElementById('btnCopyConcept');
  const btnCopyAndGoMp = document.getElementById('btnCopyAndGoMp');
  const btnToggleArgQr = document.getElementById('btnToggleArgQr');
  const argQrPanel = document.getElementById('argQrPanel');
  const argQrGraphic = document.getElementById('argQrGraphic');
  const argQrCaption = document.getElementById('argQrCaption');
  const donationPendingBanner = document.getElementById('donationPendingBanner');
  const donationReportForm = document.getElementById('donationReportForm');
  const inputDonationReceipt = document.getElementById('inputDonationReceipt');
  const btnSubmitDonationReport = document.getElementById('btnSubmitDonationReport');
  const stripeMethodGroup = document.getElementById('stripeMethodGroup');
  const btnToggleStripeQr = document.getElementById('btnToggleStripeQr');
  const stripeQrPanel = document.getElementById('stripeQrPanel');
  const stripeQrGraphic = document.getElementById('stripeQrGraphic');
  const stripeQrCaption = document.getElementById('stripeQrCaption');
  const btnDonateExternalLink = document.getElementById('btnDonateExternalLink');
  const btnPayMp = document.getElementById('btnPayMp');
  const btnPayStripe = document.getElementById('btnPayStripe');
  const btnPayDevDemo = document.getElementById('btnPayDevDemo');
  const donorReceiptCard = document.getElementById('donorReceiptCard');
  const donorReceiptBody = document.getElementById('donorReceiptBody');
  const btnCopyDonorReceipt = document.getElementById('btnCopyDonorReceipt');
  const adminDonationsBox = document.getElementById('adminDonationsBox');
  const adminPinRow = document.getElementById('adminPinRow');
  const inputAdminPin = document.getElementById('inputAdminPin');
  const btnRefreshAdminDonations = document.getElementById('btnRefreshAdminDonations');
  const adminDonationsList = document.getElementById('adminDonationsList');
  const donateMessage = document.getElementById('donateMessage');

  const drinkDropdown = document.getElementById('drinkDropdown');
  const drinkDropdownBtn = document.getElementById('drinkDropdownBtn');
  const currentDrinkLabel = document.getElementById('currentDrinkLabel');
  const drinkDropdownMenu = document.getElementById('drinkDropdownMenu');
  const mixWarningBanner = document.getElementById('mixWarningBanner');

  const bacValueText = document.getElementById('bacValueText');
  const bacMeterFill = document.getElementById('bacMeterFill');
  const bacEffectHint = document.getElementById('bacEffectHint');
  const btnBacReset = document.getElementById('btnBacReset');

  const btnSmartAction = document.getElementById('btnSmartAction');
  const btnDrink = document.getElementById('btnDrink');
  const btnToast = document.getElementById('btnToast');
  const btnQuickIce = document.getElementById('btnQuickIce');
  const btnQuickFruit = document.getElementById('btnQuickFruit');
  const btnTiltGlass = document.getElementById('btnTiltGlass');
  const btnVesselMode = document.getElementById('btnVesselMode');
  const btnQuickSalt = document.getElementById('btnQuickSalt');
  const btnQuickLime = document.getElementById('btnQuickLime');
  const btnReset = document.getElementById('btnReset');
  const socialToastBanner = document.getElementById('socialToastBanner');

  // Barra inferior fija móvil y mini reproductor
  const btnMiniOpenRocola = document.getElementById('btnMiniOpenRocola');
  const miniLiveBadge = document.getElementById('miniLiveBadge');
  const miniNowPlayingTitle = document.getElementById('miniNowPlayingTitle');
  const miniNowPlayingSub = document.getElementById('miniNowPlayingSub');
  const btnMiniPlayPause = document.getElementById('btnMiniPlayPause');
  const btnMiniMute = document.getElementById('btnMiniMute');
  const tabBtnMesa = document.getElementById('tabBtnMesa');
  const tabBtnRocola = document.getElementById('tabBtnRocola');

  const roomModal = document.getElementById('roomModal');
  const btnCloseModal = document.getElementById('btnCloseModal');
  const nameForm = document.getElementById('nameForm');
  const inputGlassName = document.getElementById('inputGlassName');
  const inputCustomRoom = document.getElementById('inputCustomRoom');
  const chkPrivateRoom = document.getElementById('chkPrivateRoom');
  const inputRoomPin = document.getElementById('inputRoomPin');
  const btnTogglePinMask = document.getElementById('btnTogglePinMask');
  const chkHideRoomName = document.getElementById('chkHideRoomName');
  const btnJoinKnownRoom = document.getElementById('btnJoinKnownRoom');
  const btnCreateNewRoom = document.getElementById('btnCreateNewRoom');
  const btnGoCommunity = document.getElementById('btnGoCommunity');
  const modalError = document.getElementById('modalError');

  const greetingTitle = document.getElementById('greetingTitle');
  const statusSubtitle = document.getElementById('statusSubtitle');
  const btnNameChip = document.getElementById('btnNameChip');
  const nameChipValue = document.getElementById('nameChipValue');
  const inlineNameForm = document.getElementById('inlineNameForm');
  const inlineNameInput = document.getElementById('inlineNameInput');
  const btnInlineNameCancel = document.getElementById('btnInlineNameCancel');
  const inlineNameError = document.getElementById('inlineNameError');
  const quickTips = document.getElementById('quickTips');
  const quickTipsText = document.getElementById('quickTipsText');
  const btnCloseQuickTips = document.getElementById('btnCloseQuickTips');
  const ratioNumbers = document.getElementById('ratioNumbers');
  const verdictText = document.getElementById('verdictText');
  const floatingQuote = document.getElementById('floatingQuote');
  const btnNextJoke = document.getElementById('btnNextJoke');
  const rocolaJokeStrip = document.getElementById('rocolaJokeStrip');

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
  const btnMuteToggle = document.getElementById('btnMuteToggle');
  const btnAlcoholFxToggle = document.getElementById('btnAlcoholFxToggle');
  const volumeSlider = document.getElementById('volumeSlider');
  const volumeLabel = document.getElementById('volumeLabel');

  // ----------Dimensiones Responsivas del Escenario (PC amplio / Celular con vaso alto bien despejado) ----------
  let isMobileStage = window.innerWidth <= 680;
  let W = isMobileStage ? 520 : 1040;
  let H = isMobileStage ? 380 : 480;
  let LEDGE_Y = isMobileStage ? 356 : 426;
  let SHELF_Y = isMobileStage ? 166 : LEDGE_Y;
  let TABLE_TOP_Y = isMobileStage ? 180 : 238;
  const MIN_PROTECTED_ICE_SIZE = 17;

  // En PC las herramientas van a los costados de la barra; en Celular se apoyan en la repisa superior (SHELF_Y)
  // dejando toda la mesa frontal libre y al doble de tamaño visual para que se vea grande y cómodo.
  const TOOL_HOMES = {
    lighter: { x: 44, y: LEDGE_Y, w: 22, h: 56 },
    salt: { x: 132, y: LEDGE_Y, w: 36, h: 66 },
    fernet: { x: 846, y: LEDGE_Y, w: 50, h: 158 },
    coca: { x: 950, y: LEDGE_Y, w: 54, h: 164 },
    water: { x: 902, y: LEDGE_Y, w: 52, h: 160 },
    tequila: { x: 902, y: LEDGE_Y, w: 52, h: 154 },
    gancia: { x: 846, y: LEDGE_Y, w: 52, h: 158 },
    sprite: { x: 950, y: LEDGE_Y, w: 52, h: 162 },
    gin: { x: 846, y: LEDGE_Y, w: 52, h: 156 },
    tonic: { x: 950, y: LEDGE_Y, w: 50, h: 160 },
    campari: { x: 846, y: LEDGE_Y, w: 50, h: 158 },
    orange: { x: 950, y: LEDGE_Y, w: 54, h: 156 },
    rum: { x: 846, y: LEDGE_Y, w: 52, h: 158 },
    soda: { x: 950, y: LEDGE_Y, w: 52, h: 160 },
    aperol: { x: 846, y: LEDGE_Y, w: 52, h: 158 },
    prosecco: { x: 950, y: LEDGE_Y, w: 52, h: 164 },
    vodka: { x: 846, y: LEDGE_Y, w: 50, h: 160 }
  };

  function applyToolHomeCoordinates(mobile) {
    const yTool = mobile ? SHELF_Y : LEDGE_Y;
    const xPrimary = mobile ? 378 : 846;
    const xMixer = mobile ? 466 : 950;
    const xSingle = mobile ? 430 : 902;

    TOOL_HOMES.lighter.x = mobile ? 32 : 44;
    TOOL_HOMES.lighter.y = yTool;
    TOOL_HOMES.salt.x = mobile ? 96 : 132;
    TOOL_HOMES.salt.y = yTool;

    ['fernet', 'gancia', 'gin', 'campari', 'rum', 'aperol', 'vodka'].forEach((k) => {
      TOOL_HOMES[k].x = xPrimary;
      TOOL_HOMES[k].y = yTool;
    });
    ['coca', 'sprite', 'tonic', 'orange', 'soda', 'prosecco'].forEach((k) => {
      TOOL_HOMES[k].x = xMixer;
      TOOL_HOMES[k].y = yTool;
    });
    ['water', 'tequila'].forEach((k) => {
      TOOL_HOMES[k].x = xSingle;
      TOOL_HOMES[k].y = yTool;
    });
  }
  applyToolHomeCoordinates(isMobileStage);

  // ---------- Sintetizador Web Audio (con efecto de mareo auditivo y refresco de agua) ----------
  class BarSoundFX {
    constructor() {
      this.enabled = true;
      this.ctx = null;
      this.pourNode = null;
      this.pourGain = null;
      this.pourFilter = null;
      this.drunkOscA = null;
      this.drunkOscB = null;
      this.drunkRingOsc = null;
      this.drunkHumGain = null;
      this.drunkRingGain = null;
      this.drunkMuffleNode = null;
      this.drunkMuffleFilter = null;
      this.drunkMuffleGain = null;
      this.lastClink = 0;
      this.lastVesselClink = 0;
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
      if (nowMs - this.lastClink < 75) return;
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
        gain.gain.setValueAtTime(Math.min(0.17, 0.075 * intensity), t);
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

    playCountdownTick(secLeft) {
      const ac = this.ensure();
      if (!ac) return;
      const t = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      const isFinalThree = secLeft <= 3;
      osc.type = isFinalThree ? 'triangle' : 'sine';
      const baseFreq = secLeft === 0 ? 1046.5 : isFinalThree ? 880 : 660;
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.92, t + (secLeft === 0 ? 0.35 : 0.08));
      gain.gain.setValueAtTime(secLeft === 0 ? 0.14 : 0.085, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + (secLeft === 0 ? 0.38 : 0.09));
      osc.connect(gain).connect(ac.destination);
      osc.start(t);
      osc.stop(t + (secLeft === 0 ? 0.4 : 0.1));
    }

    // Sonido acústico diferenciado al chocar cualesquiera dos vasos, shots, botellas viajeras o copas
    playVesselClink(typeA, typeB, intensity = 0.7, vesselA = 'glass', vesselB = 'glass') {
      const nowMs = performance.now();
      if (nowMs - this.lastVesselClink < 90) return;
      this.lastVesselClink = nowMs;

      const ac = this.ensure();
      if (!ac) return;
      const baseTime = ac.currentTime;

      const triggerSingleVessel = (drinkType, vesselMode, timeOffset) => {
        const t = baseTime + timeOffset;
        const detune = 1 + (Math.random() - 0.5) * 0.04;

        // Botella plástica cortada (Modo Viajero): golpe hueco grave filtrado
        if (drinkType === 'fernet' && vesselMode === 'viajero') {
          const osc = ac.createOscillator();
          const filter = ac.createBiquadFilter();
          const gain = ac.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(420 * detune, t);
          osc.frequency.exponentialRampToValueAtTime(210, t + 0.08);
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(900, t);
          gain.gain.setValueAtTime(Math.min(0.18, 0.11 * intensity), t);
          gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.085);
          osc.connect(filter).connect(gain).connect(ac.destination);
          osc.start(t);
          osc.stop(t + 0.095);
          return;
        }

        // Perfiles acústicos por tipo de vidrio / cristal
        let baseFreq = 1750;
        let partialMult = 2.42;
        let decay = 0.15;
        if (drinkType === 'tequila') {
          // Vasito caballito de vidrio grueso: agudo y seco
          baseFreq = 2620;
          partialMult = 2.32;
          decay = 0.085;
        } else if (drinkType === 'gintonic' || drinkType === 'aperol') {
          // Copa balón / spritz de cristal fino: campana cristalina larga
          baseFreq = 2300;
          partialMult = 2.76;
          decay = 0.44;
        } else if (['campari', 'gancia', 'mojito', 'destornillador', 'agua'].includes(drinkType)) {
          // Vaso trago largo pesado: timbre medio cálido
          baseFreq = drinkType === 'agua' ? 1680 : 1540;
          partialMult = 2.45;
          decay = 0.19;
        }

        const freqs = [baseFreq * detune, baseFreq * partialMult * detune];
        freqs.forEach((f, idx) => {
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = idx === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(f, t);
          osc.frequency.exponentialRampToValueAtTime(f * 0.985, t + decay);
          const peak = Math.min(0.16, (idx === 0 ? 0.085 : 0.055) * intensity);
          gain.gain.setValueAtTime(peak, t);
          gain.gain.exponentialRampToValueAtTime(0.0008, t + (idx === 0 ? decay : decay * 0.65));
          osc.connect(gain).connect(ac.destination);
          osc.start(t);
          osc.stop(t + decay + 0.02);
        });
      };

      triggerSingleVessel(typeA || 'fernet', vesselA || 'glass', 0);
      triggerSingleVessel(typeB || 'fernet', vesselB || 'glass', 0.014);
    }

    playWaterRefresh() {
      const ac = this.ensure();
      if (!ac) return;
      const t = ac.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + i * 0.055);
        gain.gain.setValueAtTime(0.08, t + i * 0.055);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + i * 0.055 + 0.18);
        osc.connect(gain).connect(ac.destination);
        osc.start(t + i * 0.055);
        osc.stop(t + i * 0.055 + 0.2);
      });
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

    playSaltShake() {
      const ac = this.ensure();
      if (!ac) return;
      const t = ac.currentTime;
      const bufSize = Math.floor(ac.sampleRate * 0.07);
      const buf = ac.createBuffer(1, bufSize, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.4));
      }
      const src = ac.createBufferSource();
      src.buffer = buf;
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 3400;
      const gain = ac.createGain();
      gain.gain.value = 0.12;
      src.connect(filter).connect(gain).connect(ac.destination);
      src.start(t);
    }

    playLighter() {
      const ac = this.ensure();
      if (!ac) return;
      const t = ac.currentTime;
      const bufSize = Math.floor(ac.sampleRate * 0.09);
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
      gain.gain.value = 0.15;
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

    // Corta al instante el zumbido tenue de Web Audio (al silenciar, resetear o apagar Efectos)
    stopDrunkHumImmediate() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [this.drunkHumGain, this.drunkMuffleGain, this.drunkRingGain].forEach((gNode) => {
        if (gNode) {
          gNode.gain.cancelScheduledValues(now);
          gNode.gain.setValueAtTime(0.0001, now);
        }
      });
    }

    // Zumbido tenue con Web Audio únicamente en estado "Muy pasado" (>= 1.50 g/L)
    updateDrunkAudioPulse(bac, musicActive, nowMs) {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;

      if (!this.enabled || bac < 1.5 || !musicActive) {
        if (this.drunkHumGain) this.drunkHumGain.gain.setTargetAtTime(0.0001, now, 0.08);
        if (this.drunkMuffleGain) this.drunkMuffleGain.gain.setTargetAtTime(0.0001, now, 0.08);
        if (this.drunkRingGain) this.drunkRingGain.gain.setTargetAtTime(0.0001, now, 0.08);
        return;
      }

      if (!this.drunkOscA) {
        const oscA = this.ctx.createOscillator();
        const oscB = this.ctx.createOscillator();
        const humFilter = this.ctx.createBiquadFilter();
        const humGain = this.ctx.createGain();
        oscA.type = 'sine';
        oscB.type = 'sine';
        oscA.frequency.value = 144;
        oscB.frequency.value = 146.8;
        humFilter.type = 'lowpass';
        humFilter.frequency.value = 260;
        humGain.gain.value = 0.0001;
        oscA.connect(humFilter);
        oscB.connect(humFilter);
        humFilter.connect(humGain).connect(this.ctx.destination);
        oscA.start();
        oscB.start();

        this.drunkOscA = oscA;
        this.drunkOscB = oscB;
        this.drunkHumGain = humGain;
      }

      const intensity = Math.min(1, (bac - 1.5) / 1.2);
      const slowSwell = 0.5 + 0.5 * Math.sin(nowMs * 0.0016);
      this.drunkOscA.frequency.setTargetAtTime(140 + slowSwell * 10, now, 0.12);
      this.drunkOscB.frequency.setTargetAtTime(142.8 + slowSwell * 10.4, now, 0.12);
      this.drunkHumGain.gain.setTargetAtTime(0.0035 + intensity * 0.0085, now, 0.12);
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
      if (['coca', 'tonic', 'sprite', 'soda', 'prosecco'].includes(type)) {
        this.pourFilter.frequency.setTargetAtTime(1450, now, 0.05);
        this.pourGain.gain.setTargetAtTime(0.064, now, 0.05);
      } else {
        this.pourFilter.frequency.setTargetAtTime(560 + Math.sin(now * 16) * 85, now, 0.05);
        this.pourGain.gain.setTargetAtTime(0.052, now, 0.05);
      }
    }
  }

  const sfx = new BarSoundFX();

  // ---------- Configuración DPI y Escala Responsiva del Canvas ----------
  let stateReadyForResize = false;

  function setupHiDPICanvas() {
    const prevW = W;
    const prevH = H;
    const nextMobile = window.innerWidth <= 680;
    isMobileStage = nextMobile;
    W = nextMobile ? 520 : 1040;
    H = nextMobile ? 380 : 480;
    LEDGE_Y = nextMobile ? 356 : 426;
    SHELF_Y = nextMobile ? 166 : LEDGE_Y;
    TABLE_TOP_Y = nextMobile ? 180 : 238;
    applyToolHomeCoordinates(nextMobile);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.setAttribute('width', String(W));
    canvas.setAttribute('height', String(H));
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (stateReadyForResize) {
      const prevNx = state.glass.x / prevW;
      const prevNy = state.glass.y / prevH;
      state.glass.x = Math.max(38, Math.min(W - 38, prevNx * W));
      state.glass.y = Math.max(nextMobile ? 215 : 108, Math.min(H - 10, prevNy * H));

      state.iceBucket.x = nextMobile ? 96 : 132;
      state.iceBucket.y = SHELF_Y;
      state.limePlate.x = nextMobile ? 214 : 236;
      state.limePlate.y = SHELF_Y;

      state.saltShaker.homeX = TOOL_HOMES.salt.x;
      state.saltShaker.homeY = TOOL_HOMES.salt.y;
      state.lighter.homeX = TOOL_HOMES.lighter.x;
      state.lighter.homeY = TOOL_HOMES.lighter.y;

      Object.keys(state.bottles).forEach((k) => {
        const b = state.bottles[k];
        b.homeX = TOOL_HOMES[k].x;
        b.homeY = TOOL_HOMES[k].y;
        if (!state.pointer.dragging || state.pointer.dragging.ref !== b) {
          b.x = b.homeX;
          b.y = b.homeY;
        }
      });

      for (const peer of state.peers.values()) {
        if (typeof peer.nx === 'number' && typeof peer.ny === 'number') {
          peer.targetX = peer.nx * W;
          peer.targetY = peer.ny * H;
        }
      }

      updateBacUI();
      updateRoomBadgeUI();
      syncSmartPrimaryButton();
    }
  }
  setupHiDPICanvas();
  window.addEventListener('resize', setupHiDPICanvas);

  // ---------- Estado Principal ----------
  const savedGuestBac = Math.max(0, Math.min(3.2, Number(sessionStorage.getItem('brindis_bac')) || 0));

  function createBottleStateMap() {
    const map = {};
    Object.keys(TOOL_HOMES).forEach((key) => {
      if (key === 'lighter' || key === 'salt') return;
      const h = TOOL_HOMES[key];
      map[key] = {
        id: key,
        x: h.x,
        y: h.y,
        homeX: h.x,
        homeY: h.y,
        w: h.w,
        h: h.h,
        angle: 0,
        targetAngle: 0,
        pouring: false
      };
    });
    return map;
  }

  const state = {
    myId: null,
    myName: 'Tu vaso',
    roomId: 'comunitaria-1',
    isCommunity: true,
    isPrivateRoom: false,
    hideRoomName: localStorage.getItem('brindis_hide_room') === '1',
    roomMax: 10,

    // Cuenta de usuario, estado de donación y opciones de envío
    user: null,
    isAdmin: false,
    isVip: false,
    pendingDonationReport: null,
    latestDonationReceipt: null,
    pendingOpenDonateAfterLogin: false,
    unlockedDrinks: new Set(['fernet', 'agua', 'tequila', 'gancia']),
    freeResetsLeft: 1,
    authTabMode: 'login',
    payments: {
      premiumEnabled: false,
      mpConfigured: false,
      stripeConfigured: false,
      devDemoAllowed: false,
      priceArs: 2000,
      priceUsdCents: 250,
      donationDestination: {
        walletLabel: 'Ualá / Prex / AstroPay',
        alias: '',
        cvu: '',
        holder: 'Jay',
        suggestedArs: 2000,
        externalUrl: ''
      }
    },

    // Contador de alcohol en sangre (g/L)
    bac: savedGuestBac,
    lastBacSyncMs: 0,
    lastDrankType: null,

    drinkType: 'fernet',
    vesselMode: 'glass', // 'glass' | 'viajero'
    rimBurned: false,
    manualTilt: false,
    autoTilt: false,
    musicPlaying: false,
    toastingUntil: 0,
    hasToastedCurrentFill: false,
    assistedPour: null,
    hasEnteredPatio: false,

    // Regla de hielos: mínimo 2 hielos en derretimiento pasivo; a los 2 tragos sin agregar hielo nuevo se derrite todo y exige hielo
    drinksSinceNewIce: 0,
    needsMoreIce: false,
    meltingAllIce: false,

    glass: {
      x: isMobileStage ? 260 : 510,
      y: LEDGE_Y - 12,
      vx: 0,
      vy: 0,
      bottomW: 68,
      topW: 92,
      height: 148,
      angle: 0,
      targetAngle: 0,
      // Fernet
      fernet: 0,
      coca: 0,
      foam: 0,
      mix: 0.25,
      foamRings: [],
      // Tequila (vasito caballito chico)
      tequila: 0,
      hasSalt: false,
      hasLime: false,
      limeBiteAnim: 0,
      // Gin Tonic Botánico (VIP)
      gin: 0,
      tonic: 0,
      // Campari con Naranja (VIP)
      campari: 0,
      orange: 0,
      // Líquidos genéricos y fruta/guarnición para Agua, Gancia, Mojito, Aperol Spritz, Vodka con Naranja y demás tragos
      primaryFill: 0,
      mixerFill: 0,
      hasGarnish: false,
      byDrink: {},
      tippingAnim: 0,
      drinkingAnim: 0
    },

    iceBucket: {
      x: isMobileStage ? 96 : 132,
      y: SHELF_Y,
      grabbedOnce: false
    },

    limePlate: {
      x: isMobileStage ? 214 : 236,
      y: SHELF_Y
    },

    saltShaker: {
      id: 'salt',
      x: TOOL_HOMES.salt.x,
      y: TOOL_HOMES.salt.y,
      homeX: TOOL_HOMES.salt.x,
      homeY: TOOL_HOMES.salt.y,
      w: TOOL_HOMES.salt.w,
      h: TOOL_HOMES.salt.h,
      angle: 0,
      targetAngle: 0,
      shaking: false
    },

    lighter: {
      id: 'lighter',
      x: TOOL_HOMES.lighter.x,
      y: TOOL_HOMES.lighter.y,
      homeX: TOOL_HOMES.lighter.x,
      homeY: TOOL_HOMES.lighter.y,
      lit: false,
      burnProgress: 0
    },

    bottles: createBottleStateMap(),

    iceCubes: [],
    looseLimes: [],
    saltGrains: [],
    streamDrops: [],
    foamBubbles: [],
    ledgeDrips: [],
    sparkles: [],
    waveCols: new Array(19).fill(0),
    waveVels: new Array(19).fill(0),

    peers: new Map(),
    remoteBottles: new Map(),

    syncDirty: false,
    lastSyncEmit: 0,
    lastMoveEmit: 0,
    lastBottleEmit: 0,
    lastBumpClink: 0,
    lastTapeTapAt: 0,
    touchingPeers: new Set(),

    pointer: {
      x: 0,
      y: 0,
      lagX: 0,
      lagY: 0,
      prevX: 0,
      prevY: 0,
      down: false,
      isTouch: false,
      rightDown: false,
      inStirPosition: false,
      dragging: null,
      stirToastCooldown: 0
    }
  };
  stateReadyForResize = true;

  const bucketDisplayCubes = [
    { dx: -26, dy: -26, r: -0.18, s: 21 },
    { dx: -5, dy: -31, r: 0.14, s: 22 },
    { dx: 18, dy: -25, r: -0.09, s: 21 },
    { dx: -15, dy: -45, r: 0.24, s: 20 },
    { dx: 9, dy: -46, r: -0.22, s: 20 },
    { dx: -2, dy: -59, r: 0.05, s: 19 }
  ];

  // ---------- Helpers de Alcoholímetro (BAC) ----------
  function getBacStatusInfo(bac) {
    if (bac < 0.35) {
      return {
        stage: 'Sobrio',
        hint: 'Pulso firme · Música nítida'
      };
    }
    if (bac < 0.85) {
      return {
        stage: 'Entonado',
        hint: 'Leve vaivén en la mano · Música con brisa suave'
      };
    }
    if (bac < 1.55) {
      return {
        stage: 'Mareado',
        hint: 'Cuesta embocar las botellas · La música va y viene'
      };
    }
    return {
      stage: '¡Borrachera!',
      hint: 'Visión doble, mano pesada y cumbia rebajada · ¡Tomate un agua!'
    };
  }

  function isPremiumModeActive() {
    return Boolean(state.payments && state.payments.premiumEnabled);
  }

  function syncPremiumModeUI() {
    const active = isPremiumModeActive();
    btnOpenAuthModal.classList.toggle('hidden', !active);
    btnOpenDonateModal.classList.toggle('hidden', !active);
    if (!active) {
      authModal.classList.add('hidden');
      donateModal.classList.add('hidden');
    }
  }

  function updateBacUI() {
    const bac = Math.max(0, state.bac);
    const info = getBacStatusInfo(bac);
    bacValueText.textContent = `${bac.toFixed(2)} g/L · ${info.stage}`;
    const pct = Math.min(100, (bac / 2.4) * 100);
    bacMeterFill.style.width = `${pct.toFixed(1)}%`;
    bacEffectHint.textContent = info.hint;

    const compactBtn = window.innerWidth <= 680;
    if (state.isVip && isPremiumModeActive()) {
      setBtnSvgLabel(btnBacReset, 'drop', compactBtn ? 'Reset ∞' : 'Agua (∞)');
      btnBacReset.classList.remove('exhausted');
    } else if (state.freeResetsLeft > 0) {
      setBtnSvgLabel(
        btnBacReset,
        'drop',
        compactBtn ? `${state.freeResetsLeft} Reset` : `${state.freeResetsLeft} Reset Gratis`
      );
      btnBacReset.classList.remove('exhausted');
    } else {
      setBtnSvgLabel(
        btnBacReset,
        isPremiumModeActive() ? 'heart' : 'drop',
        isPremiumModeActive() ? 'Reset ∞' : compactBtn ? 'Usado' : 'Reset usado'
      );
      btnBacReset.classList.add('exhausted');
    }
  }

  function addAlcoholToBlood(baseGain) {
    if (!baseGain || baseGain <= 0.001) return;
    const mixedPenalty = state.lastDrankType && state.lastDrankType !== state.drinkType ? 1.25 : 1.0;
    state.lastDrankType = state.drinkType;
    state.bac = Math.min(3.0, state.bac + baseGain * mixedPenalty);
    sessionStorage.setItem('brindis_bac', state.bac.toFixed(3));
    updateBacUI();
    socket.emit('player:syncBac', { bac: state.bac });
  }

  // Vaivén involuntario de la mano cuando tenés alcohol en sangre al agarrar botellas, hielos o tu vaso
  function getDrunkHandOffset(nowMs) {
    if (state.bac < 0.35) return { dx: 0, dy: 0, angleWobble: 0 };
    const intensity = Math.min(1.4, (state.bac - 0.3) / 1.7);
    const amp = 28 * intensity;
    const dx =
      Math.sin(nowMs * 0.0031) * amp +
      Math.cos(nowMs * 0.0074) * amp * 0.45;
    const dy =
      Math.cos(nowMs * 0.0026) * amp * 0.72 +
      Math.sin(nowMs * 0.0063) * amp * 0.35;
    const angleWobble = Math.sin(nowMs * 0.0048) * 0.16 * intensity;
    return { dx, dy, angleWobble };
  }

  // ---------- Autenticación Separada (Modal Ingresar) y Flujo de Donación (Modal Donar) ----------
  function showAuthFeedback(msg, isSuccess = false) {
    if (!msg) {
      authMessage.classList.add('hidden');
      return;
    }
    authMessage.textContent = msg;
    authMessage.classList.toggle('success-msg', isSuccess);
    authMessage.classList.remove('hidden');
  }

  function showDonateFeedback(msg, isSuccess = false) {
    if (!msg) {
      donateMessage.classList.add('hidden');
      return;
    }
    donateMessage.textContent = msg;
    donateMessage.classList.toggle('success-msg', isSuccess);
    donateMessage.classList.remove('hidden');
  }

  function renderDonorReceiptCard() {
    const rec = state.latestDonationReceipt;
    if (!state.user || !rec) {
      donorReceiptCard.classList.add('hidden');
      return;
    }
    const statusMap = {
      reported: '⏳ En verificación en billetera oficial',
      approved: '✅ Acreditada y verificada',
      rejected: `⚠️ Observada (${rec.resolutionNote || 'verificá el N° de comprobante'})`
    };
    const dateStr = new Date(rec.approvedAt || rec.createdAt).toLocaleString('es-AR');
    donorReceiptBody.innerHTML = [
      `<div>Recibo: <strong>${escapeHtml(rec.receiptCode)}</strong> · Concepto: <strong>${escapeHtml(rec.conceptCode)}</strong></div>`,
      `<div>Estado: <strong>${escapeHtml(statusMap[rec.status] || rec.status)}</strong></div>`,
      `<div>Ref: ${escapeHtml(rec.maskedRef || '-')} · Fecha: ${escapeHtml(dateStr)}</div>`,
      rec.digitalSeal ? `<div>Sello HMAC servidor: <strong>${escapeHtml(rec.digitalSeal)}</strong></div>` : ''
    ].join('');
    donorReceiptCard.classList.remove('hidden');
  }

  let activeDonationStepMethod = null;

  function setDonationWizardStep(methodKey) {
    activeDonationStepMethod = methodKey || null;
    const dest = (state.payments && state.payments.donationDestination) || {};
    if (!donateStep1Box || !donateStep2Box) return;

    if (!activeDonationStepMethod) {
      donateStep1Box.classList.remove('hidden');
      donateStep2Box.classList.add('hidden');
      return;
    }

    donateStep1Box.classList.add('hidden');
    donateStep2Box.classList.remove('hidden');

    const stepTitles = {
      tecito: 'Paso 2 de 2 · Datos de Tecito',
      stripe: 'Paso 2 de 2 · Datos de Stripe',
      transfer: 'Paso 2 de 2 · Transferencia directa',
      mp: 'Paso 2 de 2 · Checkout Mercado Pago'
    };
    if (donateStep2Title) {
      donateStep2Title.textContent = stepTitles[activeDonationStepMethod] || 'Paso 2 de 2 · Datos para donar';
    }

    tecitoQrPanel.classList.add('hidden');
    stripeQrPanel.classList.add('hidden');
    argQrPanel.classList.add('hidden');

    tecitoMethodGroup.classList.toggle('hidden', activeDonationStepMethod !== 'tecito');
    stripeMethodGroup.classList.toggle('hidden', activeDonationStepMethod !== 'stripe');
    directTransferMethodGroup.classList.toggle(
      'hidden',
      !(activeDonationStepMethod === 'transfer' && dest.hasDirectTransfer)
    );

    const needsConceptAndReport =
      activeDonationStepMethod === 'tecito' ||
      activeDonationStepMethod === 'stripe' ||
      activeDonationStepMethod === 'transfer';
    if (donateConceptCard) {
      donateConceptCard.classList.toggle('hidden', !needsConceptAndReport);
    }
    donationReportForm.classList.toggle('hidden', state.isVip || !needsConceptAndReport);

    const showCheckoutBox =
      activeDonationStepMethod === 'mp' ||
      Boolean(dest.externalUrl && isSafeExternalCheckoutUrl(dest.externalUrl)) ||
      Boolean(state.payments && state.payments.devDemoAllowed && !state.isVip);
    vipCheckoutActions.classList.toggle('hidden', !showCheckoutBox);
  }

  if (btnSelectDonateTecito) {
    btnSelectDonateTecito.addEventListener('click', () => setDonationWizardStep('tecito'));
  }
  if (btnSelectDonateStripe) {
    btnSelectDonateStripe.addEventListener('click', () => setDonationWizardStep('stripe'));
  }
  if (btnSelectDonateTransfer) {
    btnSelectDonateTransfer.addEventListener('click', () => setDonationWizardStep('transfer'));
  }
  if (btnSelectDonateMp) {
    btnSelectDonateMp.addEventListener('click', () => setDonationWizardStep('mp'));
  }
  if (btnDonateBackStep1) {
    btnDonateBackStep1.addEventListener('click', () => {
      showDonateFeedback('');
      setDonationWizardStep(null);
    });
  }

  function renderDonationDestinationUI() {
    const dest = (state.payments && state.payments.donationDestination) || {};
    const suggested = Number(dest.suggestedArs || state.payments.priceArs || 2000);
    vipPriceTag.textContent = `Sugerido: $${suggested.toLocaleString('es-AR')} ARS (o a voluntad)`;
    donConceptValue.textContent =
      (state.user && state.user.donationConceptCode) || 'BRINDIS-USUARIO';

    if (dest.integritySeal) {
      donIntegritySealBadge.textContent = `🛡️ Sello: ${dest.integritySeal}`;
      donIntegritySealBadge.dataset.seal = dest.integritySeal;
    }

    // Canal 1 (Privado): Tecito
    const hasTecitoOption = Boolean(dest.tecitoUrl && isSafeExternalCheckoutUrl(dest.tecitoUrl));
    tecitoMethodGroup.dataset.tecitoUrl = hasTecitoOption ? dest.tecitoUrl : '';
    btnPayTecito.textContent = hasTecitoOption
      ? '🧉 Copiar código e ir a Tecito'
      : '🧉 Ir a Tecito (Configurar TECITO_URL en .env)';

    // Canal 2 (Privado): Stripe
    const hasStripeOption = Boolean(dest.stripePaymentLink || state.payments.stripeConfigured);
    btnPayStripe.textContent = hasStripeOption
      ? '💜 Ir al enlace de Stripe'
      : '💜 Ir al enlace de Stripe (Configurar en .env)';

    // Canal Opcional de Transferencia Directa: OCULTO por defecto para cuidar privacidad bancaria
    if (btnSelectDonateTransfer) {
      btnSelectDonateTransfer.classList.toggle('hidden', !dest.hasDirectTransfer);
    }
    if (dest.hasDirectTransfer) {
      donWalletLabel.textContent = dest.walletLabel || 'Transferencia directa';
      donAliasValue.textContent = dest.alias || '';
      if (dest.holder) {
        donHolderValue.textContent = dest.holder;
        donHolderRow.classList.remove('hidden');
      } else {
        donHolderRow.classList.add('hidden');
      }
      if (dest.cvu) {
        donCvuValue.textContent = dest.cvu;
        donCvuRow.classList.remove('hidden');
      } else {
        donCvuRow.classList.add('hidden');
      }
    }

    if (dest.externalUrl && isSafeExternalCheckoutUrl(dest.externalUrl)) {
      btnDonateExternalLink.href = dest.externalUrl;
      btnDonateExternalLink.classList.remove('hidden');
    } else {
      btnDonateExternalLink.classList.add('hidden');
    }

    if (btnSelectDonateMp) {
      btnSelectDonateMp.classList.toggle('hidden', !state.payments.mpConfigured);
    }
    btnPayMp.classList.toggle('hidden', !state.payments.mpConfigured);
    btnPayDevDemo.classList.toggle('hidden', !state.payments.devDemoAllowed || state.isVip);

    if (state.pendingDonationReport && !state.isVip) {
      donationPendingBanner.textContent = `⏳ Aviso recibido (${state.pendingDonationReport.receiptCode} · Código ${state.pendingDonationReport.conceptCode}). En cuanto se confirme tu donación se activan tus tragos automáticamente.`;
      donationPendingBanner.classList.remove('hidden');
    } else {
      donationPendingBanner.classList.add('hidden');
    }

    setDonationWizardStep(activeDonationStepMethod);
    renderDonorReceiptCard();
  }

  async function loadAdminPendingDonations() {
    if (!state.isAdmin) {
      adminDonationsBox.classList.add('hidden');
      return;
    }
    adminDonationsBox.classList.remove('hidden');
    adminPinRow.classList.toggle('hidden', !(state.payments && state.payments.adminPinRequired));
    const { ok, data } = await csrfFetch('/api/donations/admin/pending');
    if (!ok || !data.ok) return;

    const list = data.reports || [];
    if (list.length === 0) {
      adminDonationsList.innerHTML = '<span class="modal-hint">No hay avisos pendientes de acreditar.</span>';
      return;
    }

    adminDonationsList.innerHTML = '';
    list.forEach((rep) => {
      const row = document.createElement('div');
      row.className = 'admin-report-item';
      row.innerHTML = `
        <div>
          <strong>@${escapeHtml(rep.displayName)}</strong>
          <span class="modal-hint"> · Concepto: <code>${escapeHtml(rep.conceptCode || '')}</code> · Comprobante: ${escapeHtml(rep.receiptRef)}</span>
        </div>
        <div class="admin-report-actions">
          <button type="button" class="copy-mini-btn btn-approve">✅ Acreditar</button>
          <button type="button" class="copy-mini-btn btn-reject">✕</button>
        </div>
      `;
      row.querySelector('.btn-approve').addEventListener('click', async () => {
        const res = await csrfFetch('/api/donations/admin/decide', {
          method: 'POST',
          body: JSON.stringify({
            orderId: rep.orderId,
            action: 'approve',
            adminPin: inputAdminPin ? inputAdminPin.value.trim() : ''
          })
        });
        if (!res.ok || !res.data.ok) {
          showDonateFeedback(res.data.error || 'No se pudo aprobar.');
          return;
        }
        showDonateFeedback(`✅ Donación acreditada para @${rep.displayName}.`, true);
        loadAdminPendingDonations();
        refreshAuthStatus();
      });
      row.querySelector('.btn-reject').addEventListener('click', async () => {
        const res = await csrfFetch('/api/donations/admin/decide', {
          method: 'POST',
          body: JSON.stringify({
            orderId: rep.orderId,
            action: 'reject',
            adminPin: inputAdminPin ? inputAdminPin.value.trim() : ''
          })
        });
        if (!res.ok || !res.data.ok) {
          showDonateFeedback(res.data.error || 'No se pudo descartar.');
          return;
        }
        loadAdminPendingDonations();
      });
      adminDonationsList.appendChild(row);
    });
  }

  function applyAuthUserToState(userObj, guestFreeResets = null, paymentsCfg = null, extraMeta = {}) {
    if (paymentsCfg) {
      state.payments = { ...state.payments, ...paymentsCfg };
    }
    if (typeof extraMeta.isAdmin === 'boolean') {
      state.isAdmin = extraMeta.isAdmin;
    }
    if (extraMeta.pendingDonationReport !== undefined) {
      state.pendingDonationReport = extraMeta.pendingDonationReport;
    }
    if (extraMeta.latestDonationReceipt !== undefined) {
      state.latestDonationReceipt = extraMeta.latestDonationReceipt;
    }

    state.user = userObj || null;
    if (userObj) {
      state.isVip = Boolean(userObj.isVip);
      state.unlockedDrinks = new Set(userObj.unlockedDrinks || ['fernet', 'agua', 'tequila', 'gancia']);
      state.freeResetsLeft = Number(userObj.freeResetsLeft ?? 1);
      if (typeof userObj.bacLevel === 'number' && userObj.bacLevel > state.bac) {
        state.bac = userObj.bacLevel;
      }

      setBtnSvgLabel(btnOpenAuthModal, 'user', userObj.displayName);
      setBtnSvgLabel(btnOpenDonateModal, 'heart', state.isVip ? 'Donante' : 'Donar');
      btnOpenDonateModal.classList.toggle('donor-active', state.isVip);
      donateActiveUserLabel.textContent = `@${userObj.displayName}`;

      authLoggedOutBox.classList.add('hidden');
      authLoggedInBox.classList.remove('hidden');
      authProfileBadge.textContent = `${state.isVip ? '❤️' : '👤'} @${userObj.displayName}`;
      authProfileStatus.textContent = state.isVip
        ? 'Donación activa · Todos los tragos y resets ilimitados'
        : `Sesión iniciada · ${state.freeResetsLeft} reset gratis disponible`;
    } else {
      state.isAdmin = false;
      state.isVip = false;
      state.pendingDonationReport = null;
      state.latestDonationReceipt = null;
      state.unlockedDrinks = new Set(['fernet', 'agua', 'tequila', 'gancia']);
      if (typeof guestFreeResets === 'number') {
        state.freeResetsLeft = guestFreeResets;
      }

      setBtnSvgLabel(btnOpenAuthModal, 'user', 'Cuenta');
      setBtnSvgLabel(btnOpenDonateModal, 'heart', 'Donar');
      btnOpenDonateModal.classList.remove('donor-active');

      authLoggedOutBox.classList.remove('hidden');
      authLoggedInBox.classList.add('hidden');

      if (!state.unlockedDrinks.has(state.drinkType)) {
        switchDrinkType('fernet');
      }
    }

    vipAlreadyUnlockedMsg.classList.toggle('hidden', !state.isVip);
    donationReportForm.classList.toggle('hidden', state.isVip);
    syncPremiumModeUI();
    renderDonationDestinationUI();
    renderDrinkDropdownOptions();
    updateBacUI();
  }

  async function refreshAuthStatus() {
    try {
      const { ok, data } = await csrfFetch('/api/auth/me');
      if (ok && data.ok) {
        applyAuthUserToState(data.user, data.guestFreeResetsLeft, data.payments, {
          isAdmin: data.isAdmin,
          pendingDonationReport: data.pendingDonationReport,
          latestDonationReceipt: data.latestDonationReceipt
        });
      }
    } catch {
      // continuar en modo invitado
    }
  }

  function setAuthTab(mode) {
    state.authTabMode = mode;
    const isLogin = mode === 'login';
    tabBtnLogin.classList.toggle('active', isLogin);
    tabBtnRegister.classList.toggle('active', !isLogin);
    btnAuthSubmit.textContent = isLogin ? 'Iniciar sesión' : 'Crear usuario e ingresar';
    authPassword.autocomplete = isLogin ? 'current-password' : 'new-password';
    showAuthFeedback('');
  }

  tabBtnLogin.addEventListener('click', () => setAuthTab('login'));
  tabBtnRegister.addEventListener('click', () => setAuthTab('register'));

  // Abrir modal EXCLUSIVO de Ingreso / Cuenta
  function openAuthOnlyModal(defaultTab = 'login', forDonation = false, customMsg = '') {
    state.pendingOpenDonateAfterLogin = Boolean(forDonation);
    authDonatePromptBanner.classList.toggle('hidden', !forDonation);
    setAuthTab(defaultTab);
    showAuthFeedback(customMsg, false);
    donateModal.classList.add('hidden');
    authModal.classList.remove('hidden');
    if (!state.user) authUsername.focus();
  }

  // Abrir modal INDEPENDIENTE de Donación (si no inició sesión antes, pide iniciar sesión primero y luego abre Donar)
  function requestOpenDonateFlow(promptMsg = '') {
    if (!state.user) {
      openAuthOnlyModal('login', true, promptMsg);
      return;
    }
    authModal.classList.add('hidden');
    activeDonationStepMethod = null;
    renderDonationDestinationUI();
    showDonateFeedback(promptMsg, false);
    donateModal.classList.remove('hidden');
    if (state.isAdmin) {
      loadAdminPendingDonations();
    }
  }

  btnOpenAuthModal.addEventListener('click', () => openAuthOnlyModal('login', false));
  btnOpenDonateModal.addEventListener('click', () => requestOpenDonateFlow(''));

  btnCloseAuthModal.addEventListener('click', () => {
    state.pendingOpenDonateAfterLogin = false;
    authModal.classList.add('hidden');
  });
  authModal.addEventListener('click', (e) => {
    if (e.target === authModal) {
      state.pendingOpenDonateAfterLogin = false;
      authModal.classList.add('hidden');
    }
  });

  btnCloseDonateModal.addEventListener('click', () => donateModal.classList.add('hidden'));
  donateModal.addEventListener('click', (e) => {
    if (e.target === donateModal) donateModal.classList.add('hidden');
  });

  authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = authUsername.value.trim();
    const password = authPassword.value;
    if (!username || !password) return;

    btnAuthSubmit.disabled = true;
    const endpoint = state.authTabMode === 'login' ? '/api/auth/login' : '/api/auth/register';
    try {
      const { ok, data } = await csrfFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });
      if (!ok || !data.ok) {
        showAuthFeedback(data.error || 'No se pudo iniciar sesión.');
        return;
      }

      authPassword.value = '';
      localStorage.setItem('fernet_glass_name', data.user.displayName);
      applyAuthUserToState(data.user, null, data.payments, {
        isAdmin: data.isAdmin,
        pendingDonationReport: data.pendingDonationReport,
        latestDonationReceipt: data.latestDonationReceipt
      });

      // Reconectar Socket.IO para que tome de inmediato la cookie HttpOnly firmada
      intentionalAuthReconnect = true;
      socket.disconnect();
      socket.connect();

      // Si había tocado "❤️ Donar" antes de iniciar sesión, pasamos directo a la ventana de enviar donación
      if (state.pendingOpenDonateAfterLogin) {
        state.pendingOpenDonateAfterLogin = false;
        authModal.classList.add('hidden');
        requestOpenDonateFlow('');
        showDonateFeedback(`¡Sesión iniciada como @${data.user.displayName}! Ya podés enviar tu donación abajo.`, true);
      } else {
        showAuthFeedback(`¡Hola, ${data.user.displayName}! Tu sesión está activa.`, true);
        setTimeout(() => authModal.classList.add('hidden'), 650);
      }
    } catch {
      showAuthFeedback('Error de conexión con el servidor.');
    } finally {
      btnAuthSubmit.disabled = false;
    }
  });

  btnLogout.addEventListener('click', async () => {
    await csrfFetch('/api/auth/logout', { method: 'POST' });
    applyAuthUserToState(null, 0, null);
    await refreshAuthStatus();
    showAuthFeedback('Cerraste tu sesión.', true);
    donateModal.classList.add('hidden');
    intentionalAuthReconnect = true;
    socket.disconnect();
    socket.connect();
  });

  btnCopyAlias.addEventListener('click', async () => {
    const aliasTxt = donAliasValue.textContent.trim();
    try {
      await navigator.clipboard.writeText(aliasTxt);
      btnCopyAlias.textContent = '✅ Copiado';
      setTimeout(() => {
        btnCopyAlias.textContent = '📋 Copiar';
      }, 2000);
    } catch {
      window.prompt('Copiá el Alias oficial para enviar tu donación:', aliasTxt);
    }
  });

  btnCopyCvu.addEventListener('click', async () => {
    const cvuTxt = donCvuValue.textContent.trim();
    try {
      await navigator.clipboard.writeText(cvuTxt);
      btnCopyCvu.textContent = '✅ Copiado';
      setTimeout(() => {
        btnCopyCvu.textContent = '📋 Copiar';
      }, 2000);
    } catch {
      window.prompt('Copiá el CVU oficial para enviar tu donación:', cvuTxt);
    }
  });

  btnCopyConcept.addEventListener('click', async () => {
    const conceptTxt = donConceptValue.textContent.trim();
    try {
      await navigator.clipboard.writeText(conceptTxt);
      btnCopyConcept.textContent = '✅ Copiado';
      setTimeout(() => {
        btnCopyConcept.textContent = '📋 Copiar';
      }, 2000);
    } catch {
      window.prompt('Copiá tu Concepto único para incluirlo en la transferencia:', conceptTxt);
    }
  });

  btnCopyDonorReceipt.addEventListener('click', async () => {
    const rec = state.latestDonationReceipt;
    if (!rec) return;
    const summary = `Brindis - Comprobante Digital\nUsuario: @${state.user ? state.user.displayName : ''}\nRecibo: ${rec.receiptCode}\nConcepto: ${rec.conceptCode}\nEstado: ${rec.status}\nSello HMAC: ${rec.digitalSeal || '-'}`;
    try {
      await navigator.clipboard.writeText(summary);
      btnCopyDonorReceipt.textContent = '✅ Recibo copiado';
      setTimeout(() => {
        btnCopyDonorReceipt.textContent = '📋 Copiar recibo';
      }, 2000);
    } catch {
      window.prompt('Tu comprobante digital firmado:', summary);
    }
  });

  // Botón directo: copia tu Alias al portapapeles y lleva al usuario a SU cuenta de Mercado Pago para transferirte
  btnCopyAndGoMp.addEventListener('click', async () => {
    const dest = (state.payments && state.payments.donationDestination) || {};
    const aliasTxt = (dest.alias || donAliasValue.textContent || '').trim();
    const mpUrl = dest.mpTransferUrl || 'https://www.mercadopago.com.ar/money-out/transfer';
    if (!isSafeExternalCheckoutUrl(mpUrl)) {
      showDonateFeedback('Alerta de seguridad: enlace de Mercado Pago bloqueado.');
      return;
    }
    try {
      if (aliasTxt) await navigator.clipboard.writeText(aliasTxt);
    } catch {
      // continuar hacia MP aunque el navegador limite portapapeles
    }
    showDonateFeedback(
      `💙 Alias "${aliasTxt}" copiado. Pegalo en tu cuenta de Mercado Pago y luego avisá el comprobante abajo.`,
      true
    );
    window.open(mpUrl, '_blank', 'noopener,noreferrer');
  });

  // Visor QR Argentina (para escanear con la app de Mercado Pago o MODO)
  btnToggleArgQr.addEventListener('click', () => {
    const willOpen = argQrPanel.classList.contains('hidden');
    if (!willOpen) {
      argQrPanel.classList.add('hidden');
      return;
    }
    const dest = (state.payments && state.payments.donationDestination) || {};
    if (dest.qrImagePath) {
      argQrGraphic.innerHTML = `<img src="${escapeHtml(dest.qrImagePath)}" alt="QR Transferencias 3.0 oficial" />`;
      argQrCaption.textContent = `Escaneá este QR con tu app de Mercado Pago o MODO para enviar directo a ${dest.holder || 'Jay'}.`;
    } else if (dest.qrText && window.BrindisQR) {
      argQrGraphic.innerHTML = window.BrindisQR.renderQrSvg(dest.qrText);
      argQrCaption.textContent = `Escaneá este QR interoperable con tu app de Mercado Pago o MODO.`;
    } else if (window.BrindisQR) {
      const mpUrl = dest.mpTransferUrl || 'https://www.mercadopago.com.ar/money-out/transfer';
      argQrGraphic.innerHTML = window.BrindisQR.renderQrSvg(mpUrl);
      argQrCaption.textContent = `Escaneá con tu celular para abrir Mercado Pago y transferir al Alias "${dest.alias || 'oficial'}" (podés guardar la imagen de tu QR de Ualá/Prex en public/qr-donacion.png para pago QR directo).`;
    }
    argQrPanel.classList.remove('hidden');
  });

  async function resolveOfficialTecitoUrl() {
    const dest = (state.payments && state.payments.donationDestination) || {};
    if (!dest.tecitoUrl) return '';
    const { ok, data } = await csrfFetch('/api/payments/prepare-tecito-link', {
      method: 'POST'
    });
    if (ok && data.ok && isSafeExternalCheckoutUrl(data.checkoutUrl)) {
      return data.checkoutUrl;
    }
    return '';
  }

  btnPayTecito.addEventListener('click', async () => {
    const tecitoUrl = await resolveOfficialTecitoUrl();
    if (!tecitoUrl) {
      showDonateFeedback(
        'Para activar Tecito, pegá tu enlace oficial https://tecito.app/tu-usuario en TECITO_URL dentro del archivo .env del servidor.'
      );
      return;
    }
    const conceptTxt = donConceptValue.textContent.trim();
    try {
      if (conceptTxt) await navigator.clipboard.writeText(conceptTxt);
    } catch {
      // continuar si el navegador bloquea portapapeles
    }
    showDonateFeedback(
      `🧉 Código "${conceptTxt}" copiado. Pegalo en el mensaje de tu donación en Tecito y luego avisá el envío abajo.`,
      true
    );
    window.open(tecitoUrl, '_blank', 'noopener,noreferrer');
  });

  btnToggleTecitoQr.addEventListener('click', async () => {
    const willOpen = tecitoQrPanel.classList.contains('hidden');
    if (!willOpen) {
      tecitoQrPanel.classList.add('hidden');
      return;
    }
    const tecitoUrl = await resolveOfficialTecitoUrl();
    if (!tecitoUrl) {
      showDonateFeedback(
        'Para activar el QR de Tecito, pegá tu enlace oficial https://tecito.app/tu-usuario en TECITO_URL dentro del archivo .env del servidor.'
      );
      return;
    }
    if (window.BrindisQR) {
      tecitoQrGraphic.innerHTML = window.BrindisQR.renderQrSvg(tecitoUrl);
      tecitoQrCaption.textContent = `Escaneá para abrir Tecito.app e incluí tu código ${donConceptValue.textContent.trim()} en el mensaje.`;
      tecitoQrPanel.classList.remove('hidden');
      showDonateFeedback('');
    }
  });

  async function resolveOfficialStripeUrl() {
    const dest = (state.payments && state.payments.donationDestination) || {};
    const hasAnyStripe = Boolean(dest.stripePaymentLink || (state.payments && state.payments.stripeConfigured));
    if (!hasAnyStripe) return '';

    const { ok, data } = await csrfFetch('/api/payments/prepare-stripe-link', {
      method: 'POST'
    });
    if (ok && data.ok && isSafeExternalCheckoutUrl(data.checkoutUrl)) {
      return data.checkoutUrl;
    }
    return '';
  }

  // Visor QR de Stripe (genera el QR SVG local de la URL oficial HTTPS de Stripe)
  btnToggleStripeQr.addEventListener('click', async () => {
    const willOpen = stripeQrPanel.classList.contains('hidden');
    if (!willOpen) {
      stripeQrPanel.classList.add('hidden');
      return;
    }
    const stripeUrl = await resolveOfficialStripeUrl();
    if (!stripeUrl) {
      showDonateFeedback(
        'Para activar el enlace y QR de Stripe, pegá tu link oficial https://buy.stripe.com/... en STRIPE_PAYMENT_LINK dentro del archivo .env del servidor.'
      );
      return;
    }
    if (window.BrindisQR) {
      stripeQrGraphic.innerHTML = window.BrindisQR.renderQrSvg(stripeUrl);
      stripeQrCaption.textContent =
        'Escaneá con la cámara de tu celular para donar de forma segura en Stripe.';
      stripeQrPanel.classList.remove('hidden');
      showDonateFeedback('');
    }
  });

  donationReportForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.user) {
      requestOpenDonateFlow('');
      return;
    }
    const receiptRef = inputDonationReceipt.value.trim();
    if (!receiptRef) return;

    btnSubmitDonationReport.disabled = true;
    try {
      const dest = (state.payments && state.payments.donationDestination) || {};
      const { ok, data } = await csrfFetch('/api/donations/report', {
        method: 'POST',
        body: JSON.stringify({
          receiptRef,
          displayedAlias: dest.hasDirectTransfer && dest.alias ? donAliasValue.textContent.trim() : '',
          displayedTecitoUrl: dest.tecitoUrl ? tecitoMethodGroup.dataset.tecitoUrl || '' : '',
          displayedSeal: donIntegritySealBadge.dataset.seal || ''
        })
      });
      if (!ok || !data.ok) {
        showDonateFeedback(data.error || 'No se pudo registrar el aviso.');
        return;
      }
      inputDonationReceipt.value = '';
      state.pendingDonationReport = data.report;
      if (data.latestDonationReceipt) {
        state.latestDonationReceipt = data.latestDonationReceipt;
      }
      renderDonationDestinationUI();
      showDonateFeedback(
        `❤️ ¡Gracias! Emitimos tu recibo ${data.report.receiptCode} en verificación. Apenas se confirme en la billetera se activan tus beneficios.`,
        true
      );
      if (state.isAdmin) loadAdminPendingDonations();
    } finally {
      btnSubmitDonationReport.disabled = false;
    }
  });

  btnRefreshAdminDonations.addEventListener('click', () => loadAdminPendingDonations());

  async function startSecureCheckout(provider) {
    if (!state.user) {
      requestOpenDonateFlow('');
      return;
    }
    showDonateFeedback('Generando enlace cifrado en pasarela oficial...', true);
    const { ok, data } = await csrfFetch('/api/payments/create-checkout', {
      method: 'POST',
      body: JSON.stringify({ provider, sku: 'pack_mecenas' })
    });

    if (!ok || !data.ok) {
      showDonateFeedback(data.error || 'Esa pasarela no está habilitada en el servidor.');
      return;
    }

    if (data.alreadyVip) {
      applyAuthUserToState(data.user);
      return;
    }

    if (!isSafeExternalCheckoutUrl(data.checkoutUrl)) {
      showDonateFeedback('Alerta de seguridad: se bloqueó una URL externa no oficial.');
      return;
    }

    window.location.assign(data.checkoutUrl);
  }

  btnPayMp.addEventListener('click', () => startSecureCheckout('mercadopago'));
  btnPayStripe.addEventListener('click', async () => {
    const stripeUrl = await resolveOfficialStripeUrl();
    if (!stripeUrl) {
      showDonateFeedback(
        'Para activar Stripe, pegá tu enlace oficial https://buy.stripe.com/... en STRIPE_PAYMENT_LINK (o STRIPE_SECRET_KEY) dentro del archivo .env del servidor.'
      );
      return;
    }
    window.open(stripeUrl, '_blank', 'noopener,noreferrer');
  });

  btnPayDevDemo.addEventListener('click', async () => {
    if (!state.user) {
      requestOpenDonateFlow('');
      return;
    }
    const { ok, data } = await csrfFetch('/api/payments/dev-simulate', { method: 'POST' });
    if (!ok || !data.ok) {
      showDonateFeedback(data.error || 'No se pudo simular la donación.');
      return;
    }
    applyAuthUserToState(data.user);
    sfx.playToastCheer();
    showDonateFeedback('❤️ ¡Donación acreditada! Ya tenés desbloqueados Gin Tonic, Campari y resets ilimitados.', true);
    setSubtitle('❤️ ¡Gracias por tu donación! Nuevos tragos desbloqueados: Gin Tonic Botánico y Campari con Naranja.');
  });

  // Botón de 1 Reset Gratuito del Alcoholímetro
  btnBacReset.addEventListener('click', async () => {
    if (!state.isVip && state.freeResetsLeft <= 0) {
      if (!isPremiumModeActive()) {
        setSubtitle('💧 Ya usaste tu 1 reset gratuito de esta sesión. El alcohol va bajando de a poco solo.');
        return;
      }
      requestOpenDonateFlow(
        'Ya usaste tu 1 reset gratuito. Con una donación desbloqueás resets ilimitados y más tragos.'
      );
      return;
    }

    if (state.bac < 0.03) {
      setSubtitle('💧 Ya estás sobrio (0.00 g/L). Guardá tu reset gratuito para cuando suba el alcohol.');
      return;
    }

    const { ok, data } = await csrfFetch('/api/bac/reset', { method: 'POST' });
    if (!ok || !data.ok) {
      if (data && data.needsUpgrade) {
        state.freeResetsLeft = 0;
        updateBacUI();
        if (!isPremiumModeActive()) {
          setSubtitle('💧 Ya usaste tu 1 reset gratuito de esta sesión. El alcohol va bajando de a poco solo.');
          return;
        }
        requestOpenDonateFlow(data.error || 'Ya usaste tu 1 reset gratuito.');
      }
      return;
    }

    state.bac = 0;
    state.lastDrankType = null;
    sessionStorage.setItem('brindis_bac', '0');
    state.freeResetsLeft = Number(data.freeResetsLeft ?? 0);
    if (state.user) {
      state.user.freeResetsLeft = state.freeResetsLeft;
      applyAuthUserToState(state.user);
    } else {
      updateBacUI();
    }

    sfx.playWaterRefresh();
    cutAllAlcoholAudioEffectsImmediately(true);
    socket.emit('player:syncBac', { bac: 0 });
    greetingTitle.textContent = '¡Como nuevo!';
    setSubtitle('💧 Vaso de agua helada: alcohol en sangre en 0.00 g/L. Pulso firme y música nítida otra vez.');
  });

  // ---------- Menú Desplegable de Bebidas ----------
  function getDrinkMeta(drinkType = state.drinkType) {
    return DRINKS_CATALOG.find((d) => d.id === drinkType) || DRINKS_CATALOG[0];
  }

  function getDrinkFruitMeta(drinkType = state.drinkType) {
    const meta = getDrinkMeta(drinkType);
    return meta.fruit ? FRUIT_META[meta.fruit] || null : null;
  }

  function isDrinkUnlocked(drinkId) {
    if (!isPremiumModeActive()) return true;
    const meta = getDrinkMeta(drinkId);
    return !meta.vip || state.isVip || state.unlockedDrinks.has(drinkId);
  }

  function getActiveVesselMetrics(drinkType = state.drinkType) {
    return getDrinkMeta(drinkType).metrics;
  }

  function getActiveBottleKeysForDrink(drinkType = state.drinkType) {
    const meta = getDrinkMeta(drinkType);
    return meta.bottles || ['fernet', 'coca'];
  }

  // Guarda y restaura el vaso de cada bebida para que cada trago conserve su propio nivel y su fruta
  function saveDrinkSlotState(drinkType) {
    const g = state.glass;
    g.byDrink[drinkType] = {
      primaryFill: g.primaryFill,
      mixerFill: g.mixerFill,
      hasGarnish: Boolean(g.hasGarnish)
    };
  }

  function loadDrinkSlotState(drinkType) {
    const g = state.glass;
    const slot = g.byDrink[drinkType] || { primaryFill: 0, mixerFill: 0, hasGarnish: false };
    g.primaryFill = slot.primaryFill || 0;
    g.mixerFill = slot.mixerFill || 0;
    g.hasGarnish = drinkType === 'tequila' ? Boolean(g.hasLime || slot.hasGarnish) : Boolean(slot.hasGarnish);
    if (drinkType === 'tequila') g.hasLime = g.hasGarnish;
  }

  function syncContextualDockButtons() {
    const meta = getDrinkMeta(state.drinkType);
    const fruitMeta = getDrinkFruitMeta(state.drinkType);
    const isFernet = state.drinkType === 'fernet';
    const isTequila = state.drinkType === 'tequila';

    document.querySelectorAll('.fernet-only-btn').forEach((el) => el.classList.toggle('hidden', !isFernet));
    document.querySelectorAll('.tequila-only-btn').forEach((el) => el.classList.toggle('hidden', !isTequila));

    if (btnQuickIce) {
      btnQuickIce.classList.toggle('hidden', !meta.usesIce);
    }
    if (btnQuickFruit) {
      if (fruitMeta) {
        const cleanFruitName = fruitMeta.label.charAt(0) + fruitMeta.label.slice(1).toLowerCase();
        setBtnSvgLabel(btnQuickFruit, 'fruit', cleanFruitName);
        btnQuickFruit.classList.remove('hidden');
        btnQuickFruit.classList.toggle('active', Boolean(state.glass.hasGarnish));
      } else {
        btnQuickFruit.classList.add('hidden');
        btnQuickFruit.classList.remove('active');
      }
    }
  }

  const BOTTLE_SHORT_NAMES = {
    fernet: 'Fernet',
    coca: 'Coca',
    water: 'Agua',
    tequila: 'Tequila',
    gancia: 'Gancia',
    sprite: 'Sprite',
    gin: 'Gin',
    tonic: 'Tónica',
    campari: 'Campari',
    orange: 'Naranja',
    rum: 'Ron',
    soda: 'Soda',
    aperol: 'Aperol',
    prosecco: 'Prosecco',
    vodka: 'Vodka'
  };

  // Calcula qué bebida falta servir y hasta qué nivel exacto completar sin rebalsar
  function computeServePlan() {
    const meta = getDrinkMeta(state.drinkType);
    const bottles = meta.bottles || ['fernet', 'coca'];
    const parts = getDrinkFillParts(state.glass, state.drinkType);
    const total = parts.primary + parts.mixer;

    if (bottles.length === 1) {
      const singleTool = bottles[0];
      const shortName = BOTTLE_SHORT_NAMES[singleTool] || 'bebida';
      const idealTotal = state.drinkType === 'tequila' ? 0.86 : 0.88;
      if (total >= idealTotal - 0.03) {
        return {
          canPour: false,
          tool: singleTool,
          stopField: 'total',
          targetValue: idealTotal,
          buttonLabel: 'Vaso lleno'
        };
      }
      return {
        canPour: true,
        tool: singleTool,
        stopField: 'total',
        targetValue: idealTotal,
        buttonLabel: `Servir ${shortName}`
      };
    }

    // Bebidas de 2 botellas: primero la medida justa de la base y luego complementa solo lo que falta
    const idealTotal = state.drinkType === 'fernet' ? 0.84 : 0.88;
    const idealPrimaryRatio =
      state.drinkType === 'aperol' ? 0.42 : state.drinkType === 'gancia' ? 0.35 : 0.3;
    const idealPrimaryAmt = idealTotal * idealPrimaryRatio;

    if (total >= idealTotal - 0.03) {
      return {
        canPour: false,
        tool: bottles[1],
        stopField: 'total',
        targetValue: idealTotal,
        buttonLabel: 'Vaso lleno'
      };
    }

    // Si falta la bebida base (ej: Fernet < 30%), sirve solo lo que falta de la base
    if (parts.primary < idealPrimaryAmt - 0.025) {
      const cappedPrimaryTarget = Math.min(idealPrimaryAmt, Math.max(parts.primary + 0.06, idealTotal - parts.mixer));
      const baseName = BOTTLE_SHORT_NAMES[bottles[0]] || 'base';
      return {
        canPour: true,
        tool: bottles[0],
        stopField: 'primary',
        targetValue: cappedPrimaryTarget,
        buttonLabel: `Servir ${baseName}`
      };
    }

    // La base ya está en su medida -> cambia automáticamente a servir el complemento hasta completar
    const mixerName = BOTTLE_SHORT_NAMES[bottles[1]] || 'complemento';
    return {
      canPour: true,
      tool: bottles[1],
      stopField: 'total',
      targetValue: idealTotal,
      buttonLabel: `Servir ${mixerName}`
    };
  }

  // ---------- Repertorio de Chistes de Barra, Veredictos y Frases del León (Cero tutorial) ----------
  const BAR_JOKES_POOL = [
    '«¿Para qué tomás si sabés cómo te ponés?» — El León nunca miente.',
    '🦁 «Tramposa y mentirosa...» pero al 70/30 nunca se le dice que no.',
    '🧊 Regla N°1 del patio: al que sirve tibio se le quita el carnet de asador.',
    '👇 Si no lo revolvés con el dedito, legalmente no cuenta como fernet.',
    '🥃 «Un solo fernet y me voy temprano» — Mentiras históricas volumen 4.',
    '🫧 Dos dedos de espuma: ni capuchino de cafetería ni Coca desgasificada.',
    '🍾 En botella cortada y con el borde quemado pega un 35% más místico.',
    '🎶 «Le pido a Dios...» que este hielo aguante tres rondas más.',
    '📱 «No le voy a escribir a mi ex» — *procede a servir un 50/50 venenoso*.',
    '🥂 Chocar el vaso a distancia también da 7 años de buena suerte en la previa.',
    '💧 Un vasito de agua entre ronda y ronda: consejo de veterano de mil fiestas.',
    '🔥 «Después de ti ya no hay más nada...» salvo otra jarra bien helada.'
  ];

  let currentJokeIdx = Math.floor(Math.random() * BAR_JOKES_POOL.length);
  let guideOverrideUntilMs = 0;

  function pickNextBarJoke() {
    currentJokeIdx = (currentJokeIdx + 1) % BAR_JOKES_POOL.length;
    return BAR_JOKES_POOL[currentJokeIdx];
  }

  function computeLiveJokeOrVerdict() {
    const liveVerdict = (verdictText && verdictText.textContent.trim()) || '';
    if (liveVerdict) return liveVerdict;
    return BAR_JOKES_POOL[currentJokeIdx];
  }

  function syncAllJokeDisplays(customText) {
    const textToShow = customText || computeLiveJokeOrVerdict();
    if (statusSubtitle) {
      statusSubtitle.textContent = textToShow;
    }
    const songQuote = (floatingQuote && floatingQuote.textContent.trim()) || '';
    if (rocolaJokeStrip) {
      rocolaJokeStrip.textContent = customText || songQuote || BAR_JOKES_POOL[currentJokeIdx];
    }
    if (miniNowPlayingSub && (!jukebox.tracks.length || !jukebox.isPlaying)) {
      miniNowPlayingSub.textContent = textToShow;
    }
  }

  if (btnNextJoke) {
    btnNextJoke.addEventListener('click', () => {
      const joke = pickNextBarJoke();
      guideOverrideUntilMs = performance.now() + 9000;
      syncAllJokeDisplays(joke);
    });
  }

  // Rotación suave de chistes cuando estás charlando sin tocar el vaso
  setInterval(() => {
    if (performance.now() < guideOverrideUntilMs) return;
    const g = state.glass;
    const liquid = getCurrentDrinkLiquidTotal(g, state.drinkType);
    if (liquid < 0.02) {
      const joke = pickNextBarJoke();
      syncAllJokeDisplays(joke);
    }
  }, 11000);

  function syncSmartPrimaryButton() {
    const meta = getDrinkMeta(state.drinkType);
    const parts = getDrinkFillParts(state.glass, state.drinkType);
    const total = parts.primary + parts.mixer;
    const minDrinkable = state.drinkType === 'tequila' ? 0.1 : 0.08;
    const canDrinkNow = total >= minDrinkable && !(meta.usesIce && state.needsMoreIce);
    const compactMobile = window.innerWidth <= 420;
    const iceCount = getMyIceCount();
    const plan = computeServePlan();

    // 1° Botón fijo principal: Tomar (nunca se oculta ni cambia de lugar)
    if (btnDrink) {
      btnDrink.classList.remove('hidden');
      btnDrink.disabled = !canDrinkNow;
    }

    // 2° Botón fijo: Agregar hielo (o Agregar sal en Tequila)
    if (btnQuickIce && meta.usesIce) {
      setBtnSvgLabel(btnQuickIce, 'ice', compactMobile ? 'Hielo' : 'Agregar hielo');
    }
    if (btnQuickSalt && state.drinkType === 'tequila') {
      setBtnSvgLabel(btnQuickSalt, 'salt', compactMobile ? 'Sal' : 'Agregar sal');
    }

    // 3° Botón fijo: Servir (cambia dinámicamente entre bebida base y complemento según lo que falte)
    if (btnSmartAction) {
      btnSmartAction.disabled = !plan.canPour;
      const displayLabel =
        compactMobile && plan.canPour
          ? plan.buttonLabel.replace(/^Servir\s+/i, '+ ')
          : plan.buttonLabel;
      if (btnSmartAction.dataset.label !== displayLabel) {
        btnSmartAction.dataset.label = displayLabel;
        setBtnSvgLabel(btnSmartAction, 'pour', displayLabel);
      }
    }

    // Fila secundaria: ¡Brindar! siempre visible en su lugar fijo
    if (btnToast) {
      btnToast.classList.remove('hidden');
    }

    // Halo vivo sincronizado con el progreso del vaso (guía visual clara a la acción actual sin mover botones)
    const needsIceStep = meta.usesIce && (state.needsMoreIce || (iceCount === 0 && total < 0.08));
    const needsSaltStep = state.drinkType === 'tequila' && !state.glass.hasSalt && total < 0.08;
    const needsPourStep = !needsIceStep && !needsSaltStep && plan.canPour && total < 0.72;

    [btnQuickIce, btnQuickSalt, btnSmartAction, btnDrink].forEach((el) => {
      if (el) el.classList.remove('step-focus-cta');
    });

    if (needsIceStep && btnQuickIce) {
      btnQuickIce.classList.add('step-focus-cta');
    } else if (needsSaltStep && btnQuickSalt) {
      btnQuickSalt.classList.add('step-focus-cta');
    } else if (needsPourStep && btnSmartAction && !btnSmartAction.disabled) {
      btnSmartAction.classList.add('step-focus-cta');
    } else if (canDrinkNow && btnDrink) {
      btnDrink.classList.add('step-focus-cta');
    }

    if (performance.now() >= guideOverrideUntilMs) {
      syncAllJokeDisplays();
    }
  }

  function syncMyVesselDimensions() {
    const m = getActiveVesselMetrics(state.drinkType);
    state.glass.topW = m.topW;
    state.glass.bottomW = m.bottomW;
    state.glass.height = m.height;
  }

  function renderDrinkDropdownOptions() {
    drinkDropdownMenu.innerHTML = '';
    DRINKS_CATALOG.forEach((drink) => {
      const unlocked = isDrinkUnlocked(drink.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.role = 'option';
      btn.className = `drink-option-btn${drink.id === state.drinkType ? ' selected' : ''}`;
      btn.setAttribute('aria-selected', String(drink.id === state.drinkType));

      let badgeHtml = '';
      if (isPremiumModeActive() && drink.vip) {
        badgeHtml = unlocked
          ? '<span class="vip-open-pill">❤️ Donante</span>'
          : '<span class="vip-lock-pill">❤️ Con donación</span>';
      }

      const descText = isPremiumModeActive()
        ? drink.desc
        : drink.desc.replace(/^(Gratis|Donantes)\s*·\s*/, '');

      btn.innerHTML = `
        <span class="drink-opt-title"><span>${drink.label}</span>${badgeHtml}</span>
        <span class="drink-opt-desc">${descText}</span>
      `;
      btn.addEventListener('click', () => {
        closeDrinkDropdown();
        if (!unlocked) {
          requestOpenDonateFlow(
            `Desbloqueá "${drink.label}" y resets ilimitados haciendo una donación.`
          );
          return;
        }
        switchDrinkType(drink.id);
      });
      drinkDropdownMenu.appendChild(btn);
    });
  }

  function toggleDrinkDropdown() {
    const isOpen = !drinkDropdownMenu.classList.contains('hidden');
    if (isOpen) closeDrinkDropdown();
    else {
      renderDrinkDropdownOptions();
      drinkDropdownMenu.classList.remove('hidden');
      drinkDropdown.classList.add('open');
      drinkDropdownBtn.setAttribute('aria-expanded', 'true');
    }
  }

  function closeDrinkDropdown() {
    drinkDropdownMenu.classList.add('hidden');
    drinkDropdown.classList.remove('open');
    drinkDropdownBtn.setAttribute('aria-expanded', 'false');
  }

  drinkDropdownBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleDrinkDropdown();
  });

  window.addEventListener('click', (e) => {
    if (!drinkDropdown.contains(e.target)) {
      closeDrinkDropdown();
    }
  });

  let mixWarnTimer = null;

  const QUICK_TIPS_BY_DRINK = {
    fernet:
      '1️⃣ Poné hielo (+Hielo o arrastrá) · 2️⃣ Serví Fernet (30%) · 3️⃣ Completá con Coca · 💡 Mové tu vaso por toda la mesa',
    agua:
      '1️⃣ Poné hielo fresco · 2️⃣ Serví Agua Mineral · 3️⃣ Sumá rodaja de limón del plato · 💡 Hidrata y baja un poquito el alcohol',
    tequila:
      '1️⃣ Escarchá con sal · 2️⃣ Serví el Tequila · 3️⃣ Sumá lima del plato · 💡 Chocá tu vasito con cualquier vaso o copa',
    gancia:
      '1️⃣ Poné abundante hielo · 2️⃣ Serví Gancia (35%) · 3️⃣ Completá con Sprite y sumá limón del plato',
    gintonic:
      '1️⃣ Enfriá la copa con hielo · 2️⃣ Serví Gin azul (30%) · 3️⃣ Agua Tónica + pepino y lima del plato',
    campari:
      '1️⃣ Poné 3 hielos · 2️⃣ Serví Campari (30%) · 3️⃣ Jugo de Naranja + rodaja de naranja del plato',
    mojito:
      '1️⃣ Llená con hielo · 2️⃣ Serví Ron blanco (30%) · 3️⃣ Completá con Soda y sumá lima y menta fresca',
    aperol:
      '1️⃣ Poné hielo en la copa · 2️⃣ Serví Aperol (40%) · 3️⃣ Completá con Prosecco y sumá naranja del plato',
    destornillador:
      '1️⃣ Poné hielo en el vaso · 2️⃣ Serví Vodka helado (30%) · 3️⃣ Jugo de Naranja + rodaja de naranja'
  };

  function updateQuickTips(drinkType = state.drinkType) {
    if (!quickTips || !quickTipsText) return;
    quickTipsText.textContent = QUICK_TIPS_BY_DRINK[drinkType] || QUICK_TIPS_BY_DRINK.fernet;
    // Conservamos UNA sola guía según el paso (#statusSubtitle)
    quickTips.classList.add('hidden');
  }

  if (btnCloseQuickTips) {
    btnCloseQuickTips.addEventListener('click', () => {
      localStorage.setItem('brindis_tips_hidden', '1');
      quickTips.classList.add('hidden');
    });
  }

  function updateNameChip() {
    if (nameChipValue) {
      nameChipValue.textContent = state.myName || 'Tu vaso';
    }
    updateRoomMembersUI();
  }

  function openInlineNameEditor() {
    if (!inlineNameForm || !btnNameChip) return;
    const saved = (localStorage.getItem('fernet_glass_name') || '').trim();
    inlineNameInput.value = saved || (!/^Vaso \d+$/i.test(state.myName) ? state.myName : '');
    inlineNameError.classList.add('hidden');
    btnNameChip.classList.add('hidden');
    inlineNameForm.classList.remove('hidden');
    inlineNameInput.focus();
    inlineNameInput.select();
  }

  function closeInlineNameEditor() {
    if (!inlineNameForm || !btnNameChip) return;
    inlineNameForm.classList.add('hidden');
    inlineNameError.classList.add('hidden');
    btnNameChip.classList.remove('hidden');
  }

  if (btnNameChip) {
    btnNameChip.addEventListener('click', () => openInlineNameEditor());
  }
  if (btnInlineNameCancel) {
    btnInlineNameCancel.addEventListener('click', () => closeInlineNameEditor());
  }
  if (inlineNameInput) {
    inlineNameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeInlineNameEditor();
    });
  }
  if (inlineNameForm) {
    inlineNameForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const desired = inlineNameInput.value.trim();
      socket.emit('player:setName', { playerName: desired }, (res) => {
        if (!res || !res.ok) {
          inlineNameError.textContent = (res && res.error) || 'No se pudo cambiar el nombre.';
          inlineNameError.classList.remove('hidden');
          return;
        }
        if (desired) localStorage.setItem('fernet_glass_name', desired);
        else localStorage.removeItem('fernet_glass_name');
        state.myName = res.name;
        updateNameChip();
        closeInlineNameEditor();
        setSubtitle(`🏷️ Tu vaso ahora dice "${res.name}".`);
      });
    });
  }

  function switchDrinkType(nextType) {
    if (state.drinkType === nextType) return;
    if (!isDrinkUnlocked(nextType)) {
      requestOpenDonateFlow('');
      return;
    }

    saveDrinkSlotState(state.drinkType);
    state.drinkType = nextType;
    loadDrinkSlotState(nextType);

    if (nextType !== 'fernet' && state.vesselMode === 'viajero') {
      state.vesselMode = 'glass';
      setBtnSvgLabel(btnVesselMode, 'viajero', 'Viajero');
      btnVesselMode.classList.remove('active');
    }
    state.assistedPour = null;
    state.hasToastedCurrentFill = false;
    syncMyVesselDimensions();

    const selectedMeta = getDrinkMeta(nextType);
    currentDrinkLabel.textContent = selectedMeta.label.replace(/^[^\wÁÉÍÓÚÑáéíóúñ]+\s*/, '');
    renderDrinkDropdownOptions();

    if (nextType === 'agua') {
      mixWarningBanner.textContent = '💧 Buena idea: tomar agua hidrata y no sube el alcohol';
    } else {
      mixWarningBanner.textContent = '⚠️ Ten cuidado al mezclar bebidas';
    }
    mixWarningBanner.classList.remove('hidden');
    if (mixWarnTimer) clearTimeout(mixWarnTimer);
    mixWarnTimer = setTimeout(() => {
      mixWarningBanner.classList.add('hidden');
    }, 6500);

    if (nextType !== 'fernet') {
      state.manualTilt = false;
      canvas.classList.remove('stir-finger-cursor');
    }

    syncContextualDockButtons();

    const switchSubtitles = {
      fernet: 'De vuelta al clásico Fernet con Coca.',
      agua: '💧 Vaso de agua fresca listo con hielo y plato de limón (0% alcohol).',
      tequila: 'Ten cuidado al mezclar bebidas · Vasito caballito listo con sal y plato de lima.',
      gancia: 'Ten cuidado al mezclar bebidas · Prepará un Gancia con Sprite, hielo y limón.',
      gintonic: 'Ten cuidado al mezclar bebidas · Copa balón lista: hielo, Gin, Tónica, pepino y lima.',
      campari: 'Ten cuidado al mezclar bebidas · Poné hielo, Campari, Jugo de Naranja y rodaja de naranja.',
      mojito: 'Ten cuidado al mezclar bebidas · Prepará un Mojito con hielo, Ron, Soda, lima y menta.',
      aperol: 'Ten cuidado al mezclar bebidas · Copa lista para tu Aperol Spritz con Prosecco y naranja.',
      destornillador: 'Ten cuidado al mezclar bebidas · Vodka bien frío con Jugo de Naranja y rodaja de naranja.'
    };
    setSubtitle(switchSubtitles[nextType] || 'Bebida lista en la barra.');

    sfx.playClink(0.7);
    updateQuickTips(nextType);
    state.syncDirty = true;
    updateHUD();
  }

  renderDrinkDropdownOptions();
  syncContextualDockButtons();
  updateBacUI();
  updateNameChip();
  updateQuickTips();

  // ---------- Aviso Social de Brindis ("¡Fulano brindó con vos!") ----------
  let socialToastTimer = null;
  function showSocialToastBanner(message) {
    if (!socialToastBanner || !message) return;
    socialToastBanner.innerHTML = `${UI_ICONS.toast}<span>${escapeHtml(message)}</span>`;
    socialToastBanner.classList.remove('hidden');
    if (socialToastTimer) clearTimeout(socialToastTimer);
    socialToastTimer = setTimeout(() => {
      socialToastBanner.classList.add('hidden');
    }, 3800);
  }

  // ---------- Menú Móvil y Pestañas Inferiores (Mesa / Rocola) ----------
  function closeMobileTopMenu() {
    if (!topbarMenuDrawer || !btnMobileMenuToggle) return;
    topbarMenuDrawer.classList.remove('open');
    btnMobileMenuToggle.setAttribute('aria-expanded', 'false');
  }

  if (btnMobileMenuToggle && topbarMenuDrawer) {
    btnMobileMenuToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !topbarMenuDrawer.classList.contains('open');
      topbarMenuDrawer.classList.toggle('open', willOpen);
      btnMobileMenuToggle.setAttribute('aria-expanded', String(willOpen));
    });

    window.addEventListener('click', (e) => {
      if (!topbarMenuDrawer.contains(e.target) && e.target !== btnMobileMenuToggle) {
        closeMobileTopMenu();
      }
    });
  }

  function setMobileTab(tabName) {
    const isMesa = tabName !== 'rocola';
    if (workspaceEl) {
      workspaceEl.dataset.mobileTab = isMesa ? 'mesa' : 'rocola';
    }
    if (tabBtnMesa) {
      tabBtnMesa.classList.toggle('active', isMesa);
      tabBtnMesa.setAttribute('aria-selected', String(isMesa));
    }
    if (tabBtnRocola) {
      tabBtnRocola.classList.toggle('active', !isMesa);
      tabBtnRocola.setAttribute('aria-selected', String(!isMesa));
    }
    if (isMesa) {
      setupHiDPICanvas();
    }
  }

  if (tabBtnMesa) tabBtnMesa.addEventListener('click', () => setMobileTab('mesa'));
  if (tabBtnRocola) tabBtnRocola.addEventListener('click', () => setMobileTab('rocola'));
  if (btnMiniOpenRocola) btnMiniOpenRocola.addEventListener('click', () => setMobileTab('rocola'));

  // ---------- Socket.IO + Pantalla de Bienvenida + Cuenta Regresiva a 2027 ----------
  const socket = window.io({
    withCredentials: true,
    reconnection: true,
    reconnectionDelay: 800,
    reconnectionDelayMax: 4000
  });
  let hasJoinedOnce = false;
  let intentionalAuthReconnect = false;
  let wasDisconnectedFromRoom = false;
  let reconnectBannerTimer = null;

  function showConnectionBanner(msg, isRecovered = false) {
    if (!connectionBanner) return;
    if (reconnectBannerTimer) {
      clearTimeout(reconnectBannerTimer);
      reconnectBannerTimer = null;
    }
    if (!msg) {
      connectionBanner.classList.add('hidden');
      connectionBanner.classList.remove('reconnected');
      return;
    }
    connectionBanner.textContent = msg;
    connectionBanner.classList.toggle('reconnected', Boolean(isRecovered));
    connectionBanner.classList.remove('hidden');
    if (isRecovered) {
      reconnectBannerTimer = setTimeout(() => {
        connectionBanner.classList.add('hidden');
        connectionBanner.classList.remove('reconnected');
      }, 2800);
    }
  }
  const urlParams = new URLSearchParams(window.location.search);
  const initialUrlRoom = (urlParams.get('sala') || '').trim();
  const paymentReturnState = (urlParams.get('pago') || '').trim();
  const testCountdownParam = Number(urlParams.get('test'));
  const hasCountdownTest = Number.isFinite(testCountdownParam) && testCountdownParam > 0;
  const countdownTargetMs = hasCountdownTest
    ? Date.now() + testCountdownParam * 1000
    : new Date(2027, 0, 1, 0, 0, 0, 0).getTime();

  // Ingreso directo sin pantalla intermedia: si tiene ?sala= va a esa sala, si no entra directo a comunitaria
  state.hasEnteredPatio = true;
  if (welcomeScreen) {
    welcomeScreen.classList.add('hidden');
  }

  let lastTickSecondPlayed = null;
  let happy2027Celebrated = false;
  let fireworksActiveUntilMs = 0;

  // Cuenta regresiva recalculada desde el reloj local hasta 00:00 del 1/1/2027 (o ?test=10)
  function updateNewYearCountdown() {
    const diffMs = countdownTargetMs - Date.now();

    if (diffMs <= 0) {
      if (welcomeCountdown) welcomeCountdown.textContent = '¡Feliz 2027!';
      if (patioCountdownText) patioCountdownText.textContent = '¡Feliz 2027!';
      if (countdownStrip) {
        countdownStrip.classList.remove('final-ten');
        countdownStrip.classList.add('new-year-arrived');
      }
      if (!happy2027Celebrated) {
        happy2027Celebrated = true;
        fireworksActiveUntilMs = performance.now() + 35000;
        if (state.hasEnteredPatio) {
          sfx.playCountdownTick(0);
          sfx.playToastCheer();
        }
      }
      return;
    }

    const ceilSec = Math.ceil(diffMs / 1000);
    if (ceilSec <= 10) {
      if (countdownStrip) {
        countdownStrip.classList.add('final-ten');
        countdownStrip.classList.remove('new-year-arrived');
      }
      if (countdownStripLabel) countdownStripLabel.textContent = 'Últimos segundos:';
      const bigDigits = `¡${ceilSec}!`;
      if (patioCountdownText) patioCountdownText.textContent = bigDigits;
      if (welcomeCountdown) welcomeCountdown.textContent = `Faltan ${ceilSec}s para 2027`;

      if (lastTickSecondPlayed !== ceilSec) {
        lastTickSecondPlayed = ceilSec;
        if (state.hasEnteredPatio) {
          sfx.playCountdownTick(ceilSec);
        }
      }
      return;
    }

    if (countdownStrip) {
      countdownStrip.classList.remove('final-ten', 'new-year-arrived');
    }
    if (countdownStripLabel) countdownStripLabel.textContent = '2027 en';

    const totalSec = Math.floor(diffMs / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const pad2 = (n) => String(n).padStart(2, '0');
    const formatted = `${pad2(days)}d ${pad2(hours)}h ${pad2(mins)}m ${pad2(secs)}s`;
    if (welcomeCountdown) welcomeCountdown.textContent = formatted;
    if (patioCountdownText) patioCountdownText.textContent = formatted;
  }

  updateNewYearCountdown();
  setInterval(updateNewYearCountdown, 200);

  async function refreshWelcomeRoomPreview() {
    if (!welcomeLiveCount || state.hasEnteredPatio) return;
    try {
      const qs = initialUrlRoom ? `?sala=${encodeURIComponent(initialUrlRoom)}` : '';
      const res = await fetch(`/api/rooms/preview${qs}`, { cache: 'no-store' });
      const data = await res.json();
      if (data && data.ok) {
        const c = Number(data.count) || 0;
        if (c === 0) {
          welcomeLiveCount.textContent = `Mesa ${data.roomId} lista (0/${data.maxPlayers}) · Estrená la sala`;
        } else if (c === 1) {
          welcomeLiveCount.textContent = `1 persona en ${data.roomId} (${c}/${data.maxPlayers})`;
        } else {
          welcomeLiveCount.textContent = `${c} personas en ${data.roomId} (${c}/${data.maxPlayers})`;
        }
      }
    } catch {
      welcomeLiveCount.textContent = 'Sala comunitaria lista (máx. 10 personas)';
    }
  }

  if (welcomeForm) {
    welcomeForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (welcomeScreen) welcomeScreen.classList.add('hidden');
    });
  }

  if (paymentReturnState === 'exito') {
    setSubtitle('Pago recibido. Verificando acreditación de tus tragos...');
  }

  function updateRoomMembersUI() {
    if (!roomMembersList) return;
    const peersArr = Array.from(state.peers.values());
    const myLabel = escapeHtml(state.myName || 'Tu vaso');
    const chips = [
      '<span class="room-members-label">En la mesa:</span>',
      `<span class="member-presence-chip is-me">${myLabel} (vos)</span>`
    ];
    peersArr.forEach((p) => {
      chips.push(`<span class="member-presence-chip">${escapeHtml(p.name || 'Invitado')}</span>`);
    });
    roomMembersList.innerHTML = chips.join('');

    if (btnSoloInvite) {
      btnSoloInvite.classList.toggle('hidden', peersArr.length > 0);
    }
  }

  function getSavedPinForRoom(roomId) {
    if (!roomId) return '';
    try {
      return sessionStorage.getItem(`brindis_room_pin_${roomId}`) || '';
    } catch {
      return '';
    }
  }

  function savePinForRoom(roomId, pin) {
    if (!roomId) return;
    try {
      if (pin) sessionStorage.setItem(`brindis_room_pin_${roomId}`, pin);
    } catch {
      // ignorar si el navegador restringe sessionStorage
    }
  }

  function syncBrowserRoomUrl() {
    const shouldHideInUrl = state.hideRoomName || state.isCommunity;
    const nextUrl = shouldHideInUrl
      ? window.location.pathname
      : `${window.location.pathname}?sala=${encodeURIComponent(state.roomId)}`;
    window.history.replaceState(null, '', nextUrl);
  }

  function syncHideRoomNameUI() {
    if (btnToggleHideRoom) {
      btnToggleHideRoom.classList.toggle('active', state.hideRoomName);
      btnToggleHideRoom.setAttribute('aria-pressed', String(state.hideRoomName));
      btnToggleHideRoom.innerHTML = state.hideRoomName ? UI_ICONS.eyeOff : UI_ICONS.eye;
    }
    if (chkHideRoomName) {
      chkHideRoomName.checked = state.hideRoomName;
    }
    if (inputCustomRoom) {
      inputCustomRoom.type = state.hideRoomName ? 'password' : 'text';
    }
    updateRoomBadgeUI();
    syncBrowserRoomUrl();
  }

  function setHideRoomName(enabled) {
    state.hideRoomName = Boolean(enabled);
    localStorage.setItem('brindis_hide_room', state.hideRoomName ? '1' : '0');
    syncHideRoomNameUI();
  }

  function getVisibleRoomDescription(roomId = state.roomId) {
    if (state.hideRoomName) {
      return state.isPrivateRoom ? 'tu sala privada' : 'tu sala';
    }
    return `la sala ${roomId || 'actual'}`;
  }

  function updateRoomBadgeUI() {
    const totalCount = 1 + state.peers.size;
    const compactRoom = window.innerWidth <= 680;
    const lockPrefix = state.isPrivateRoom ? 'Privada · ' : '';
    let label = '';
    if (state.hideRoomName) {
      const hiddenWord = state.isPrivateRoom ? 'Privada' : 'Oculta';
      label = `${hiddenWord} · ${totalCount}/${state.roomMax}`;
    } else if (compactRoom) {
      const shortRoom = (state.roomId || 'comunitaria').replace(/^comunitaria-/i, 'Mesa ');
      label = `${state.isPrivateRoom ? 'PIN·' : ''}${shortRoom}·${totalCount}/${state.roomMax}`;
    } else {
      label = `${lockPrefix}Sala ${state.roomId} · ${totalCount}/${state.roomMax}`;
    }
    if (roomPillText) {
      roomPillText.textContent = label;
    } else if (roomPill) {
      roomPill.textContent = label;
    }
    updateRoomMembersUI();
  }

  function applyServerRoom(roomSnap, initialPlacement = false) {
    state.roomId = roomSnap.id;
    state.isCommunity = Boolean(roomSnap.isCommunity);
    state.isPrivateRoom = Boolean(roomSnap.isPrivate);
    state.roomMax = roomSnap.maxPlayers || 10;

    const activeIds = new Set();
    (roomSnap.players || []).forEach((p) => {
      if (p.id === state.myId) {
        state.myName = p.name;
        updateNameChip();
        if (initialPlacement) {
          state.glass.x = p.nx * W;
          state.glass.y = p.ny * H;
        }
        return;
      }
      activeIds.add(p.id);
      const existing = state.peers.get(p.id);
      if (existing) {
        Object.assign(existing, p);
        existing.targetX = p.nx * W;
        existing.targetY = p.ny * H;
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

    if (roomSnap.jukebox) {
      syncJukeboxFromServer(roomSnap.jukebox, initialPlacement);
    }

    updateRoomBadgeUI();
  }

  function requestJoinRoom(opts = {}) {
    const savedName = (localStorage.getItem('fernet_glass_name') || '').trim();
    const desiredName =
      opts.playerName !== undefined
        ? opts.playerName
        : savedName || (state.user ? state.user.displayName : '');
    const candidatePin =
      opts.roomPin !== undefined
        ? String(opts.roomPin || '').trim()
        : getSavedPinForRoom(opts.roomId || '');

    socket.emit(
      'room:join',
      {
        autoCommunity: Boolean(opts.autoCommunity),
        roomId: opts.roomId || '',
        createNew: Boolean(opts.createNew),
        joinExistingOnly: Boolean(opts.joinExistingOnly),
        isPrivate: Boolean(opts.isPrivate),
        roomPin: candidatePin,
        playerName: desiredName,
        explicitName: Boolean(opts.explicitName)
      },
      (res) => {
        if (!res || !res.ok) {
          // Si entró por enlace a una sala privada con PIN por primera vez, abrimos una mesa comunitaria de fondo y pedimos el PIN
          if (!hasJoinedOnce && res && res.needsPin) {
            requestJoinRoom({ autoCommunity: true, silentFallbackForPin: res });
            return;
          }
          if (res && res.roomId && inputCustomRoom) {
            inputCustomRoom.value = res.roomId;
          }
          if (res && res.needsPin) {
            if (chkPrivateRoom) chkPrivateRoom.checked = true;
          }
          modalError.textContent = (res && res.error) || 'No se pudo ingresar a esa sala.';
          modalError.classList.remove('hidden');
          roomModal.classList.remove('hidden');
          if (res && res.needsPin && inputRoomPin) {
            inputRoomPin.focus();
            inputRoomPin.select();
          }
          return;
        }

        hasJoinedOnce = true;
        state.myId = res.meId;
        state.myName = res.myName;
        if (candidatePin && res.room && res.room.isPrivate) {
          savePinForRoom(res.room.id, candidatePin);
        }
        updateNameChip();
        if (Array.isArray(res.unlockedDrinks)) {
          state.unlockedDrinks = new Set(res.unlockedDrinks);
          state.isVip = Boolean(res.isVip);
          renderDrinkDropdownOptions();
          updateBacUI();
        }
        state.peers.clear();
        state.remoteBottles.clear();
        applyServerRoom(res.room, !opts.isReconnect);
        state.syncDirty = true;

        if (wasDisconnectedFromRoom) {
          wasDisconnectedFromRoom = false;
          showConnectionBanner(
            `Conexión recuperada · Volviste a ${getVisibleRoomDescription(res.room.id)}`,
            true
          );
        }

        if (opts.silentFallbackForPin) {
          const pinPrompt = opts.silentFallbackForPin;
          if (inputCustomRoom && pinPrompt.roomId) inputCustomRoom.value = pinPrompt.roomId;
          if (chkPrivateRoom) chkPrivateRoom.checked = true;
          modalError.textContent = pinPrompt.error || '🔒 Esta sala es privada. Ingresá el PIN para entrar.';
          modalError.classList.remove('hidden');
          roomModal.classList.remove('hidden');
          if (inputRoomPin) inputRoomPin.focus();
          return;
        }

        modalError.classList.add('hidden');
        roomModal.classList.add('hidden');
        if (inputRoomPin) inputRoomPin.value = '';

        if (res.nameFiltered) {
          localStorage.removeItem('fernet_glass_name');
          setSubtitle('⚠️ Se asignó un nombre neutro a tu vaso (filtro activo en salas comunitarias).');
        } else if (res.overflowedCommunity) {
          setSubtitle(
            state.hideRoomName
              ? '🍻 La sala comunitaria anterior se llenó (10/10) — pasaste a una mesa nueva.'
              : `🍻 La sala comunitaria anterior se llenó (10/10) — pasaste a ${res.room.id}.`
          );
        } else if (opts.createNew && res.room.isPrivate) {
          setSubtitle('🔒 Sala privada con PIN activa. Podés ocultar su nombre con el ojo arriba si estás en stream.');
        }

        syncBrowserRoomUrl();
      }
    );
  }

  socket.on('disconnect', () => {
    sfx.setPouring(null);
    if (intentionalAuthReconnect) {
      intentionalAuthReconnect = false;
      return;
    }
    if (state.hasEnteredPatio || hasJoinedOnce) {
      wasDisconnectedFromRoom = true;
      showConnectionBanner(
        `Se cayó la conexión · Reconectando a ${getVisibleRoomDescription()}...`,
        false
      );
    }
  });

  socket.on('connect_error', () => {
    if (state.hasEnteredPatio || hasJoinedOnce) {
      wasDisconnectedFromRoom = true;
      showConnectionBanner(
        `Sin conexión con el servidor · Reintentando entrar a ${getVisibleRoomDescription()}...`,
        false
      );
    }
  });

  socket.on('connect', () => {
    if (!hasJoinedOnce) {
      if (initialUrlRoom) {
        requestJoinRoom({
          autoCommunity: false,
          roomId: initialUrlRoom,
          roomPin: getSavedPinForRoom(initialUrlRoom)
        });
      } else {
        requestJoinRoom({ autoCommunity: true });
      }
    } else {
      // Reconectar siempre a la MISMA sala exacta (incluyendo su PIN guardado en sesión si es privada)
      requestJoinRoom({
        autoCommunity: false,
        roomId: state.roomId,
        roomPin: getSavedPinForRoom(state.roomId),
        isReconnect: true
      });
    }
  });

  socket.on('auth:vipUnlocked', ({ user, latestDonationReceipt }) => {
    if (user) {
      applyAuthUserToState(user, null, null, {
        pendingDonationReport: null,
        latestDonationReceipt: latestDonationReceipt || state.latestDonationReceipt
      });
      sfx.playToastCheer();
      setSubtitle('❤️ ¡Donación acreditada! Ya tenés tu recibo digital firmado, Gin Tonic, Campari y resets ilimitados.');
    }
  });

  socket.on('donation:statusChanged', ({ user, pendingDonationReport, latestDonationReceipt }) => {
    if (user) {
      applyAuthUserToState(user, null, null, {
        pendingDonationReport,
        latestDonationReceipt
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

  socket.on('glass:toasted', (data) => {
    if (!data || data.actorId === state.myId) return;
    showSocialToastBanner(`¡${data.actorName || 'Alguien'} brindó con vos!`);
  });

  // Choque sonoro recibido de otro integrante de la sala para que ambos escuchen el brindis según los vasos
  socket.on('glass:bumped', (data) => {
    if (!data || data.aId === state.myId) return;
    sfx.playVesselClink(
      data.aType || 'fernet',
      data.bType || 'fernet',
      Number(data.intensity) || 0.7,
      data.aVessel || 'glass',
      data.bVessel || 'glass'
    );

    if (data.bId === state.myId) {
      state.hasToastedCurrentFill = true;
      showSocialToastBanner(`¡${data.aName || 'Alguien'} brindó con vos!`);
      syncSmartPrimaryButton();
    }

    const getPos = (id) => {
      if (id === state.myId) {
        return { x: state.glass.x, y: state.glass.y, drinkType: state.drinkType, scale: 1 };
      }
      const pr = state.peers.get(id);
      return pr ? { x: pr.x, y: pr.y, drinkType: pr.drinkType || 'fernet', scale: 0.86 } : null;
    };

    const va = getPos(data.aId);
    const vb = getPos(data.bId);
    if (va && vb) {
      const ba = getVesselBounds(va.x, va.y, va.drinkType, va.scale);
      const bb = getVesselBounds(vb.x, vb.y, vb.drinkType, vb.scale);
      const cx = (ba.cx + bb.cx) * 0.5;
      const cy = Math.max(ba.top, bb.top) + 14;
      for (let s = 0; s < 7; s++) {
        state.sparkles.push({
          x: cx + (Math.random() - 0.5) * 18,
          y: cy + (Math.random() - 0.5) * 12,
          vx: (Math.random() - 0.5) * 3,
          vy: -1.5 - Math.random() * 2.4,
          life: 1,
          color: '#ffd27d'
        });
      }
    }
  });

  socket.on('glass:updated', (p) => {
    if (p.id === state.myId) return;
    const peer = state.peers.get(p.id);
    if (peer) {
      const wasToasting = Date.now() < (peer.toastingUntil || 0);
      const tx = peer.targetX;
      const ty = peer.targetY;
      const cx = peer.x;
      const cy = peer.y;
      Object.assign(peer, p);
      peer.x = cx;
      peer.y = cy;
      peer.targetX = tx;
      peer.targetY = ty;
      if (!wasToasting && Date.now() < (p.toastingUntil || 0)) {
        sfx.playToastCheer();
      }
    }
  });

  socket.on('bar:bottleMoved', (data) => {
    if (!data || data.actorId === state.myId) return;
    const home = TOOL_HOMES[data.tool];
    if (!home) return;

    const key = `${data.actorId}:${data.tool}`;
    const existing = state.remoteBottles.get(key);
    if (existing) {
      existing.actorName = data.actorName;
      existing.targetX = data.nx * W;
      existing.targetY = data.ny * H;
      existing.targetAngle = data.angle;
      existing.pouring = Boolean(data.pouring);
      existing.returning = false;
      existing.updatedAt = performance.now();
    } else {
      state.remoteBottles.set(key, {
        actorId: data.actorId,
        actorName: data.actorName,
        tool: data.tool,
        x: home.x,
        y: home.y,
        homeX: home.x,
        homeY: home.y,
        targetX: data.nx * W,
        targetY: data.ny * H,
        angle: 0,
        targetAngle: data.angle,
        pouring: Boolean(data.pouring),
        returning: false,
        updatedAt: performance.now()
      });
    }
  });

  socket.on('bar:bottleReleased', ({ actorId, tool }) => {
    for (const rb of state.remoteBottles.values()) {
      if (rb.actorId === actorId && (!tool || rb.tool === tool)) {
        rb.returning = true;
        rb.pouring = false;
        rb.targetX = rb.homeX;
        rb.targetY = rb.homeY;
        rb.targetAngle = 0;
        rb.updatedAt = performance.now();
      }
    }
  });

  socket.on('bar:bottleGone', ({ actorId }) => {
    for (const rb of state.remoteBottles.values()) {
      if (rb.actorId === actorId) {
        rb.returning = true;
        rb.pouring = false;
        rb.targetX = rb.homeX;
        rb.targetY = rb.homeY;
        rb.targetAngle = 0;
      }
    }
  });

  refreshAuthStatus();

  syncHideRoomNameUI();

  if (btnToggleHideRoom) {
    btnToggleHideRoom.addEventListener('click', () => {
      setHideRoomName(!state.hideRoomName);
    });
  }
  if (chkHideRoomName) {
    chkHideRoomName.addEventListener('change', () => {
      setHideRoomName(chkHideRoomName.checked);
    });
  }
  if (chkPrivateRoom && inputRoomPin) {
    chkPrivateRoom.addEventListener('change', () => {
      if (chkPrivateRoom.checked) {
        inputRoomPin.focus();
      } else {
        inputRoomPin.value = '';
      }
    });
  }
  if (btnTogglePinMask && inputRoomPin) {
    btnTogglePinMask.addEventListener('click', () => {
      const isMasked = inputRoomPin.type === 'password';
      inputRoomPin.type = isMasked ? 'text' : 'password';
      btnTogglePinMask.textContent = isMasked ? 'Ocultar' : 'Ver';
    });
  }

  // Aísla el iframe de YouTube detrás de cualquier modal abierto sin cortar la música
  function syncOpenModalBodyClass() {
    const anyOpen = [roomModal, authModal, donateModal, welcomeScreen].some(
      (el) => el && !el.classList.contains('hidden')
    );
    document.body.classList.toggle('has-open-modal', anyOpen);
  }
  const modalClassObserver = new MutationObserver(syncOpenModalBodyClass);
  [roomModal, authModal, donateModal, welcomeScreen].forEach((el) => {
    if (el) modalClassObserver.observe(el, { attributes: true, attributeFilter: ['class'] });
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (roomModal && !roomModal.classList.contains('hidden')) roomModal.classList.add('hidden');
      if (authModal && !authModal.classList.contains('hidden')) {
        state.pendingOpenDonateAfterLogin = false;
        authModal.classList.add('hidden');
      }
      if (donateModal && !donateModal.classList.contains('hidden')) donateModal.classList.add('hidden');
      syncOpenModalBodyClass();
    }
  });

  // Modal de Nombre / Salas (también accesible tocando la píldora de sala)
  function openRoomSwitcherModal() {
    const saved = localStorage.getItem('fernet_glass_name') || '';
    inputGlassName.value = saved || (!/^Vaso \d+$/i.test(state.myName) ? state.myName : '');
    inputCustomRoom.type = state.hideRoomName ? 'password' : 'text';
    inputCustomRoom.value = state.isCommunity ? '' : state.roomId;
    if (chkHideRoomName) chkHideRoomName.checked = state.hideRoomName;
    if (chkPrivateRoom) chkPrivateRoom.checked = Boolean(state.isPrivateRoom);
    if (inputRoomPin) {
      inputRoomPin.type = 'password';
      inputRoomPin.value = '';
    }
    if (btnTogglePinMask) btnTogglePinMask.textContent = 'Ver';
    modalError.classList.add('hidden');
    roomModal.classList.remove('hidden');
    inputCustomRoom.focus();
  }

  btnOpenRoomModal.addEventListener('click', () => {
    closeMobileTopMenu();
    openRoomSwitcherModal();
  });
  roomPill.style.cursor = 'pointer';
  roomPill.addEventListener('click', openRoomSwitcherModal);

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
      updateNameChip();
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
    const typedPin = inputRoomPin ? inputRoomPin.value.trim() : '';
    requestJoinRoom({
      autoCommunity: false,
      roomId: slug,
      joinExistingOnly: true,
      roomPin: typedPin || getSavedPinForRoom(slug),
      playerName: inputGlassName.value.trim(),
      explicitName: Boolean(inputGlassName.value.trim())
    });
  });

  btnCreateNewRoom.addEventListener('click', () => {
    const slug = inputCustomRoom.value.trim();
    const typedPin = inputRoomPin ? inputRoomPin.value.trim() : '';
    const wantPrivate = Boolean((chkPrivateRoom && chkPrivateRoom.checked) || typedPin.length > 0);
    if (wantPrivate && typedPin.length < 3) {
      modalError.textContent = 'Escribí un PIN de al menos 3 caracteres para tu sala privada.';
      modalError.classList.remove('hidden');
      if (inputRoomPin) inputRoomPin.focus();
      return;
    }
    requestJoinRoom({
      autoCommunity: false,
      roomId: slug,
      createNew: true,
      isPrivate: wantPrivate,
      roomPin: wantPrivate ? typedPin : '',
      playerName: inputGlassName.value.trim(),
      explicitName: Boolean(inputGlassName.value.trim())
    });
  });

  if (inputRoomPin) {
    inputRoomPin.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        btnJoinKnownRoom.click();
      }
    });
  }

  btnGoCommunity.addEventListener('click', () => {
    requestJoinRoom({
      autoCommunity: true,
      playerName: inputGlassName.value.trim(),
      explicitName: Boolean(inputGlassName.value.trim())
    });
  });

  async function shareOrCopyRoomLink(triggerBtn = btnCopyRoom) {
    closeMobileTopMenu();
    const shareUrl = `${window.location.origin}/?sala=${encodeURIComponent(state.roomId)}`;
    const shareTitle = 'Brindis · Esperando las 12';
    const shareText = state.hideRoomName
      ? '¡Sumate a mi mesa en Brindis para preparar un trago, poner música y brindar!'
      : `¡Sumate a mi mesa (${state.roomId}) en Brindis para preparar un trago, poner música y brindar!`;

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: shareUrl
        });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        // Si falla el menú nativo en escritorio, cae a copiar el link al portapapeles
      }
    }

    const defaultText = triggerBtn === btnSoloInvite ? 'Estás solo · Invitar amigos' : 'Invitar';
    const copiedLabel = state.isPrivateRoom ? 'Link copiado (pasá el PIN)' : 'Link copiado';
    try {
      await navigator.clipboard.writeText(shareUrl);
      setBtnSvgLabel(triggerBtn, 'check', copiedLabel);
      setTimeout(() => {
        setBtnSvgLabel(triggerBtn, 'share', defaultText);
      }, 2200);
    } catch {
      window.prompt('Compartí este enlace para invitar a tu sala:', shareUrl);
    }
  }

  btnCopyRoom.addEventListener('click', () => shareOrCopyRoomLink(btnCopyRoom));
  if (btnSoloInvite) {
    btnSoloInvite.addEventListener('click', () => shareOrCopyRoomLink(btnSoloInvite));
  }

  // ---------- Utilidades Geométricas ----------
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
    const localNozzleY = -b.h * 0.52;
    const cos = Math.cos(b.angle);
    const sin = Math.sin(b.angle);
    return {
      x: pivotX - localNozzleY * sin,
      y: pivotY + localNozzleY * cos
    };
  }

  function getDrinkFillParts(obj = state.glass, drinkType = state.drinkType) {
    if (drinkType === 'tequila') return { primary: obj.tequila || 0, mixer: 0 };
    if (drinkType === 'fernet') return { primary: obj.fernet || 0, mixer: obj.coca || 0 };
    if (drinkType === 'gintonic') return { primary: obj.gin || 0, mixer: obj.tonic || 0 };
    if (drinkType === 'campari') return { primary: obj.campari || 0, mixer: obj.orange || 0 };
    return { primary: obj.primaryFill || 0, mixer: obj.mixerFill || 0 };
  }

  function getCurrentDrinkLiquidTotal(g = state.glass, drinkType = state.drinkType) {
    const parts = getDrinkFillParts(g, drinkType);
    return parts.primary + parts.mixer;
  }

  // Caja 2D real de cualquier vaso, shot o copa para detectar choques en toda su altura y ancho
  function getVesselBounds(x, y, drinkType, scale = 1) {
    const m = getActiveVesselMetrics(drinkType || 'fernet');
    const halfW = Math.max(m.topW, m.bottomW) * 0.5 * scale;
    const h = m.height * scale;
    return {
      left: x - halfW,
      right: x + halfW,
      top: y - h,
      bottom: y,
      cx: x,
      cy: y - h * 0.5
    };
  }

  function setSubtitle(msg) {
    guideOverrideUntilMs = performance.now() + 5200;
    syncAllJokeDisplays(msg);
  }

  function getMyIceCount() {
    return state.iceCubes.filter((c) => c.inGlass).length;
  }

  function updateHUD() {
    updateHUDCore();
    if (performance.now() >= guideOverrideUntilMs) {
      syncAllJokeDisplays();
    }
  }

  function updateHUDCore() {
    const g = state.glass;
    syncContextualDockButtons();
    syncSmartPrimaryButton();
    const compactRatio = window.innerWidth <= 680;
    const fruitMeta = getDrinkFruitMeta(state.drinkType);
    const fruitTag = fruitMeta
      ? g.hasGarnish || (state.drinkType === 'tequila' && g.hasLime)
        ? compactRatio
          ? ''
          : ` · ${fruitMeta.addedText}`
        : ''
      : '';

    if (state.drinkType === 'tequila') {
      setBtnSvgLabel(btnDrink, 'sip', 'Tomar');
      btnDrink.disabled = g.tequila < 0.1;
      btnQuickSalt.classList.toggle('active', g.hasSalt);
      btnQuickLime.classList.toggle('active', g.hasLime);

      const saltTxt = g.hasSalt ? '🧂 Sal' : 'Sin sal';
      const pct = Math.round(g.tequila * 100);
      ratioNumbers.textContent = compactRatio ? `${saltTxt} · ${pct}%` : `${saltTxt} · 🥃 ${pct}% Tequila`;

      if (g.tequila < 0.08) {
        verdictText.textContent = !g.hasSalt
          ? BAR_JOKES_POOL[currentJokeIdx]
          : '🧂 Borde con sal criminal... ese caballito ya pide tequila';
      } else if (g.hasSalt && (g.hasLime || g.hasGarnish) && g.tequila >= 0.65) {
        verdictText.textContent = '🇲🇽🔥 ¡Shot completo con sal y lima! Listo para fondo blanco';
      } else if (!g.hasSalt || !(g.hasLime || g.hasGarnish)) {
        verdictText.textContent = '🥃 Tequila servido a lo guapo — sin miedo al éxito';
      } else {
        verdictText.textContent = '🥃 Un chorrito más y sale ese shot';
      }
      return;
    }

    // Bebidas con hielo (Agua, Fernet, Gancia, Gin Tonic, Campari, Mojito, Aperol, Destornillador)
    const iceCount = getMyIceCount();
    const liquid = getCurrentDrinkLiquidTotal(g, state.drinkType);

    if (state.needsMoreIce) {
      btnDrink.disabled = true;
      setBtnSvgLabel(btnDrink, 'ice', 'Falta hielo');
      ratioNumbers.textContent = '🧊 0 rolitos';
      verdictText.textContent =
        '🧊 Se derritió hasta el último rolito... ¡ese vaso está más tibio que abrazo de suegra!';
      return;
    }

    if (state.drinkType === 'agua') {
      setBtnSvgLabel(btnDrink, 'sip', 'Tomar agua');
      btnDrink.disabled = liquid < 0.08;
      if (liquid < 0.02) {
        ratioNumbers.textContent = `🧊 ${iceCount}`;
        verdictText.textContent =
          iceCount === 0
            ? '💧 Estrategia de campeón: intercalar agua para llegar vivo a las 12'
            : '🧊 Vaso helado listo para rescatar ese hígado';
        return;
      }
      const pct = Math.min(100, Math.round(liquid * 100));
      ratioNumbers.textContent = compactRatio ? `🧊 ${iceCount} · ${pct}%` : `🧊 ${iceCount} · 💧 ${pct}% Agua${fruitTag}`;
      verdictText.textContent = g.hasGarnish
        ? '💧🍋 ¡Agua helada con limón! Mañana te levantás sin resaca'
        : '💧 Agua fresca 0% alcohol — jugada maestra entre trago y trago';
      return;
    }

    if (state.drinkType === 'gintonic') {
      setBtnSvgLabel(btnDrink, 'sip', 'Tomar');
      btnDrink.disabled = liquid < 0.08;
      if (liquid < 0.02) {
        ratioNumbers.textContent = `🧊 ${iceCount}`;
        verdictText.textContent =
          iceCount === 0
            ? BAR_JOKES_POOL[currentJokeIdx]
            : '🍸 Copa balón bien helada: nivel bartender de Palermo';
        return;
      }
      const gPct = Math.round((g.gin / liquid) * 100);
      const tPct = 100 - gPct;
      ratioNumbers.textContent = compactRatio
        ? `🧊 ${iceCount} · ${gPct}/${tPct}`
        : `🧊 ${iceCount} · ${gPct}% Gin / ${tPct}% Tónica`;
      if (gPct === 0) {
        verdictText.textContent = '🫧 Pura Agua Tónica sin alcohol (disimulando como un duque)';
      } else if (iceCount === 0) {
        verdictText.textContent = '⚠️ Gin Tonic tibio es pecado capital...';
      } else if (g.tonic < 0.03) {
        verdictText.textContent = '✨ Gin puro en copa... tranquilo, Peaky Blinder';
      } else if (gPct >= 22 && gPct <= 36) {
        verdictText.textContent = g.hasGarnish
          ? '🍸🥒 ¡Gin Tonic botánico de autor! Qué elegancia la de Francia'
          : '🍸✨ ¡Gin Tonic 70/30 impecable!';
      } else if (gPct > 36) {
        verdictText.textContent = '🔥 Gin Tonic cabezón... ojo con el alcoholímetro';
      } else {
        verdictText.textContent = '🫧 Suavecito y refrescante para seguir bailando';
      }
      return;
    }

    if (state.drinkType === 'campari') {
      setBtnSvgLabel(btnDrink, 'sip', 'Tomar');
      btnDrink.disabled = liquid < 0.08;
      if (liquid < 0.02) {
        ratioNumbers.textContent = `🧊 ${iceCount}`;
        verdictText.textContent =
          iceCount === 0
            ? BAR_JOKES_POOL[currentJokeIdx]
            : '🍹 Hielo crujiente en el vaso, se viene un Garibaldi furioso';
        return;
      }
      const camPct = Math.round((g.campari / liquid) * 100);
      const oraPct = 100 - camPct;
      ratioNumbers.textContent = compactRatio
        ? `🧊 ${iceCount} · ${camPct}/${oraPct}`
        : `🧊 ${iceCount} · ${camPct}% Campari / ${oraPct}% Naranja`;
      if (camPct === 0) {
        verdictText.textContent = '🍊 Puro exprimido de desayuno de hotel (0% alcohol)';
      } else if (iceCount === 0) {
        verdictText.textContent = '⚠️ Campari tibio no se le desea ni al peor enemigo';
      } else if (g.orange < 0.03) {
        verdictText.textContent = '❤️ Rojo pasión en el vaso... falta el jugo que lo doma';
      } else if (camPct >= 24 && camPct <= 36) {
        verdictText.textContent = g.hasGarnish
          ? '🍹🍊 ¡Garibaldi perfecto (30/70) con su rodaja de naranja!'
          : '🍹 ¡Garibaldi 30/70 de manual! Un elissir';
      } else if (camPct > 36) {
        verdictText.textContent = '😮‍💨 Bien amargo y potente como aperitivo de medianoche';
      } else {
        verdictText.textContent = '🍊 Juguito engañador: entra dulce y después te pasa factura';
      }
      return;
    }

    // Gancia con Sprite, Mojito Cubano, Aperol Spritz y Vodka con Naranja
    const GENERIC_COCKTAIL_LABELS = {
      gancia: {
        btn: '🍋 Tomar trago',
        pIcon: '🌿',
        pName: 'Gancia',
        mIcon: '🫧',
        mName: 'Sprite',
        idealMin: 26,
        idealMax: 44,
        emptyMsg: '🍋 Hielos en posición para un Gancia de sobremesa dominguera',
        mixerOnlyMsg: '🫧 Pura Sprite helada sin alcohol (cero culpa)',
        perfectMsg: '🍋✨ ¡Gancia con Sprite y limón bien argentino!'
      },
      mojito: {
        btn: '🌿 Tomar trago',
        pIcon: '🥃',
        pName: 'Ron',
        mIcon: '🫧',
        mName: 'Soda',
        idealMin: 22,
        idealMax: 38,
        emptyMsg: '🌿 Hielo listo: hoy se baila como en La Habana',
        mixerOnlyMsg: '🫧 Pura Soda de sifón de barrio (0% alcohol)',
        perfectMsg: '🌿🍋‍🟩 ¡Mojito cubano fresco con lima y menta!'
      },
      aperol: {
        btn: '🍊 Tomar trago',
        pIcon: '🍊',
        pName: 'Aperol',
        mIcon: '🥂',
        mName: 'Prosecco',
        idealMin: 32,
        idealMax: 48,
        emptyMsg: '🍊 Copa helada pidiendo terraza y atardecer',
        mixerOnlyMsg: '🥂 Prosecco espumante solo... ya estamos brindando',
        perfectMsg: '🍊🥂 ¡Aperol Spritz de terraza perfecto!'
      },
      destornillador: {
        btn: '🍊 Tomar trago',
        pIcon: '❄️',
        pName: 'Vodka',
        mIcon: '🍊',
        mName: 'Naranja',
        idealMin: 22,
        idealMax: 36,
        emptyMsg: '❄️ Hielo listo: se viene un clásico de boliche',
        mixerOnlyMsg: '🍊 Puro Jugo de Naranja exprimido (0% alcohol)',
        perfectMsg: '🍊❄️ ¡Destornillador bien frío y traicionero!'
      }
    };

    if (GENERIC_COCKTAIL_LABELS[state.drinkType]) {
      const cfg = GENERIC_COCKTAIL_LABELS[state.drinkType];
      setBtnSvgLabel(btnDrink, 'sip', 'Tomar');
      btnDrink.disabled = liquid < 0.08;
      if (liquid < 0.02) {
        ratioNumbers.textContent = `🧊 ${iceCount}`;
        verdictText.textContent = iceCount === 0 ? BAR_JOKES_POOL[currentJokeIdx] : cfg.emptyMsg;
        return;
      }
      const pPct = Math.round((g.primaryFill / liquid) * 100);
      const mPct = 100 - pPct;
      ratioNumbers.textContent = compactRatio
        ? `🧊 ${iceCount} · ${pPct}/${mPct}`
        : `🧊 ${iceCount} · ${pPct}% ${cfg.pName} / ${mPct}% ${cfg.mName}`;
      if (pPct === 0) {
        verdictText.textContent = cfg.mixerOnlyMsg;
      } else if (iceCount === 0) {
        verdictText.textContent = '⚠️ Tibio no va ni en broma...';
      } else if (g.mixerFill < 0.03) {
        verdictText.textContent = `😮‍💨 ${cfg.pName} puro en el vaso... coraje no te falta`;
      } else if (pPct >= cfg.idealMin && pPct <= cfg.idealMax) {
        verdictText.textContent = cfg.perfectMsg;
      } else if (pPct > cfg.idealMax) {
        verdictText.textContent = `🔥 Cargadito de ${cfg.pName}... va a subir rápido el alcoholímetro`;
      } else {
        verdictText.textContent = `🫧 Suavecito para aguantar toda la noche`;
      }
      return;
    }

    // Modo Fernet
    setBtnSvgLabel(btnDrink, 'sip', 'Tomar');
    btnDrink.disabled = liquid < 0.08;

    if (liquid < 0.02) {
      ratioNumbers.textContent = compactRatio
        ? `🧊 ${iceCount}`
        : `🧊 ${iceCount} ${iceCount === 1 ? 'rolito' : 'rolitos'}`;
      if (state.vesselMode === 'viajero' && !state.rimBurned) {
        verdictText.textContent = '🧴 Viajero cortado a cuchillo: si no le quemás el borde te tatuás el labio 🔥';
      } else if (iceCount === 0) {
        verdictText.textContent = BAR_JOKES_POOL[currentJokeIdx];
      } else if (iceCount === 1) {
        verdictText.textContent = '🧊 Un solo rolito es de tacaño... ¡hace calor en el patio!';
      } else {
        verdictText.textContent = `🧊 ${iceCount} rolitos crujiendo en el vaso — música para los oídos`;
      }
      return;
    }

    const fPct = Math.round((g.fernet / liquid) * 100);
    const cPct = 100 - fPct;
    ratioNumbers.textContent = compactRatio
      ? `🧊 ${iceCount} · ${fPct}/${cPct}`
      : `🧊 ${iceCount} · ${fPct}% Fernet / ${cPct}% Coca`;

    let verdict = '';
    if (iceCount === 0) {
      verdict = '⚠️ ¡Sin hielo no, criminal! Todavía estás a tiempo';
    } else if (g.coca < 0.03) {
      if (g.fernet < 0.23) {
        verdict = '🌿 Ahí va asomando el jarabe cordobés...';
      } else if (g.fernet <= 0.36) {
        verdict = '👌 30% clavado a ojo de buen cubero. ¡Un cirujano!';
      } else {
        verdict = '😮‍💨 Cargadito de Fernet... ese va a pegar como padrastro';
      }
    } else if (fPct >= 25 && fPct <= 35) {
      if (g.foam >= 0.05 && g.foam <= 0.2) {
        verdict = '🦁 ¡70/30 LEGENDARIO! Dos dedos de espuma, un elissir';
      } else if (g.foam > 0.2) {
        verdict = '🍺 Buen 70/30 pero con más espuma que capuchino';
      } else {
        verdict = '✨ 70/30 Clásico Cordobés — Leo estaría orgulloso';
      }
    } else if (fPct > 35 && fPct <= 52) {
      verdict = '🔥 50/50 Viajero Picante — Para olvidar a la tramposa';
    } else if (fPct > 52) {
      verdict = '💀 Puro veneno — Poné "Llorarás más de diez veces" urgente';
    } else if (fPct >= 14) {
      verdict = '🥤 Suavecito (80/20) — Fernet de domingo al mediodía';
    } else if (fPct === 0) {
      verdict = '🥤 Pura Coca-Cola sin alcohol (no sube el alcoholímetro)';
    } else {
      verdict = '👀 Che, eso es una Coca asustada... tirale más Branca';
    }

    verdictText.textContent = verdict;
  }

  // ---------- Eventos Mouse / Touch ----------
  function getCanvasPos(evt) {
    const rect = canvas.getBoundingClientRect();
    const touch = (evt.touches && evt.touches[0]) || (evt.changedTouches && evt.changedTouches[0]);
    const clientX = touch ? touch.clientX : evt.clientX;
    const clientY = touch ? touch.clientY : evt.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * W,
      y: ((clientY - rect.top) / rect.height) * H,
      isTouch: Boolean(touch)
    };
  }

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function checkCursorStirState(pos) {
    if (state.pointer.dragging || state.drinkType !== 'fernet') {
      state.pointer.inStirPosition = false;
      canvas.classList.remove('stir-finger-cursor');
      return false;
    }
    const g = state.glass;
    if (g.fernet + g.coca <= 0.1) {
      state.pointer.inStirPosition = false;
      canvas.classList.remove('stir-finger-cursor');
      return false;
    }
    const local = worldToGlassLocal(pos.x, pos.y);
    const inside =
      Math.abs(local.lx) < g.topW * 0.44 &&
      local.ly > -g.height * 0.48 &&
      local.ly < g.height * 0.44;

    state.pointer.inStirPosition = inside;
    canvas.classList.toggle('stir-finger-cursor', inside);
    return inside;
  }

  function onPointerDown(evt) {
    unlockRoomAudioOnGesture();

    if (evt.button === 2) {
      state.pointer.rightDown = true;
      updateTiltButtonUI();
      state.syncDirty = true;
      return;
    }

    sfx.ensure();
    const pos = getCanvasPos(evt);
    const pad = pos.isTouch ? 26 : 0;

    state.pointer.down = true;
    state.pointer.isTouch = Boolean(pos.isTouch);
    state.pointer.x = pos.x;
    state.pointer.y = pos.y;
    state.pointer.lagX = pos.x;
    state.pointer.lagY = pos.y;
    state.pointer.prevX = pos.x;
    state.pointer.prevY = pos.y;
    canvas.classList.remove('stir-finger-cursor');

    // En pantalla táctil elevamos el punto de agarre arriba del dedo para que tu dedo NUNCA tape el objeto
    const finishTouchPickup = () => {
      if (pos.isTouch) {
        applyDraggedObjectPosition(performance.now());
      }
    };

    const activeBottles = getActiveBottleKeysForDrink(state.drinkType);
    // Recorremos en orden inverso para agarrar primero la botella de más a la derecha si se solapan
    for (let bi = activeBottles.length - 1; bi >= 0; bi--) {
      const key = activeBottles[bi];
      const b = state.bottles[key];
      if (
        pos.x >= b.x - b.w * 0.68 - pad &&
        pos.x <= b.x + b.w * 0.68 + pad &&
        pos.y >= b.y - b.h - 14 - pad &&
        pos.y <= b.y + 12 + pad
      ) {
        const rawBottleOffsetY = pos.y - (b.y - b.h * 0.55);
        state.pointer.dragging = {
          kind: 'bottle',
          ref: b,
          // En táctil se agarra desde su DERECHA (o izquierda si el vaso está pegado al borde izquierdo) para nunca tapar la botella
          touchSide: b.x < 92 ? 'left' : 'right',
          offsetX: pos.x - b.x,
          offsetY: rawBottleOffsetY
        };
        finishTouchPickup();
        sfx.playPop();
        const tips = {
          fernet: '🌿 Se descorchó el Branca... silencio en la sala que trabaja un artista.',
          coca: '🥤 Momento de máxima tensión: colala suavecito que no haga un capuchino...',
          water: '💧 Hidratación táctica para aguantar hasta que salga el sol.',
          tequila: '🇲🇽 Cuando se levanta esa botella ya nadie responde por sus mensajes...',
          gancia: '🍋 Sale un Gancia con espíritu de domingo al mediodía.',
          sprite: '🫧 Burbujas heladas entrando a la cancha...',
          gin: '🍸 Destilado botánico en mano: elegancia pura en la terraza.',
          tonic: '🫧 Agua Tónica helada para coronar la copa...',
          campari: '❤️ Rojo intenso en el aire... aperitivo de los que saben.',
          orange: '🍊 Exprimido fresco directo al vaso...',
          rum: '🥃 Ron cubano entrando en calor...',
          soda: '🫧 Golpe de sifón bien argento...',
          aperol: '🍊 Color atardecer en la copa...',
          prosecco: '🥂 Burbujas italianas para brindar fuerte...',
          vodka: '❄️ Frío ruso entrando al vaso...'
        };
        setSubtitle(tips[key] || '🍾 Botella en el aire... ¡que no tiemble ese pulso!');
        return;
      }
    }

    const currentMeta = getDrinkMeta(state.drinkType);
    const currentFruit = getDrinkFruitMeta(state.drinkType);

    // Plato de fruta / guarnición interactivo en la barra (Lima, Limón, Naranja, Menta o Pepino)
    if (currentFruit) {
      const lp = state.limePlate;
      if (
        pos.x >= lp.x - 50 - pad &&
        pos.x <= lp.x + 50 + pad &&
        pos.y >= lp.y - 48 - pad &&
        pos.y <= lp.y + 12 + pad
      ) {
        const wedge = {
          x: pos.x,
          y: pos.y,
          vx: 0,
          vy: 0,
          rot: -0.2,
          fruitKey: currentFruit.key
        };
        state.looseLimes.push(wedge);
        state.pointer.dragging = {
          kind: 'lime',
          ref: wedge,
          touchSide: state.glass.x < lp.x - 36 ? 'right' : 'left',
          offsetX: 0,
          offsetY: 0
        };
        finishTouchPickup();
        sfx.playPop();
        setSubtitle(`${currentFruit.addedText}: soltala sobre tu vaso para decorar el trago.`);
        return;
      }
    }

    if (state.drinkType === 'tequila') {
      const ss = state.saltShaker;
      if (
        pos.x >= ss.x - 28 - pad &&
        pos.x <= ss.x + 28 + pad &&
        pos.y >= ss.y - ss.h - 10 - pad &&
        pos.y <= ss.y + 10 + pad
      ) {
        state.pointer.dragging = {
          kind: 'salt',
          ref: ss,
          touchSide: state.glass.x < 96 ? 'right' : 'left',
          offsetX: pos.x - ss.x,
          offsetY: pos.y - (ss.y - 30)
        };
        finishTouchPickup();
        sfx.playSaltShake();
        setSubtitle('🧂 Sacudí el salero arriba del borde de tu vasito...');
        return;
      }
    }

    if (currentMeta.usesIce) {
      // Encendedor en la punta izquierda de la mesa (Fernet Modo Viajero)
      if (state.drinkType === 'fernet' && state.vesselMode === 'viajero') {
        const l = state.lighter;
        if (
          pos.x >= l.x - 24 - pad &&
          pos.x <= l.x + 24 + pad &&
          pos.y >= l.y - 68 - pad &&
          pos.y <= l.y + 8 + pad
        ) {
          l.lit = true;
          sfx.playLighter();
          state.pointer.dragging = {
            kind: 'lighter',
            ref: l,
            touchSide: state.glass.x < 96 ? 'right' : 'left',
            offsetX: pos.x - l.x,
            offsetY: pos.y - (l.y - 28)
          };
          finishTouchPickup();
          setSubtitle('🔥 Pasá la llamita por el borde cortado de tu botella...');
          return;
        }
      }

      for (let i = state.iceCubes.length - 1; i >= 0; i--) {
        const c = state.iceCubes[i];
        if (!c.inGlass && Math.hypot(pos.x - c.x, pos.y - c.y) < c.size * 0.9 + pad) {
          state.pointer.dragging = {
            kind: 'ice',
            ref: c,
            touchSide: state.glass.x < 96 ? 'right' : 'left',
            offsetX: 0,
            offsetY: 0
          };
          finishTouchPickup();
          sfx.playClink(0.45);
          return;
        }
      }

      const ib = state.iceBucket;
      if (
        pos.x >= ib.x - 56 - pad &&
        pos.x <= ib.x + 56 + pad &&
        pos.y >= ib.y - 84 - pad &&
        pos.y <= ib.y + 10 + pad
      ) {
        ib.grabbedOnce = true;
        const cube = {
          x: pos.x,
          y: pos.y,
          vx: 0,
          vy: 0,
          size: 22 + Math.random() * 3.5,
          rot: (Math.random() - 0.5) * 0.5,
          vrot: 0,
          inGlass: false,
          relX: 0,
          relY: 0,
          alpha: 1
        };
        state.iceCubes.push(cube);
        state.pointer.dragging = {
          kind: 'ice',
          ref: cube,
          touchSide: state.glass.x < 96 ? 'right' : 'left',
          offsetX: 0,
          offsetY: 0
        };
        finishTouchPickup();
        sfx.playClink(0.6);
        setSubtitle('🧊 Rolito en vuelo... que caiga con estilo.');
        return;
      }
    }

    // Agarrar TU vaso / caballito (con doble toque sobre la etiqueta de cinta para editar tu nombre)
    const local = worldToGlassLocal(pos.x, pos.y);
    const g = state.glass;
    const isTeqNow = state.drinkType === 'tequila';
    const onTapeLabel = isTeqNow
      ? Math.abs(local.lx) <= 32 && local.ly >= 24 && local.ly <= 46
      : Math.abs(local.lx) <= 40 && local.ly >= 2 && local.ly <= 30;

    if (onTapeLabel) {
      const nowTap = performance.now();
      if (nowTap - state.lastTapeTapAt < 360) {
        state.lastTapeTapAt = 0;
        state.pointer.down = false;
        openInlineNameEditor();
        return;
      }
      state.lastTapeTapAt = nowTap;
    }

    const grabHalfW = Math.max(32, g.topW * 0.64) + pad;
    const grabHalfH = Math.max(44, g.height * 0.6) + pad;
    if (Math.abs(local.lx) <= grabHalfW && Math.abs(local.ly) <= grabHalfH) {
      const rawGlassOffsetY = pos.y - g.y;
      state.pointer.dragging = {
        kind: 'glass',
        ref: g,
        // En celular se agarra desde su derecha (si está a la izquierda/centro) o desde su izquierda (si está a la derecha)
        touchSide: g.x <= W * 0.52 ? 'right' : 'left',
        offsetX: pos.x - g.x,
        offsetY: rawGlassOffsetY
      };
      finishTouchPickup();
    }
  }

  // Calcula la posición X lateral al arrastrar en pantalla táctil: el dedo queda a la IZQUIERDA o DERECHA del objeto
  function resolveTouchSideX(fingerX, touchSide, baseGap, minX, maxX) {
    // 'left' = el dedo agarra desde la izquierda -> el objeto va a la derecha del dedo (+baseGap)
    // 'right' = el dedo agarra desde la derecha -> el objeto va a la izquierda del dedo (-baseGap)
    let targetX = touchSide === 'left' ? fingerX + baseGap : fingerX - baseGap;
    // Compresión suave cerca del borde opuesto para poder alcanzar ambas puntas de la mesa
    if (touchSide === 'right' && fingerX > W - 56) {
      const t = Math.min(1, (fingerX - (W - 56)) / 42);
      targetX = targetX + t * (maxX - targetX);
    } else if (touchSide === 'left' && fingerX < 56) {
      const t = Math.min(1, (56 - fingerX) / 42);
      targetX = targetX - t * (targetX - minX);
    }
    return Math.max(minX, Math.min(maxX, targetX));
  }

  function applyDraggedObjectPosition(now) {
    const p = state.pointer;
    if (!p.dragging) return;
    const d = p.dragging;

    // Inercia progresiva ("mano pesada") + vaivén involuntario según el nivel de alcohol en sangre
    const drunkNorm = Math.min(1, Math.max(0, (state.bac - 0.3) / 1.9));
    const followSpeed = 1 - drunkNorm * 0.82; // Sobrio = 1.0 instantáneo; Ebrio = 0.18 con arrastre pesado
    p.lagX += (p.x - p.lagX) * followSpeed;
    p.lagY += (p.y - p.lagY) * followSpeed;

    const sway = getDrunkHandOffset(now);
    const effX = p.lagX + sway.dx;
    const effY = p.lagY + sway.dy;
    const side = d.touchSide || 'right';

    if (d.kind === 'ice') {
      const prevX = d.ref.x;
      const prevY = d.ref.y;
      d.ref.x = p.isTouch
        ? resolveTouchSideX(effX, side, 74, 18, W - 18)
        : Math.max(18, Math.min(W - 18, effX));
      d.ref.y = Math.min(H - d.ref.size * 0.5, Math.max(20, p.isTouch ? effY - 12 : effY));
      d.ref.vx = (d.ref.x - prevX) * 0.65;
      d.ref.vy = (d.ref.y - prevY) * 0.65;
    } else if (d.kind === 'lime') {
      const prevX = d.ref.x;
      const prevY = d.ref.y;
      d.ref.x = p.isTouch
        ? resolveTouchSideX(effX, side, 74, 18, W - 18)
        : Math.max(18, Math.min(W - 18, effX));
      d.ref.y = Math.min(H - 12, Math.max(20, p.isTouch ? effY - 12 : effY));
      d.ref.vx = (d.ref.x - prevX) * 0.5;
      d.ref.vy = (d.ref.y - prevY) * 0.5;
    } else if (d.kind === 'bottle') {
      d.ref.x = p.isTouch
        ? resolveTouchSideX(effX, side, 84, 36, W - 36)
        : Math.max(36, Math.min(W - 36, effX - d.offsetX));
      d.ref.y = p.isTouch
        ? Math.max(54, Math.min(H - 6, effY + d.ref.h * 0.44))
        : Math.max(54, Math.min(H - 6, effY - d.offsetY + d.ref.h * 0.55));
    } else if (d.kind === 'salt') {
      d.ref.x = p.isTouch
        ? resolveTouchSideX(effX, side, 74, 30, W - 30)
        : Math.max(30, Math.min(W - 30, effX - d.offsetX));
      d.ref.y = p.isTouch
        ? Math.max(48, Math.min(H - 6, effY + 22))
        : Math.max(48, Math.min(H - 6, effY - d.offsetY + 30));
    } else if (d.kind === 'lighter') {
      d.ref.x = p.isTouch
        ? resolveTouchSideX(effX, side, 72, 24, W - 24)
        : Math.max(24, Math.min(W - 24, effX - d.offsetX));
      d.ref.y = p.isTouch
        ? Math.max(46, Math.min(H - 6, effY + 20))
        : Math.max(46, Math.min(H - 6, effY - d.offsetY + 28));
    } else if (d.kind === 'glass') {
      const prevX = d.ref.x;
      const prevY = d.ref.y;
      const minX = isMobileStage ? 36 : 44;
      d.ref.x = p.isTouch
        ? resolveTouchSideX(effX, side, 78, minX, W - minX)
        : Math.max(minX, Math.min(W - minX, effX - d.offsetX));
      d.ref.y = p.isTouch
        ? Math.max(96, Math.min(H - 10, effY + d.ref.height * 0.42))
        : Math.max(96, Math.min(H - 10, effY - d.offsetY));
      d.ref.vx = d.ref.x - prevX;
      d.ref.vy = d.ref.y - prevY;
      sloshWaves(d.ref.vx * 0.22);

      if (Math.abs(d.ref.vx) > 5.2 && getDrinkMeta().usesIce && getMyIceCount() > 0 && Math.random() < 0.25) {
        sfx.playClink(0.4);
      }

      // Colisión 2D real por contorno entre cualquier combinación de vasos, shots, botellas cortadas y copas
      const myBounds = getVesselBounds(d.ref.x, d.ref.y, state.drinkType, 1);
      const speed = Math.hypot(d.ref.vx, d.ref.vy);
      for (const peer of state.peers.values()) {
        const peerType = peer.drinkType || 'fernet';
        const peerBounds = getVesselBounds(peer.x, peer.y, peerType, 0.86);
        const overlaps =
          myBounds.left - 4 <= peerBounds.right &&
          myBounds.right + 4 >= peerBounds.left &&
          myBounds.top - 4 <= peerBounds.bottom &&
          myBounds.bottom + 4 >= peerBounds.top;

        if (!overlaps) {
          state.touchingPeers.delete(peer.id);
          continue;
        }

        const newlyTouched = !state.touchingPeers.has(peer.id);
        state.touchingPeers.add(peer.id);

        if (now - state.lastBumpClink > 320 && (newlyTouched || speed > 2.2)) {
          state.lastBumpClink = now;
          const intensity = Math.min(1, 0.38 + speed / 14);
          sfx.playVesselClink(
            state.drinkType,
            peerType,
            intensity,
            state.vesselMode,
            peer.vesselMode || 'glass'
          );

          const contactX =
            (Math.max(myBounds.left, peerBounds.left) + Math.min(myBounds.right, peerBounds.right)) * 0.5;
          const contactY =
            (Math.max(myBounds.top, peerBounds.top) + Math.min(myBounds.bottom, peerBounds.bottom)) * 0.5;

          const sparkleCount = isReducedMotion() ? 2 : 8;
          for (let s = 0; s < sparkleCount; s++) {
            state.sparkles.push({
              x: contactX + (Math.random() - 0.5) * 18,
              y: contactY + (Math.random() - 0.5) * 12,
              vx: (Math.random() - 0.5) * 3,
              vy: -1.5 - Math.random() * 2.4,
              life: 1,
              color: '#FFC94A'
            });
          }

          state.hasToastedCurrentFill = true;
          showSocialToastBanner(`¡Brindaste con ${peer.name || 'la mesa'}!`);
          syncSmartPrimaryButton();
          socket.emit('glass:bump', { targetId: peer.id, intensity });
          break;
        }
      }

      if (now - state.lastMoveEmit > 40) {
        state.lastMoveEmit = now;
        socket.emit('glass:move', { nx: d.ref.x / W, ny: d.ref.y / H });
      }
    }
  }

  function onPointerMove(evt) {
    const pos = getCanvasPos(evt);
    const p = state.pointer;
    p.isTouch = Boolean(pos.isTouch);
    p.prevX = p.x;
    p.prevY = p.y;
    p.x = pos.x;
    p.y = pos.y;

    if (evt.touches && p.dragging) {
      evt.preventDefault();
    }

    if (p.dragging) {
      applyDraggedObjectPosition(performance.now());
      return;
    }

    const canStir = checkCursorStirState(pos);
    if (canStir) {
      const g = state.glass;
      const speed = Math.hypot(p.x - p.prevX, p.y - p.prevY);
      if (speed > 3) {
        g.mix = Math.min(1, g.mix + 0.025);
        if (g.foam > 0.08) g.foam = Math.max(0.08, g.foam - 0.0025);
        sloshWaves((p.x - p.prevX) * 0.16);
        state.syncDirty = true;

        if (Math.random() < 0.2 && getMyIceCount() > 0) {
          sfx.playClink(0.3);
        }
        if (p.stirToastCooldown <= 0) {
          setSubtitle('👇 ¡Revolviendo el fernet con el dedito como manda la tradición!');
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
      if (d.kind === 'bottle') {
        socket.emit('bar:bottleRelease', { tool: d.ref.id });
      } else if (d.kind === 'salt') {
        socket.emit('bar:bottleRelease', { tool: 'salt' });
      } else if (d.kind === 'lighter') {
        d.ref.lit = false;
        socket.emit('bar:bottleRelease', { tool: 'lighter' });
      } else if (d.kind === 'glass') {
        socket.emit('glass:move', { nx: state.glass.x / W, ny: state.glass.y / H });
      }
      state.pointer.dragging = null;
    }
    checkCursorStirState(state.pointer);
  }

  canvas.addEventListener('mousedown', onPointerDown);
  window.addEventListener('mousemove', onPointerMove);
  window.addEventListener('mouseup', onPointerUp);

  canvas.addEventListener('touchstart', onPointerDown, { passive: false });
  canvas.addEventListener('touchmove', onPointerMove, { passive: false });
  window.addEventListener('touchend', onPointerUp);

  window.addEventListener('keydown', (e) => {
    if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    if (state.drinkType === 'fernet' && (e.key === 'Shift' || e.key === 'r' || e.key === 'R')) {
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

  // ---------- Controles de la Botonera Ordenada Estilo App ----------
  function updateTiltButtonUI() {
    const tilted =
      state.drinkType === 'fernet' && (state.manualTilt || state.pointer.rightDown || state.autoTilt);
    btnTiltGlass.classList.toggle('active', tilted);
    setBtnSvgLabel(btnTiltGlass, 'tilt', tilted ? '45° activo' : '45°');
  }

  // Servido asistido inteligente: sirve SOLO la bebida y cantidad que faltan, cambiando sola de base a complemento
  function startAssistedPour() {
    const plan = computeServePlan();
    if (!plan.canPour) {
      setSubtitle('Tu vaso ya está lleno. ¡Tomá un trago para hacer lugar!');
      return;
    }

    if (state.assistedPour && state.assistedPour.tool && state.assistedPour.tool !== plan.tool) {
      socket.emit('bar:bottleRelease', { tool: state.assistedPour.tool });
    }

    state.assistedPour = {
      tool: plan.tool,
      stopField: plan.stopField,
      targetValue: plan.targetValue,
      maxUntilMs: performance.now() + 4500
    };
    sfx.playPop();
    const drinkLabel = BOTTLE_SHORT_NAMES[plan.tool] || 'bebida';
    setSubtitle(`Sirviendo lo que falta de ${drinkLabel}...`);
    syncSmartPrimaryButton();
  }

  if (btnSmartAction) {
    btnSmartAction.addEventListener('click', () => {
      unlockRoomAudioOnGesture();
      sfx.ensure();
      startAssistedPour();
    });
  }

  // Botón rápido "+Hielo" (ideal para jugar cómodo con una mano en celular)
  if (btnQuickIce) {
    btnQuickIce.addEventListener('click', () => {
      unlockRoomAudioOnGesture();
      const meta = getDrinkMeta(state.drinkType);
      if (!meta.usesIce) return;

      state.iceBucket.grabbedOnce = true;
      const g = state.glass;
      const insideNow = state.iceCubes.filter((c) => c.inGlass);

      state.drinksSinceNewIce = 0;
      state.needsMoreIce = false;
      state.meltingAllIce = false;

      if (insideNow.length >= 6) {
        insideNow.forEach((c) => {
          c.size = Math.max(c.size, 22);
        });
        sfx.playClink(0.75);
        sloshWaves(0.9);
        setSubtitle('🧊 ¡Vaso lleno de hielo bien frío!');
      } else {
        const cube = {
          x: g.x,
          y: g.y - g.height * 0.6,
          vx: 0,
          vy: 1.8,
          size: 22 + Math.random() * 3,
          rot: (Math.random() - 0.5) * 0.5,
          vrot: 0,
          inGlass: true,
          relX: (Math.random() - 0.5) * (g.bottomW * 0.36),
          relY: -g.height * 0.32,
          alpha: 1
        };
        state.iceCubes.push(cube);
        sfx.playClink(0.85);
        sloshWaves((Math.random() - 0.5) * 1.4);
        for (let s = 0; s < 5; s++) {
          state.sparkles.push({
            x: g.x + (Math.random() - 0.5) * 22,
            y: g.y - g.height * 0.75,
            vx: (Math.random() - 0.5) * 2.6,
            vy: -1.6 - Math.random() * 2,
            life: 1,
            color: '#cdeeff'
          });
        }
        setSubtitle(`🧊 ¡Hielo agregado al vaso (${insideNow.length + 1})!`);
      }
      state.syncDirty = true;
      updateHUD();
    });
  }

  // Botón rápido "+Fruta" (se adapta a Lima, Limón, Naranja, Menta o Pepino según el trago actual)
  function triggerQuickFruitAction() {
    unlockRoomAudioOnGesture();
    const fruitMeta = getDrinkFruitMeta(state.drinkType);
    if (!fruitMeta) return;
    const g = state.glass;

    if (!g.hasGarnish) {
      g.hasGarnish = true;
      if (state.drinkType === 'tequila') g.hasLime = true;
      saveDrinkSlotState(state.drinkType);
      g.limeBiteAnim = 0.7;
      sfx.playPop();
      setSubtitle(`${fruitMeta.addedText} agregada a tu vaso.`);
    } else {
      g.limeBiteAnim = 1;
      sfx.playPop();
      setSubtitle(`✨ Exprimiste un toque fresco de ${fruitMeta.label.toLowerCase()} en tu vaso.`);
    }

    for (let i = 0; i < 7; i++) {
      state.sparkles.push({
        x: g.x + (state.drinkType === 'tequila' ? -g.topW * 0.42 : g.topW * 0.36),
        y: g.y - g.height,
        vx: (Math.random() - 0.5) * 3.2,
        vy: -1.5 - Math.random() * 2.2,
        life: 1,
        color: fruitMeta.sparkle
      });
    }
    state.syncDirty = true;
    updateHUD();
  }

  if (btnQuickFruit) {
    btnQuickFruit.addEventListener('click', triggerQuickFruitAction);
  }

  btnTiltGlass.addEventListener('click', () => {
    if (state.drinkType !== 'fernet') return;
    state.manualTilt = !state.manualTilt;
    state.syncDirty = true;
    updateTiltButtonUI();
    setSubtitle(
      state.manualTilt
        ? '📐 Vaso inclinado a 45°: ahora la Coca resbala suave y arma espuma cremosa sin rebalsar.'
        : 'Vaso derecho: ¡ojo si tirás la Coca desde arriba que hace un espumón!'
    );
  });

  btnVesselMode.addEventListener('click', () => {
    if (state.drinkType !== 'fernet') return;
    state.vesselMode = state.vesselMode === 'glass' ? 'viajero' : 'glass';
    if (state.vesselMode === 'viajero') {
      state.rimBurned = false;
      state.lighter.burnProgress = 0;
      setBtnSvgLabel(btnVesselMode, 'viajero', 'Viajero activo');
      btnVesselMode.classList.add('active');
      setSubtitle('Modo Viajero: agarrá el encendedor azul a la izquierda de la mesa para quemar el borde.');
    } else {
      setBtnSvgLabel(btnVesselMode, 'viajero', 'Viajero');
      btnVesselMode.classList.remove('active');
      setSubtitle('Vaso de vidrio listo en la mesa.');
    }
    state.syncDirty = true;
    updateHUD();
  });

  btnQuickSalt.addEventListener('click', () => {
    if (state.drinkType !== 'tequila') return;
    state.glass.hasSalt = true;
    sfx.playSaltShake();
    for (let i = 0; i < 10; i++) {
      state.saltGrains.push({
        x: state.glass.x + (Math.random() - 0.5) * 28,
        y: state.glass.y - state.glass.height - 14 - Math.random() * 12,
        vy: 1.5 + Math.random() * 1.4
      });
    }
    setSubtitle('🧂 ¡Borde del vasito escarchado con sal!');
    state.syncDirty = true;
    updateHUD();
  });

  btnQuickLime.addEventListener('click', triggerQuickFruitAction);

  btnSoundToggle.addEventListener('click', () => {
    sfx.enabled = !sfx.enabled;
    btnSoundToggle.classList.toggle('active', sfx.enabled);
    setBtnSvgLabel(btnSoundToggle, sfx.enabled ? 'soundOn' : 'soundOff', sfx.enabled ? 'Sonido' : 'Mudo');
    if (!sfx.enabled) sfx.setPouring(null);
  });

  function triggerToastButtonAnim() {
    if (isReducedMotion()) return;
    [btnToast, btnSmartAction].forEach((b) => {
      if (!b || b.classList.contains('hidden')) return;
      b.classList.remove('toast-anim-pop');
      void b.offsetWidth;
      b.classList.add('toast-anim-pop');
    });
  }

  btnToast.addEventListener('click', () => {
    unlockRoomAudioOnGesture();
    state.toastingUntil = Date.now() + 3600;
    state.hasToastedCurrentFill = true;
    sfx.playToastCheer();
    triggerToastButtonAnim();
    socket.emit('glass:toast');
    greetingTitle.textContent = '¡Salud!';
    setSubtitle('Brindando con toda la mesa. ¡Felices fiestas!');
    if (!isReducedMotion()) {
      for (let s = 0; s < 10; s++) {
        state.sparkles.push({
          x: state.glass.x + (Math.random() - 0.5) * 44,
          y: state.glass.y - state.glass.height - 8,
          vx: (Math.random() - 0.5) * 3.4,
          vy: -1.8 - Math.random() * 2.6,
          life: 1,
          color: s % 2 === 0 ? '#FFD166' : '#2EC4B6'
        });
      }
    }
    syncSmartPrimaryButton();
  });

  function applyIceSipConsumptionRule(remainingLiquid) {
    const hadIce = getMyIceCount() > 0;
    if (!hadIce) {
      greetingTitle.textContent = '¡Tibio!';
      setSubtitle('😮‍💨 Tomaste sin hielo... agregale unos rolitos por favor.');
      return;
    }

    state.drinksSinceNewIce += 1;
    if (state.drinksSinceNewIce >= 2) {
      state.meltingAllIce = true;
      state.needsMoreIce = true;
      greetingTitle.textContent = '¡Falta hielo!';
      setSubtitle('🧊 Tomaste 2 veces sin agregar hielo: se derritió todo. ¡Agregá más hielo al vaso!');
      return;
    }

    let protectedSeen = 0;
    state.iceCubes.forEach((c) => {
      if (c.inGlass) {
        if (protectedSeen < 2) {
          c.size = Math.max(MIN_PROTECTED_ICE_SIZE, c.size - 1.2);
          protectedSeen++;
        } else {
          c.size = Math.max(12, c.size - 2.0);
        }
      }
    });

    if (state.drinkType === 'fernet' && state.vesselMode === 'viajero' && !state.rimBurned) {
      setSubtitle('😬 ¡Ufff qué rico, pero casi te cortás! Quemale el borde con el encendedor.');
    } else if (remainingLiquid === 0) {
      greetingTitle.textContent = '¡Salud, campeón!';
      setSubtitle('🥃 ¡Fondo blanco! Quedan tus hielos listos (aguantan 1 trago más antes de derretirse).');
    } else {
      greetingTitle.textContent = '¡Un elissir!';
      setSubtitle('😌 Ahhh... pegó lindo (el hielo aguanta 1 trago más).');
    }
  }

  btnDrink.addEventListener('click', () => {
    unlockRoomAudioOnGesture();
    const g = state.glass;
    const meta = getDrinkMeta(state.drinkType);

    if (state.drinkType === 'tequila') {
      if (g.tequila < 0.08) return;
      const amount = g.tequila;
      sfx.playDrink();
      g.drinkingAnim = 1;
      const hadFullRitual = g.hasSalt && (g.hasLime || g.hasGarnish);
      g.tequila = 0;
      g.hasSalt = false;
      if (g.hasLime || g.hasGarnish) {
        g.limeBiteAnim = 1;
        g.hasLime = false;
        g.hasGarnish = false;
        saveDrinkSlotState('tequila');
      }
      addAlcoholToBlood(0.32 + amount * 0.16);
      sloshWaves(1.1);
      state.syncDirty = true;

      if (hadFullRitual) {
        greetingTitle.textContent = '¡Arriba!';
        setSubtitle('🧂🥃🍋‍🟩 ¡Sal, shot de Tequila al fondo blanco y lima! Sube el alcoholímetro.');
      } else {
        greetingTitle.textContent = '¡Fuerte!';
        setSubtitle('🔥 ¡Fondo blanco de Tequila puro a lo guapo!');
      }
      updateHUD();
      return;
    }

    if (state.needsMoreIce) {
      setSubtitle('🧊 ¡Se derritió todo el hielo! Tocá "+Hielo" o arrastrá de la hielera para seguir.');
      updateHUD();
      return;
    }

    // ---------- Agua Mineral Fresca (0% alcohol, hidrata y baja suavemente el mareo) ----------
    if (state.drinkType === 'agua') {
      const totalWater = g.primaryFill + g.mixerFill;
      if (totalWater < 0.05) return;
      sfx.playDrink();
      g.drinkingAnim = 1;
      const consumedWater = totalWater < 0.3 ? totalWater : totalWater * 0.45;
      const factor = totalWater < 0.3 ? 0 : 0.55;
      g.primaryFill *= factor;
      g.mixerFill *= factor;
      if (g.primaryFill + g.mixerFill < 0.04) {
        g.primaryFill = 0;
        g.mixerFill = 0;
      }
      saveDrinkSlotState('agua');

      if (state.bac > 0 && consumedWater >= 0.1) {
        state.bac = Math.max(0, state.bac - consumedWater * 0.14);
        sessionStorage.setItem('brindis_bac', state.bac.toFixed(3));
        updateBacUI();
        socket.emit('player:syncBac', { bac: state.bac });
        sfx.playWaterRefresh();
      }

      if (getMyIceCount() > 0) {
        applyIceSipConsumptionRule(g.primaryFill + g.mixerFill);
      }
      if (!state.needsMoreIce) {
        greetingTitle.textContent = '¡Hidratado!';
        setSubtitle(
          state.bac > 0
            ? `💧 Agua mineral bien fresca: hidrata y baja un poquito el alcohol (${state.bac.toFixed(2)} g/L).`
            : '💧 Agua mineral helada (0% alcohol).'
        );
      }
      sloshWaves(1.2);
      state.syncDirty = true;
      updateHUD();
      return;
    }

    if (state.drinkType === 'gintonic') {
      const total = g.gin + g.tonic;
      if (total < 0.05) return;
      const prevGin = g.gin;
      sfx.playDrink();
      g.drinkingAnim = 1;
      const factor = total < 0.28 ? 0 : 0.6;
      g.gin *= factor;
      g.tonic *= factor;
      if (g.gin + g.tonic < 0.04) {
        g.gin = 0;
        g.tonic = 0;
      }
      const consumedGin = Math.max(0, prevGin - g.gin);
      if (consumedGin > 0.002) {
        addAlcoholToBlood(consumedGin * 2.7);
        applyIceSipConsumptionRule(g.gin + g.tonic);
      } else {
        applyIceSipConsumptionRule(g.gin + g.tonic);
        if (!state.needsMoreIce) {
          greetingTitle.textContent = '¡Refrescante!';
          setSubtitle('🫧 Tomaste Agua Tónica sola (0% alcohol, el alcoholímetro no sube).');
        }
      }
      sloshWaves(1.3);
      state.syncDirty = true;
      updateHUD();
      return;
    }

    if (state.drinkType === 'campari') {
      const total = g.campari + g.orange;
      if (total < 0.05) return;
      const prevCampari = g.campari;
      sfx.playDrink();
      g.drinkingAnim = 1;
      const factor = total < 0.28 ? 0 : 0.6;
      g.campari *= factor;
      g.orange *= factor;
      if (g.campari + g.orange < 0.04) {
        g.campari = 0;
        g.orange = 0;
      }
      const consumedCampari = Math.max(0, prevCampari - g.campari);
      if (consumedCampari > 0.002) {
        addAlcoholToBlood(consumedCampari * 1.85);
        applyIceSipConsumptionRule(g.campari + g.orange);
      } else {
        applyIceSipConsumptionRule(g.campari + g.orange);
        if (!state.needsMoreIce) {
          greetingTitle.textContent = '¡Pura vitamina!';
          setSubtitle('🍊 Tomaste Jugo de Naranja solo (0% alcohol, el alcoholímetro no sube).');
        }
      }
      sloshWaves(1.3);
      state.syncDirty = true;
      updateHUD();
      return;
    }

    // ---------- Gancia, Mojito, Aperol Spritz y Vodka con Naranja ----------
    if (['gancia', 'mojito', 'aperol', 'destornillador'].includes(state.drinkType)) {
      const total = g.primaryFill + g.mixerFill;
      if (total < 0.05) return;
      const prevPrimary = g.primaryFill;
      const isProseccoMixer = state.drinkType === 'aperol';
      const prevMixer = g.mixerFill;

      sfx.playDrink();
      g.drinkingAnim = 1;
      const factor = total < 0.28 ? 0 : 0.6;
      g.primaryFill *= factor;
      g.mixerFill *= factor;
      if (g.primaryFill + g.mixerFill < 0.04) {
        g.primaryFill = 0;
        g.mixerFill = 0;
      }
      saveDrinkSlotState(state.drinkType);

      const consumedPrimary = Math.max(0, prevPrimary - g.primaryFill);
      const consumedProsecco = isProseccoMixer ? Math.max(0, prevMixer - g.mixerFill) : 0;
      const alcoholGain = consumedPrimary * (meta.abvFactor || 2.0) + consumedProsecco * 1.15;

      if (alcoholGain > 0.003) {
        addAlcoholToBlood(alcoholGain);
        applyIceSipConsumptionRule(g.primaryFill + g.mixerFill);
      } else {
        applyIceSipConsumptionRule(g.primaryFill + g.mixerFill);
        if (!state.needsMoreIce) {
          greetingTitle.textContent = '¡Sin alcohol!';
          setSubtitle('🫧 Tomaste solo bebida sin alcohol (el alcoholímetro no se mueve).');
        }
      }
      sloshWaves(1.3);
      state.syncDirty = true;
      updateHUD();
      return;
    }

    // ---------- Tomar trago de Fernet (o Coca sola sin alcohol) ----------
    const total = g.fernet + g.coca;
    if (total < 0.05) return;
    const prevFernet = g.fernet;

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
    if (g.fernet + g.coca < 0.04) {
      g.fernet = 0;
      g.coca = 0;
      g.foam = 0;
    }

    const consumedFernet = Math.max(0, prevFernet - g.fernet);
    if (consumedFernet > 0.002) {
      // Sube únicamente en proporción real a la cantidad de Fernet consumido en ese trago
      addAlcoholToBlood(consumedFernet * 2.65);
      applyIceSipConsumptionRule(g.fernet + g.coca);
    } else {
      applyIceSipConsumptionRule(g.fernet + g.coca);
      if (!state.needsMoreIce) {
        greetingTitle.textContent = '¡Bien fresca!';
        setSubtitle('🥤 Tomaste Coca-Cola sola (0% alcohol, el alcoholímetro no se mueve).');
      }
    }
    sloshWaves(1.4);
    state.syncDirty = true;
    updateHUD();
  });

  btnReset.addEventListener('click', () => {
    const g = state.glass;
    g.tippingAnim = 1;
    sfx.playClink(0.85);

    state.iceCubes.forEach((c) => {
      if (c.inGlass) {
        const w = glassLocalToWorld(c.relX, c.relY - 20);
        c.inGlass = false;
        c.x = w.wx;
        c.y = w.wy;
        c.vx = (Math.random() - 0.5) * 8;
        c.vy = -3.5 - Math.random() * 3.5;
      }
    });

    g.fernet = 0;
    g.coca = 0;
    g.foam = 0;
    g.mix = 0.25;
    g.foamRings = [];
    g.tequila = 0;
    g.hasSalt = false;
    g.hasLime = false;
    g.gin = 0;
    g.tonic = 0;
    g.campari = 0;
    g.orange = 0;
    g.primaryFill = 0;
    g.mixerFill = 0;
    g.hasGarnish = false;
    g.byDrink = {};
    state.drinksSinceNewIce = 0;
    state.needsMoreIce = false;
    state.meltingAllIce = false;
    state.manualTilt = false;
    state.hasToastedCurrentFill = false;
    state.assistedPour = null;
    state.syncDirty = true;
    updateTiltButtonUI();
    greetingTitle.textContent = 'Buenas, fiera';
    setSubtitle(
      state.drinkType === 'tequila'
        ? 'Vasito limpio. Preparate otro shot con sal y limón.'
        : 'Vaso limpio (el alcohol en sangre sigue; usá el reset de agua si te mareás).'
    );
    updateHUD();
  });

  // ---------- Motor de Físicas ----------
  function sloshWaves(impulse) {
    const scale = isReducedMotion() ? 0.25 : 1;
    const mid = Math.floor(state.waveVels.length / 2);
    for (let i = 0; i < state.waveVels.length; i++) {
      const offset = (i - mid) / mid;
      state.waveVels[i] += impulse * scale * offset * 1.4;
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

  let lastPhysicsMs = performance.now();

  function stepPhysics(now) {
    const dtSec = Math.min(0.1, Math.max(0.001, (now - lastPhysicsMs) / 1000));
    lastPhysicsMs = now;

    const g = state.glass;
    const p = state.pointer;
    if (p.stirToastCooldown > 0) p.stirToastCooldown--;

    // Metabolismo lento del alcohol en sangre + actualización continua de mano ebria y audio
    if (state.bac > 0) {
      state.bac = Math.max(0, state.bac - 0.00045 * dtSec);
      if (now - state.lastBacSyncMs > 2400) {
        state.lastBacSyncMs = now;
        sessionStorage.setItem('brindis_bac', state.bac.toFixed(3));
        updateBacUI();
      }
    }

    // Si está sosteniendo un objeto con alcohol alto, la mano sigue oscilando aunque deje quieto el mouse
    if (p.dragging && state.bac >= 0.35) {
      applyDraggedObjectPosition(now);
    }

    // Efecto del alcohol en sangre al escuchar la música
    updateDrunkMusicEffects(now);

    if (g.drinkingAnim > 0) g.drinkingAnim = Math.max(0, g.drinkingAnim - 0.036);
    if (g.tippingAnim > 0) g.tippingAnim = Math.max(0, g.tippingAnim - 0.045);
    if (g.limeBiteAnim > 0) g.limeBiteAnim = Math.max(0, g.limeBiteAnim - 0.04);

    if (state.musicPlaying && getCurrentDrinkLiquidTotal(g) > 0.05 && Math.random() < 0.16) {
      sloshWaves((Math.random() - 0.5) * 0.2);
    }

    for (const peer of state.peers.values()) {
      peer.x += (peer.targetX - peer.x) * 0.2;
      peer.y += (peer.targetY - peer.y) * 0.2;
    }

    // Botellas remotas levantadas por otros usuarios y regresando a su origen
    for (const [key, rb] of state.remoteBottles.entries()) {
      if (!rb.returning && now - rb.updatedAt > 4000) {
        rb.returning = true;
        rb.pouring = false;
        rb.targetX = rb.homeX;
        rb.targetY = rb.homeY;
        rb.targetAngle = 0;
      }

      const lerp = rb.returning ? 0.15 : 0.24;
      rb.x += (rb.targetX - rb.x) * lerp;
      rb.y += (rb.targetY - rb.y) * lerp;
      rb.angle += (rb.targetAngle - rb.angle) * 0.22;

      if (rb.pouring && TOOL_HOMES[rb.tool] && !['lighter', 'salt'].includes(rb.tool)) {
        const h = TOOL_HOMES[rb.tool].h;
        const pivotY = rb.y - h * 0.52;
        const ly = -h * 0.52;
        const nx = rb.x - ly * Math.sin(rb.angle);
        const ny = pivotY + ly * Math.cos(rb.angle);
        const dirSign = rb.angle < 0 ? -1 : 1;
        state.streamDrops.push({
          x: nx,
          y: ny,
          vx: dirSign * 1.2,
          vy: 1.0,
          r: 2.3,
          kind: rb.tool,
          visualOnly: true
        });
      }

      if (rb.returning && Math.hypot(rb.x - rb.homeX, rb.y - rb.homeY) < 2.5 && Math.abs(rb.angle) < 0.05) {
        state.remoteBottles.delete(key);
      }
    }

    let activePourType = null;
    state.autoTilt = false;

    const activeBottleKeys = getActiveBottleKeysForDrink(state.drinkType);
    const sway = getDrunkHandOffset(now);

    if (state.assistedPour) {
      const curParts = getDrinkFillParts(g, state.drinkType);
      const curTotal = curParts.primary + curParts.mixer;
      let inFlightGain = 0;
      for (let sIdx = 0; sIdx < state.streamDrops.length; sIdx++) {
        const sd = state.streamDrops[sIdx];
        if (!sd.visualOnly && sd.kind === state.assistedPour.tool) {
          inFlightGain += state.drinkType === 'tequila' ? 0.0075 : 0.0023;
        }
      }
      const projectedPrimary = curParts.primary + inFlightGain;
      const projectedTotal = curTotal + inFlightGain;
      const reachedTarget =
        state.assistedPour.stopField === 'primary'
          ? projectedPrimary >= state.assistedPour.targetValue
          : projectedTotal >= state.assistedPour.targetValue;

      if (reachedTarget || projectedTotal >= 0.92 || now >= state.assistedPour.maxUntilMs) {
        socket.emit('bar:bottleRelease', { tool: state.assistedPour.tool });
        state.assistedPour = null;
        syncSmartPrimaryButton();
      }
    }

    for (const key of Object.keys(state.bottles)) {
      const b = state.bottles[key];
      const isManualHeld =
        activeBottleKeys.includes(key) &&
        p.dragging &&
        p.dragging.kind === 'bottle' &&
        p.dragging.ref === b;
      const isAssistedHeld =
        !isManualHeld &&
        state.assistedPour &&
        state.assistedPour.tool === key &&
        activeBottleKeys.includes(key);

      const isHeld = isManualHeld || isAssistedHeld;

      if (!isHeld) {
        b.x += (b.homeX - b.x) * 0.18;
        b.y += (b.homeY - b.y) * 0.2;
        b.targetAngle = 0;
        b.pouring = false;
      } else if (isAssistedHeld) {
        // Apunta directo a la boca real del vaso (aun sin estar a 45°); si estás borracho, la mano oscila y puede errar
        const mouthWorld = glassLocalToWorld(0, -g.height * 0.48);
        const pourSign = mouthWorld.wx > W - 135 ? -1 : 1;
        const basePourAngle = -pourSign * 2.02;
        const autoDrunkScale =
          state.bac >= 0.35 ? 0.78 + Math.min(1.55, (state.bac - 0.35) * 1.15) : 0;
        const leadInsideMouth = pourSign * (state.drinkType === 'tequila' ? 13 : 18);
        const desiredNozzleX = mouthWorld.wx + leadInsideMouth + sway.dx * autoDrunkScale;
        const desiredNozzleY = mouthWorld.wy - 14 + sway.dy * (autoDrunkScale * 0.75);

        const targetPourX = Math.max(
          34,
          Math.min(W - 34, desiredNozzleX - b.h * 0.52 * Math.sin(basePourAngle))
        );
        const targetPourY = Math.max(
          58,
          Math.min(H - 6, desiredNozzleY + b.h * 0.52 * (1 + Math.cos(basePourAngle)))
        );

        b.x += (targetPourX - b.x) * 0.26;
        b.y += (targetPourY - b.y) * 0.26;
        b.targetAngle = basePourAngle + sway.angleWobble * (autoDrunkScale > 0 ? 1.35 : 0);
        // Solo empieza a volcar líquido cuando la botella ya llegó arriba del vaso
        b.pouring =
          Math.hypot(b.x - targetPourX, b.y - targetPourY) < 26 &&
          Math.abs(b.angle - b.targetAngle) < 0.36;

        if (now - state.lastBottleEmit > 48) {
          state.lastBottleEmit = now;
          socket.emit('bar:bottleMove', {
            tool: key,
            nx: b.x / W,
            ny: b.y / H,
            angle: b.angle,
            pouring: b.pouring
          });
        }
      } else {
        const dxToGlass = b.x - g.x;
        const glassRimY = g.y - g.height;
        const pourFromRight = dxToGlass >= -35 && dxToGlass < 165;
        const pourFromLeft = dxToGlass < -35 && dxToGlass > -165;
        const inPourY = b.y - b.h * 0.45 < glassRimY + 46 && b.y - b.h * 0.45 > glassRimY - 150;

        if ((pourFromRight || pourFromLeft) && inPourY) {
          b.targetAngle = (pourFromRight ? -2.02 : 2.02) + sway.angleWobble;
          b.pouring = Math.abs(b.angle - b.targetAngle) < 0.55;

          if (key === 'coca' && state.drinkType === 'fernet') {
            const nozzle = getBottleNozzleWorld(b);
            const sideSign = pourFromRight ? 1 : -1;
            const distToRim = Math.hypot(nozzle.x - (g.x + sideSign * g.topW * 0.35), nozzle.y - glassRimY);
            if (distToRim < 64) {
              state.autoTilt = true;
            }
          }
        } else {
          b.targetAngle = (dxToGlass >= 0 ? -0.35 : 0.35) + sway.angleWobble * 0.6;
          b.pouring = false;
        }

        if (now - state.lastBottleEmit > 48) {
          state.lastBottleEmit = now;
          socket.emit('bar:bottleMove', {
            tool: key,
            nx: b.x / W,
            ny: b.y / H,
            angle: b.angle,
            pouring: b.pouring
          });
        }
      }

      b.angle += (b.targetAngle - b.angle) * 0.2;

      if (b.pouring) {
        activePourType = key;
        const nozzle = getBottleNozzleWorld(b);
        const dirSign = b.angle < 0 ? -1 : 1;
        const count = key === 'tequila' ? 1 : 2;
        for (let n = 0; n < count; n++) {
          state.streamDrops.push({
            x: nozzle.x + (Math.random() - 0.5) * 2.2,
            y: nozzle.y + (Math.random() - 0.5) * 2.2,
            vx: dirSign * (1.3 + Math.random() * 0.7),
            vy: 0.8 + Math.random() * 0.9,
            kind: key,
            r: key === 'tequila' ? 2.1 : 2.5 + Math.random() * 1.3,
            visualOnly: false
          });
        }
      }
    }

    // Salero
    const ss = state.saltShaker;
    const holdingSalt = state.drinkType === 'tequila' && p.dragging && p.dragging.kind === 'salt';
    if (!holdingSalt) {
      ss.x += (ss.homeX - ss.x) * 0.18;
      ss.y += (ss.homeY - ss.y) * 0.2;
      ss.angle += (0 - ss.angle) * 0.2;
      ss.shaking = false;
    } else {
      const glassRimY = g.y - g.height;
      const overRim = Math.abs(ss.x - g.x) < 52 && ss.y < glassRimY + 36;
      const targetSaltAngle = overRim ? 2.25 + Math.sin(now * 0.04) * 0.25 : 0.45;
      ss.angle += (targetSaltAngle - ss.angle) * 0.25;
      ss.shaking = overRim;

      if (overRim && Math.random() < 0.55) {
        state.saltGrains.push({
          x: ss.x + (Math.random() - 0.5) * 16,
          y: ss.y - 10,
          vy: 1.6 + Math.random() * 1.5
        });
        if (!g.hasSalt) {
          g.hasSalt = true;
          sfx.playSaltShake();
          setSubtitle('🧂 ¡Borde escarchado con sal! Ahora servile el Tequila.');
          state.syncDirty = true;
          updateHUD();
        }
      }

      if (now - state.lastBottleEmit > 48) {
        state.lastBottleEmit = now;
        socket.emit('bar:bottleMove', {
          tool: 'salt',
          nx: ss.x / W,
          ny: ss.y / H,
          angle: ss.angle,
          pouring: ss.shaking
        });
      }
    }

    for (let i = state.saltGrains.length - 1; i >= 0; i--) {
      const sg = state.saltGrains[i];
      sg.y += sg.vy;
      sg.vy += 0.2;
      if (sg.y > g.y - g.height + 10 || sg.y > LEDGE_Y) {
        state.saltGrains.splice(i, 1);
      }
    }

    for (let i = state.looseLimes.length - 1; i >= 0; i--) {
      const lw = state.looseLimes[i];
      const isHeld = p.dragging && p.dragging.kind === 'lime' && p.dragging.ref === lw;
      const loc = worldToGlassLocal(lw.x, lw.y);
      const fruitMeta = getDrinkFruitMeta(state.drinkType);

      // Si suelta o acerca la fruta al borde / boca de cualquier vaso o copa que lleve fruta, la engancha
      if (
        !isHeld &&
        fruitMeta &&
        Math.abs(loc.lx) < Math.max(32, g.topW * 0.75) &&
        loc.ly > -g.height * 0.68 &&
        loc.ly < g.height * 0.25
      ) {
        g.hasGarnish = true;
        if (state.drinkType === 'tequila') g.hasLime = true;
        saveDrinkSlotState(state.drinkType);
        g.limeBiteAnim = 0.7;
        sfx.playPop();
        setSubtitle(`${fruitMeta.addedText} lista en tu vaso.`);
        state.syncDirty = true;
        updateHUD();
        state.looseLimes.splice(i, 1);
        continue;
      }

      if (isHeld) continue;

      lw.vy += 0.4;
      lw.x += lw.vx;
      lw.y += lw.vy;

      if (lw.y > LEDGE_Y) {
        state.looseLimes.splice(i, 1);
      }
    }

    sfx.setPouring(activePourType);
    updateTiltButtonUI();

    const wantTilt =
      state.drinkType === 'fernet' && (state.manualTilt || p.rightDown || state.autoTilt);
    let targetGlassAngle = wantTilt ? 0.44 : 0;
    if (g.drinkingAnim > 0) {
      targetGlassAngle = -0.62 * Math.sin(g.drinkingAnim * Math.PI);
    } else if (g.tippingAnim > 0) {
      targetGlassAngle = 1.15 * Math.sin(g.tippingAnim * Math.PI);
    } else if (Date.now() < state.toastingUntil) {
      targetGlassAngle = 0.2 * Math.sin(now * 0.013);
    }
    g.targetAngle = targetGlassAngle;
    g.angle += (g.targetAngle - g.angle) * 0.16;

    // Encendedor (en la punta izquierda de la mesa)
    const l = state.lighter;
    const holdingLighter = p.dragging && p.dragging.kind === 'lighter';
    if (!holdingLighter) {
      l.x += (l.homeX - l.x) * 0.18;
      l.y += (l.homeY - l.y) * 0.2;
      l.lit = false;
    } else {
      if (now - state.lastBottleEmit > 55) {
        state.lastBottleEmit = now;
        socket.emit('bar:bottleMove', {
          tool: 'lighter',
          nx: l.x / W,
          ny: l.y / H,
          angle: 0,
          pouring: true
        });
      }

      if (l.lit && state.vesselMode === 'viajero' && !state.rimBurned) {
        const flameLocal = worldToGlassLocal(l.x, l.y - 68);
        if (Math.abs(flameLocal.lx) < g.topW * 0.58 && Math.abs(flameLocal.ly + g.height * 0.5) < 26) {
          l.burnProgress += 0.035;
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
            setSubtitle('🔥 ¡Borde del viajero quemado a la perfección! Ya no corta los labios.');
            updateHUD();
          }
        }
      }
    }

    // Gotas de chorro entrando al vaso / copa / caballito
    const currentLiquidFill = Math.min(1, getCurrentDrinkLiquidTotal(g, state.drinkType));
    const usableGlassH = g.height - 14;
    const surfaceLocalY =
      g.height * 0.5 - currentLiquidFill * usableGlassH - (state.drinkType === 'tequila' ? 10 : 6);

    for (let i = state.streamDrops.length - 1; i >= 0; i--) {
      const d = state.streamDrops[i];
      d.vy += 0.36;
      d.x += d.vx;
      d.y += d.vy;

      if (d.visualOnly) {
        if (d.y >= LEDGE_Y) state.streamDrops.splice(i, 1);
        continue;
      }

      let loc = worldToGlassLocal(d.x, d.y);
      const mouthOpenHalfW =
        state.drinkType === 'tequila'
          ? Math.max(20, glassWidthAtLocalY(loc.ly) * 0.54)
          : glassWidthAtLocalY(loc.ly) * 0.47;

      // Si el chorro entró por la boca del vaso, las paredes internas del vidrio lo contienen hasta tocar el líquido
      if (
        !d.enteredMouth &&
        loc.ly >= -g.height * 0.55 &&
        loc.ly <= -g.height * 0.14 &&
        Math.abs(loc.lx) < mouthOpenHalfW
      ) {
        d.enteredMouth = true;
      }
      if (d.enteredMouth && loc.ly < surfaceLocalY) {
        const wallLim = Math.max(10, glassWidthAtLocalY(loc.ly) * 0.43);
        if (Math.abs(loc.lx) > wallLim) {
          const clampedLx = Math.sign(loc.lx) * wallLim;
          const wClamped = glassLocalToWorld(clampedLx, loc.ly);
          d.x = wClamped.wx;
          d.y = wClamped.wy;
          d.vx *= -0.22;
          loc = { lx: clampedLx, ly: loc.ly };
        }
      }

      const catchHalfW =
        state.drinkType === 'tequila'
          ? Math.max(20, glassWidthAtLocalY(loc.ly) * 0.56)
          : glassWidthAtLocalY(loc.ly) * 0.48;

      if (Math.abs(loc.lx) < catchHalfW && loc.ly > -g.height * 0.58 && loc.ly >= surfaceLocalY) {
        const drinkBottles = getActiveBottleKeysForDrink(state.drinkType);
        if (d.kind === 'tequila' && state.drinkType === 'tequila') {
          if (g.tequila < 0.94) g.tequila = Math.min(0.94, g.tequila + 0.0075);
        } else if (state.drinkType === 'gintonic') {
          if (g.gin + g.tonic < 0.96) {
            if (d.kind === 'gin') g.gin += 0.0024;
            else if (d.kind === 'tonic') {
              g.tonic += 0.0024;
              if (state.foamBubbles.length < 52 && Math.random() < 0.6) {
                state.foamBubbles.push({
                  lx: loc.lx + (Math.random() - 0.5) * 20,
                  ly: Math.min(g.height * 0.4, surfaceLocalY + 18 + Math.random() * 40),
                  r: 1.2 + Math.random() * 1.9,
                  speed: 0.65 + Math.random() * 0.9
                });
              }
            }
          }
        } else if (state.drinkType === 'campari') {
          if (g.campari + g.orange < 0.96) {
            if (d.kind === 'campari') g.campari += 0.0024;
            else if (d.kind === 'orange') g.orange += 0.0024;
          }
        } else if (['agua', 'gancia', 'mojito', 'aperol', 'destornillador'].includes(state.drinkType)) {
          if (g.primaryFill + g.mixerFill < 0.96) {
            if (d.kind === drinkBottles[0]) {
              g.primaryFill += state.drinkType === 'agua' ? 0.0028 : 0.0024;
            } else if (drinkBottles[1] && d.kind === drinkBottles[1]) {
              g.mixerFill += 0.0024;
            }
            saveDrinkSlotState(state.drinkType);
            if (
              ['sprite', 'soda', 'prosecco', 'water'].includes(d.kind) &&
              state.foamBubbles.length < 52 &&
              Math.random() < (d.kind === 'water' ? 0.22 : 0.58)
            ) {
              state.foamBubbles.push({
                lx: loc.lx + (Math.random() - 0.5) * 20,
                ly: Math.min(g.height * 0.4, surfaceLocalY + 18 + Math.random() * 40),
                r: 1.1 + Math.random() * 1.8,
                speed: 0.6 + Math.random() * 0.85
              });
            }
          }
        } else if (state.drinkType === 'fernet') {
          const tilted = Math.abs(g.angle) > 0.2;
          if (d.kind === 'fernet') {
            if (g.fernet + g.coca < 0.98) {
              g.fernet += 0.0023;
              g.foam = Math.min(0.12, g.foam + 0.00025);
            } else {
              spawnLedgeDrip(g.x + (Math.random() - 0.5) * 55, 'fernet');
            }
          } else if (d.kind === 'coca') {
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
                setSubtitle('🫧 ¡Uhhh se rebalsó la espuma! Tocá "📐 Inclinar 45°".');
              }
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
        if (Math.random() < 0.22) {
          spawnLedgeDrip(d.x, d.kind === 'coca' ? 'foam' : d.kind);
        }
        state.streamDrops.splice(i, 1);
      }
    }

    // Burbujeo continuo sutil en bebidas gasificadas (Gin Tonic, Gancia+Sprite, Mojito+Soda, Aperol+Prosecco)
    const hasFizzyMixer =
      (state.drinkType === 'gintonic' && g.tonic > 0.08) ||
      (['gancia', 'mojito', 'aperol'].includes(state.drinkType) && g.mixerFill > 0.08);
    if (hasFizzyMixer && state.foamBubbles.length < 36 && Math.random() < 0.25) {
      state.foamBubbles.push({
        lx: (Math.random() - 0.5) * g.bottomW * 0.7,
        ly: g.height * 0.42,
        r: 1.1 + Math.random() * 1.5,
        speed: 0.5 + Math.random() * 0.7
      });
    }

    if (state.drinkType === 'fernet' && g.foam > 0.002 && activePourType !== 'coca') {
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

    for (let i = state.foamBubbles.length - 1; i >= 0; i--) {
      const fb = state.foamBubbles[i];
      fb.ly -= fb.speed;
      fb.lx += Math.sin(fb.ly * 0.15) * 0.25;
      if (fb.ly <= surfaceLocalY) {
        state.foamBubbles.splice(i, 1);
      }
    }

    // ---------- Hielos: mínimo 2 siempre en derretimiento pasivo; derretir TODO tras 2 tragos sin reponer ----------
    let protectedCount = 0;
    const insideCubes = [];
    const usesIceNow = getDrinkMeta(state.drinkType).usesIce;

    for (let i = 0; i < state.iceCubes.length; i++) {
      const c = state.iceCubes[i];
      const isHeld = p.dragging && p.dragging.kind === 'ice' && p.dragging.ref === c;
      if (isHeld) continue;

      if (!c.inGlass) {
        c.vy += 0.45;
        c.x += c.vx;
        c.y += c.vy;
        c.rot += c.vrot;

        if (usesIceNow) {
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
            c.vy = Math.min(4, c.vy * 0.55);

            state.drinksSinceNewIce = 0;
            state.needsMoreIce = false;
            state.meltingAllIce = false;

            sfx.playClink(0.82);
            sloshWaves((Math.random() - 0.5) * 1.5);
            state.syncDirty = true;

            if (!isReducedMotion()) {
              const splashColor = currentLiquidFill > 0.12 ? '#FFC94A' : '#cdeeff';
              for (let s = 0; s < 6; s++) {
                state.sparkles.push({
                  x: c.x + (Math.random() - 0.5) * 18,
                  y: c.y,
                  vx: (Math.random() - 0.5) * 3,
                  vy: -2 - Math.random() * 2.4,
                  life: 1,
                  color: splashColor
                });
              }
            }
            setSubtitle('🧊 ¡Hielo fresco en el vaso!');
            updateHUD();
            insideCubes.push(c);
            protectedCount++;
            continue;
          }
        }

        const floorY = LEDGE_Y - c.size * 0.44;
        if (c.y >= floorY) {
          c.y = floorY;
          if (Math.abs(c.vy) > 2.0) {
            sfx.playClink(0.32);
            c.vy = -c.vy * 0.3;
          } else {
            c.vy = 0;
          }
          c.vx *= 0.94;
          c.vrot = c.vx * 0.03;
          c.alpha -= 0.0024;
          if (c.alpha <= 0.05 || c.x < -30 || c.x > W + 30) {
            state.iceCubes.splice(i, 1);
            i--;
          }
        }
      } else {
        if (state.meltingAllIce) {
          c.size -= 0.55;
          if (c.size < 5) {
            state.iceCubes.splice(i, 1);
            i--;
            state.syncDirty = true;
            updateHUD();
            continue;
          }
          insideCubes.push(c);
        } else {
          if (protectedCount < 2) {
            protectedCount++;
            if (c.size > MIN_PROTECTED_ICE_SIZE) {
              c.size = Math.max(MIN_PROTECTED_ICE_SIZE, c.size - 0.003);
            }
            insideCubes.push(c);
          } else {
            c.size -= 0.0045;
            if (c.size < 6.5) {
              state.iceCubes.splice(i, 1);
              i--;
              state.syncDirty = true;
              updateHUD();
              continue;
            }
            insideCubes.push(c);
          }
        }
      }
    }

    if (state.meltingAllIce && insideCubes.length === 0) {
      state.meltingAllIce = false;
    }

    const activeSurfaceY = g.height * 0.5 - currentLiquidFill * (g.height - 14) - 6;
    const bottomY = g.height * 0.5 - 10;

    insideCubes.forEach((c, idx) => {
      const floatTargetY = activeSurfaceY + c.size * 0.22 + (idx % 2) * 5;
      if (currentLiquidFill > 0.14 && floatTargetY < bottomY - c.size * 0.5) {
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
        c.rot += Math.sin(now * 0.003 + idx) * 0.0035;
      } else {
        const stackFloor = bottomY - c.size * 0.48 - Math.floor(idx / 2) * (c.size * 0.78);
        if (c.relY < stackFloor) {
          c.vy = Math.min(4, c.vy + 0.32);
          c.relY = Math.min(stackFloor, c.relY + c.vy);
        } else {
          c.relY = stackFloor;
          c.vy = 0;
        }
      }

      const maxHalf = Math.max(4, glassWidthAtLocalY(c.relY) * 0.48 - c.size * 0.52);
      c.relX += g.vx * -0.07;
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
          const pushX = (minDist - dist) * 0.28 * (dx >= 0 ? 1 : -1);
          a.relX -= pushX;
          b.relX += pushX;
        }
      }
    }

    g.vx *= 0.8;
    g.vy *= 0.8;

    for (let i = state.ledgeDrips.length - 1; i >= 0; i--) {
      const dr = state.ledgeDrips[i];
      if (dr.len < dr.maxLen) dr.len += 0.35;
      else dr.alpha -= 0.0018;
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

    if (state.syncDirty && now - state.lastSyncEmit > 95) {
      state.lastSyncEmit = now;
      state.syncDirty = false;
      socket.emit('glass:syncSelf', {
        drinkType: state.drinkType,
        vesselMode: state.vesselMode,
        rimBurned: state.rimBurned,
        tilted: wantTilt,
        iceCount: usesIceNow ? insideCubes.length : 0,
        fernet: g.fernet,
        coca: g.coca,
        foam: g.foam,
        mix: g.mix,
        tequila: g.tequila,
        hasSalt: g.hasSalt,
        hasLime: g.hasLime,
        gin: g.gin,
        tonic: g.tonic,
        campari: g.campari,
        orange: g.orange,
        primaryFill: g.primaryFill,
        mixerFill: g.mixerFill,
        hasGarnish: g.hasGarnish,
        bac: state.bac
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
    ctx.roundRect(-half + 3, -half + 3, size * 0.35, size * 0.21, 2.5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fill();

    ctx.restore();
  }

  function drawMaskingTapeLabel(name, isMine, isSmallShot = false, isVip = false) {
    const cleanName = String(name || 'Vaso').slice(0, isSmallShot ? 8 : 10);
    const labelText = `${isVip ? '❤️ ' : ''}${cleanName}${isMine ? ' ✎' : ''}`;

    if (isSmallShot) {
      ctx.save();
      ctx.translate(0, 34);
      ctx.beginPath();
      ctx.roundRect(-27, -7.5, 54, 15, 3);
      ctx.fillStyle = isVip
        ? 'rgba(255, 236, 179, 0.96)'
        : isMine
        ? 'rgba(248, 237, 208, 0.95)'
        : 'rgba(232, 222, 202, 0.84)';
      ctx.fill();
      ctx.fillStyle = '#1f1914';
      ctx.font = '700 10px "Caveat", Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelText, 0, 0);
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.translate(0, 16);
    ctx.rotate(-0.035);
    ctx.beginPath();
    ctx.roundRect(-36, -11, 72, 22, 3);
    ctx.fillStyle = isVip
      ? 'rgba(255, 235, 176, 0.95)'
      : isMine
      ? 'rgba(248, 237, 208, 0.94)'
      : 'rgba(232, 222, 202, 0.82)';
    ctx.fill();
    ctx.strokeStyle = isVip ? 'rgba(184, 134, 28, 0.65)' : 'rgba(80, 60, 35, 0.3)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.fillStyle = '#1f1914';
    ctx.font = '700 13px "Caveat", Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, 0, 0);
    ctx.restore();
  }

  function drawMintSprig(x, y, rot = 0, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);
    [
      { ang: -0.45, len: 13 },
      { ang: 0.35, len: 12 },
      { ang: -0.05, len: 15 }
    ].forEach((lf) => {
      ctx.save();
      ctx.rotate(lf.ang);
      ctx.beginPath();
      ctx.ellipse(0, -lf.len * 0.55, 5.2, lf.len * 0.55, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#2ecc71';
      ctx.fill();
      ctx.strokeStyle = '#1e8449';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
  }

  function drawCucumberWheel(x, y, rot = 0, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
    ctx.fillStyle = '#267339';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#d4f5c7';
    ctx.fill();
    ctx.fillStyle = 'rgba(120, 190, 110, 0.55)';
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 3) {
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * 4.5, Math.sin(a) * 4.5, 2.2, 1.1, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFruitPiece(x, y, rot = 0, scale = 1, fruitKey = 'lime') {
    const fm = FRUIT_META[fruitKey] || FRUIT_META.lime;
    if (fm.hasCucumber) {
      drawCucumberWheel(x - 5 * scale, y, rot * 0.7, scale * 0.9);
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI);
    ctx.closePath();
    ctx.fillStyle = fm.outer;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, 12, 0.06, Math.PI - 0.06);
    ctx.closePath();
    ctx.fillStyle = fm.inner;
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 240, 0.72)';
    ctx.lineWidth = 1;
    [0.7, 1.57, 2.4].forEach((ang) => {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang) * 11, Math.sin(ang) * 11);
      ctx.stroke();
    });

    ctx.restore();

    if (fm.hasMint) {
      drawMintSprig(x + 7 * scale, y - 4 * scale, rot + 0.2, scale * 0.85);
    }
  }

  function drawLimeWedge(x, y, rot = 0, scale = 1, isOrange = false) {
    drawFruitPiece(x, y, rot, scale, isOrange ? 'orange' : 'lime');
  }

  function drawSaltRim(topW, topY) {
    ctx.save();
    ctx.fillStyle = 'rgba(252, 252, 255, 0.96)';
    const half = topW * 0.5;
    for (let sx = -half + 1; sx <= half - 1; sx += 2.6) {
      const jitterY = Math.abs(Math.sin(sx * 2.3)) * 2.4 - 1.0;
      ctx.beginPath();
      ctx.arc(sx, topY + jitterY, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSaltShaker(ss, ownerName = null) {
    ctx.save();
    ctx.translate(ss.x, ss.y - ss.h * 0.5);
    ctx.rotate(ss.angle);

    const topY = -ss.h * 0.5;
    const botY = ss.h * 0.5;

    ctx.beginPath();
    ctx.moveTo(-13, topY + 12);
    ctx.lineTo(13, topY + 12);
    ctx.lineTo(16, botY - 4);
    ctx.quadraticCurveTo(16, botY, 11, botY);
    ctx.lineTo(-11, botY);
    ctx.quadraticCurveTo(-16, botY, -16, botY - 4);
    ctx.closePath();
    ctx.fillStyle = 'rgba(240, 244, 248, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, topY + 12, 13, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = '#aeb6bf';
    ctx.fill();

    ctx.fillStyle = '#333';
    ctx.font = '700 8.5px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SAL', 0, 8);

    ctx.restore();

    if (ownerName) {
      drawOwnerTag(ss.x, ss.y - ss.h - 14, ownerName);
    }
  }

  function drawFruitPlate(fruitKey = 'lime') {
    const fm = FRUIT_META[fruitKey] || FRUIT_META.lime;
    const lp = state.limePlate;
    ctx.save();
    ctx.translate(lp.x, lp.y);

    ctx.beginPath();
    ctx.ellipse(0, -3, 46, 9, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#47423a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    drawFruitPiece(-15, -12, -0.25, 0.9, fruitKey);
    drawFruitPiece(13, -12, 0.22, 0.9, fruitKey);
    drawFruitPiece(0, -19, -0.05, 0.94, fruitKey);

    ctx.fillStyle = fm.inner;
    ctx.font = '700 9.5px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(fm.label, 0, -38);

    ctx.restore();
  }

  function drawOwnerTag(x, y, name) {
    ctx.save();
    ctx.font = '600 10.5px Inter, sans-serif';
    const txt = `🍾 ${name}`;
    const w = ctx.measureText(txt).width + 14;
    ctx.beginPath();
    ctx.roundRect(x - w * 0.5, y - 10, w, 20, 10);
    ctx.fillStyle = 'rgba(224, 177, 94, 0.92)';
    ctx.fill();
    ctx.fillStyle = '#1d1610';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, x, y);
    ctx.restore();
  }

  function fillCocktailLiquidGradient(ctxTarget, drinkType, data, surfaceY, botY) {
    const lGrad = ctxTarget.createLinearGradient(0, surfaceY, 0, botY);
    if (drinkType === 'agua') {
      lGrad.addColorStop(0, 'rgba(220, 248, 255, 0.42)');
      lGrad.addColorStop(0.55, 'rgba(176, 232, 252, 0.5)');
      lGrad.addColorStop(1, 'rgba(135, 208, 245, 0.58)');
      return lGrad;
    }
    if (drinkType === 'gintonic') {
      lGrad.addColorStop(0, 'rgba(218, 246, 255, 0.52)');
      lGrad.addColorStop(0.6, 'rgba(176, 228, 248, 0.62)');
      lGrad.addColorStop(1, 'rgba(130, 204, 238, 0.72)');
      return lGrad;
    }
    if (drinkType === 'gancia') {
      lGrad.addColorStop(0, 'rgba(248, 245, 198, 0.62)');
      lGrad.addColorStop(0.6, 'rgba(232, 218, 138, 0.74)');
      lGrad.addColorStop(1, 'rgba(205, 182, 92, 0.84)');
      return lGrad;
    }
    if (drinkType === 'mojito') {
      lGrad.addColorStop(0, 'rgba(224, 252, 220, 0.56)');
      lGrad.addColorStop(0.6, 'rgba(182, 236, 178, 0.68)');
      lGrad.addColorStop(1, 'rgba(132, 208, 136, 0.78)');
      return lGrad;
    }
    if (drinkType === 'aperol') {
      const parts = getDrinkFillParts(data, 'aperol');
      const total = Math.max(0.001, parts.primary + parts.mixer);
      const apRatio = parts.primary / total;
      if (apRatio < 0.08) {
        lGrad.addColorStop(0, 'rgba(252, 242, 190, 0.68)');
        lGrad.addColorStop(1, 'rgba(235, 212, 132, 0.8)');
      } else {
        lGrad.addColorStop(0, 'rgba(255, 148, 42, 0.86)');
        lGrad.addColorStop(0.55, 'rgba(244, 92, 24, 0.91)');
        lGrad.addColorStop(1, 'rgba(212, 52, 16, 0.95)');
      }
      return lGrad;
    }
    if (drinkType === 'destornillador') {
      lGrad.addColorStop(0, 'rgba(255, 202, 68, 0.88)');
      lGrad.addColorStop(0.6, 'rgba(248, 158, 34, 0.93)');
      lGrad.addColorStop(1, 'rgba(226, 118, 16, 0.96)');
      return lGrad;
    }
    if (drinkType === 'campari') {
      const total = Math.max(0.001, (data.campari || 0) + (data.orange || 0));
      const camRatio = (data.campari || 0) / total;
      if (camRatio > 0.8) {
        lGrad.addColorStop(0, 'rgba(205, 24, 38, 0.9)');
        lGrad.addColorStop(1, 'rgba(132, 10, 22, 0.96)');
      } else {
        lGrad.addColorStop(0, 'rgba(248, 152, 36, 0.9)');
        lGrad.addColorStop(0.55, 'rgba(224, 72, 32, 0.93)');
        lGrad.addColorStop(1, 'rgba(172, 18, 30, 0.97)');
      }
      return lGrad;
    }

    const total = Math.max(0.001, (data.fernet || 0) + (data.coca || 0));
    const fRatio = (data.fernet || 0) / total;
    if (fRatio > 0.85) {
      lGrad.addColorStop(0, 'rgba(54, 24, 10, 0.92)');
      lGrad.addColorStop(0.5, 'rgba(26, 11, 5, 0.96)');
      lGrad.addColorStop(1, 'rgba(14, 6, 3, 0.98)');
    } else {
      const mix = data.mix ?? 0.3;
      const topR = Math.round(98 - fRatio * 48 * mix);
      const topG = Math.round(42 - fRatio * 20 * mix);
      const topB = Math.round(16 - fRatio * 8 * mix);
      lGrad.addColorStop(0, `rgba(${topR}, ${topG}, ${topB}, 0.88)`);
      lGrad.addColorStop(0.55, 'rgba(42, 17, 7, 0.94)');
      lGrad.addColorStop(1, 'rgba(18, 7, 3, 0.98)');
    }
    return lGrad;
  }

  function drawPeerGlass(peer, now) {
    const pDrink = peer.drinkType || 'fernet';
    const isTequila = pDrink === 'tequila';
    const metrics = getActiveVesselMetrics(pDrink);
    const scale = 0.86;
    const h = metrics.height;
    const topW = metrics.topW;
    const botW = metrics.bottomW;
    const topY = -h * 0.5;
    const botY = h * 0.5;
    const isToasting = Date.now() < (peer.toastingUntil || 0);
    const liftY = isToasting ? -14 - Math.sin(now * 0.014) * 3 : 0;

    ctx.save();
    ctx.globalAlpha = 0.86;
    ctx.translate(peer.x, peer.y + liftY);
    ctx.scale(scale, scale);

    ctx.beginPath();
    ctx.ellipse(0, 3, botW * 0.56, isTequila ? 4 : 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fill();

    ctx.save();
    ctx.translate(0, -h * 0.5);
    const angle = isToasting ? 0.18 * Math.sin(now * 0.013) : peer.tilted ? 0.42 : 0;
    ctx.rotate(angle);

    const tracePeer = () => {
      ctx.beginPath();
      if (pDrink === 'fernet' && peer.vesselMode === 'viajero') {
        ctx.moveTo(-topW * 0.5, topY);
        ctx.bezierCurveTo(-topW * 0.52, -15, -botW * 0.55, 20, -botW * 0.5, botY - 10);
        ctx.quadraticCurveTo(0, botY + 3, botW * 0.5, botY - 10);
        ctx.bezierCurveTo(botW * 0.55, 20, topW * 0.52, -15, topW * 0.5, topY);
      } else {
        const cr = isTequila ? 4 : pDrink === 'gintonic' || pDrink === 'aperol' ? 14 : 7;
        ctx.moveTo(-topW * 0.5, topY);
        ctx.lineTo(-botW * 0.5, botY - cr);
        ctx.quadraticCurveTo(-botW * 0.5, botY, -botW * 0.5 + cr, botY);
        ctx.lineTo(botW * 0.5 - cr, botY);
        ctx.quadraticCurveTo(botW * 0.5, botY, botW * 0.5, botY - cr);
        ctx.lineTo(topW * 0.5, topY);
      }
    };

    ctx.save();
    tracePeer();
    ctx.closePath();
    ctx.clip();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(-topW, topY, topW * 2, h + 8);

    if (isTequila) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.fillRect(-topW, botY - 10, topW * 2, 11);

      const teqFill = Math.min(1, peer.tequila || 0);
      if (teqFill > 0.01) {
        const usable = h - 14;
        const sy = botY - 10 - teqFill * usable;
        const tGrad = ctx.createLinearGradient(0, sy, 0, botY - 10);
        tGrad.addColorStop(0, 'rgba(244, 214, 128, 0.86)');
        tGrad.addColorStop(1, 'rgba(216, 168, 68, 0.94)');
        ctx.fillStyle = tGrad;
        ctx.fillRect(-topW * 0.6, sy, topW * 1.2, botY - 10 - sy);
      }
    } else {
      const totalFill = Math.min(1, getCurrentDrinkLiquidTotal(peer, pDrink));
      const usableH = h - 12;
      const surfaceY = botY - totalFill * usableH - 6;

      for (let i = 0; i < (peer.iceCount || 0); i++) {
        const cx = (i % 2 === 0 ? -1 : 1) * (12 + (i % 3) * 3);
        const stackY = botY - 16 - Math.floor(i / 2) * 16;
        const floatY = surfaceY + 12 + Math.floor(i / 2) * 7;
        drawRoundedCube(cx, totalFill > 0.14 ? Math.min(stackY, floatY) : stackY, 19, i % 2 ? -0.16 : 0.15, 0.88);
      }

      if (totalFill > 0.005) {
        ctx.fillStyle = fillCocktailLiquidGradient(ctx, pDrink, peer, surfaceY, botY);
        ctx.fillRect(-topW * 0.6, surfaceY, topW * 1.2, botY - surfaceY + 10);
      }

      if (pDrink === 'fernet' && (peer.foam || 0) > 0.005 && totalFill > 0.01) {
        const foamPx = peer.foam * usableH;
        ctx.fillStyle = '#dfc196';
        ctx.fillRect(-topW * 0.56, surfaceY - foamPx, topW * 1.12, foamPx + 2);
      }
    }
    ctx.restore();

    tracePeer();
    ctx.strokeStyle = peer.isVip ? 'rgba(255, 224, 140, 0.48)' : 'rgba(255, 250, 240, 0.3)';
    ctx.lineWidth = isTequila ? 1.8 : 2;
    ctx.stroke();

    const peerFruit = getDrinkFruitMeta(pDrink);
    const peerHasFruit = Boolean(peer.hasGarnish || peer.hasLime);
    if (isTequila && peer.hasSalt) drawSaltRim(topW, topY);
    if (isTequila && peerHasFruit) drawFruitPiece(-topW * 0.48, topY - 1, -0.5, 0.56, 'lime');
    else if (!isTequila && peerFruit && peerHasFruit) {
      drawFruitPiece(topW * 0.44, topY + 2, 0.4, 0.68, peerFruit.key);
    }

    drawMaskingTapeLabel(peer.name, false, isTequila, Boolean(peer.isVip));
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

    if (!ib.grabbedOnce || state.needsMoreIce) {
      ctx.fillStyle = 'rgba(217, 119, 87, 0.98)';
      ctx.font = '600 11px Inter, sans-serif';
      ctx.fillText(state.needsMoreIce ? '↓ ¡Poné hielo!' : '↓ Arrastrá', 0, -76);
    }

    ctx.restore();
  }

  function drawLighter(x, y, lit, ownerName = null) {
    ctx.save();
    ctx.translate(x, y);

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

    if (lit) {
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
    } else if (!ownerName && !state.rimBurned) {
      ctx.fillStyle = '#9ecaff';
      ctx.font = '600 9.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🔥 Quemar', 2, -64);
    }

    ctx.restore();

    if (ownerName) {
      drawOwnerTag(x, y - 84, ownerName);
    }
  }

  function traceVesselPath(g) {
    const topHalf = g.topW * 0.5;
    const botHalf = g.bottomW * 0.5;
    const topY = -g.height * 0.5;
    const botY = g.height * 0.5;
    const isTequila = state.drinkType === 'tequila';

    ctx.beginPath();
    if (isTequila || state.drinkType !== 'fernet' || state.vesselMode === 'glass') {
      const cr =
        isTequila ? 4 : state.drinkType === 'gintonic' || state.drinkType === 'aperol' ? 15 : 7;
      ctx.moveTo(-topHalf, topY);
      ctx.lineTo(-botHalf, botY - cr);
      ctx.quadraticCurveTo(-botHalf, botY, -botHalf + cr, botY);
      ctx.lineTo(botHalf - cr, botY);
      ctx.quadraticCurveTo(botHalf, botY, botHalf, botY - cr);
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
    const isTequila = state.drinkType === 'tequila';
    const isFernet = state.drinkType === 'fernet';
    const isToasting = Date.now() < state.toastingUntil;
    const liftY = isToasting ? -14 - Math.sin(now * 0.014) * 3 : 0;

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(g.x, g.y + 2.5, g.bottomW * 0.56, isTequila ? 4.5 : 6.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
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
      isFernet && state.vesselMode === 'viajero'
        ? 'rgba(195, 232, 245, 0.08)'
        : 'rgba(255, 255, 255, 0.07)';
    ctx.fillRect(-g.topW, topY, g.topW * 2, g.height + 10);

    if (isTequila) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(-g.topW, botY - 10, g.topW * 2, 11);

      if (g.tequila > 0.005) {
        const usableH = g.height - 14;
        const surfaceY = botY - 10 - g.tequila * usableH;
        const cols = state.waveCols;
        ctx.beginPath();
        const leftX = -g.topW * 0.6;
        const rightX = g.topW * 0.6;
        for (let i = 0; i < cols.length; i++) {
          const px = leftX + ((rightX - leftX) * i) / (cols.length - 1);
          const py = surfaceY + cols[i] * 0.32;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.lineTo(rightX, botY - 9);
        ctx.lineTo(leftX, botY - 9);
        ctx.closePath();

        const tGrad = ctx.createLinearGradient(0, surfaceY, 0, botY - 9);
        tGrad.addColorStop(0, 'rgba(248, 224, 146, 0.88)');
        tGrad.addColorStop(0.6, 'rgba(228, 184, 82, 0.94)');
        tGrad.addColorStop(1, 'rgba(196, 144, 48, 0.98)');
        ctx.fillStyle = tGrad;
        ctx.fill();
      }
    } else {
      if (isFernet) {
        g.foamRings.forEach((lvl) => {
          const ry = botY - lvl * (g.height - 14) - 6;
          ctx.beginPath();
          ctx.moveTo(-g.topW, ry);
          ctx.quadraticCurveTo(0, ry + 4, g.topW, ry - 1);
          ctx.strokeStyle = 'rgba(232, 208, 172, 0.28)';
          ctx.lineWidth = 3;
          ctx.stroke();
        });
      }

      const totalFill = Math.min(1.02, getCurrentDrinkLiquidTotal(g, state.drinkType));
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

        ctx.fillStyle = fillCocktailLiquidGradient(ctx, state.drinkType, g, surfaceY, botY);
        ctx.fill();

        // Fruta / menta / pepino sumergido dentro del trago cuando el jugador agregó guarnición
        const myFruit = getDrinkFruitMeta(state.drinkType);
        if (myFruit && g.hasGarnish && totalFill > 0.24) {
          drawFruitPiece(
            12,
            Math.min(botY - 26, surfaceY + 24),
            0.32 + Math.sin(now * 0.002) * 0.08,
            0.84,
            myFruit.key
          );
        }

        ctx.fillStyle = ['gintonic', 'agua', 'gancia', 'mojito', 'aperol'].includes(state.drinkType)
          ? 'rgba(235, 252, 255, 0.68)'
          : 'rgba(245, 215, 175, 0.42)';
        state.foamBubbles.forEach((fb) => {
          ctx.beginPath();
          ctx.arc(fb.lx, fb.ly, fb.r, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      if (isFernet && g.foam > 0.004 && totalFill > 0.01) {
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
    }

    ctx.restore();

    traceVesselPath(g);
    ctx.lineWidth = isFernet && state.vesselMode === 'viajero' ? 1.8 : isTequila ? 2.0 : 2.4;
    ctx.strokeStyle =
      isFernet && state.vesselMode === 'viajero'
        ? 'rgba(190, 232, 250, 0.52)'
        : state.isVip
        ? 'rgba(255, 232, 168, 0.65)'
        : 'rgba(255, 252, 244, 0.54)';
    ctx.stroke();

    if (!isTequila && (!isFernet || state.vesselMode === 'glass')) {
      ctx.beginPath();
      ctx.roundRect(-g.bottomW * 0.47, botY - 8, g.bottomW * 0.94, 7, 3);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.fill();
    } else if (isFernet && state.vesselMode === 'viajero') {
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
    ctx.moveTo(-g.topW * 0.36, topY + (isTequila ? 6 : 10));
    ctx.lineTo(-g.bottomW * 0.34, botY - (isTequila ? 11 : 14));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = isTequila ? 2.0 : 3.4;
    ctx.lineCap = 'round';
    ctx.stroke();

    const activeFruit = getDrinkFruitMeta(state.drinkType);
    const squeezeScale = 1 - Math.sin(g.limeBiteAnim * Math.PI) * 0.26;
    if (isTequila && g.hasSalt) drawSaltRim(g.topW, topY);
    if (isTequila && (g.hasLime || g.hasGarnish)) {
      drawFruitPiece(-g.topW * 0.48, topY - 1, -0.5, 0.58 * squeezeScale, 'lime');
    } else if (!isTequila && activeFruit && g.hasGarnish) {
      drawFruitPiece(g.topW * 0.45, topY + 2, 0.42, 0.74 * squeezeScale, activeFruit.key);
    }

    drawMaskingTapeLabel(state.myName, true, isTequila, state.isVip);

    const holdingBottle = state.pointer.dragging && state.pointer.dragging.kind === 'bottle';
    if (!isTequila && holdingBottle) {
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

  function drawStyledBottle(b, theme, ownerName = null) {
    const pivotX = b.x;
    const pivotY = b.y - b.h * 0.52;
    const isHeld =
      Boolean(ownerName) ||
      (state.pointer.dragging &&
        state.pointer.dragging.kind === 'bottle' &&
        state.pointer.dragging.ref === b);

    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(b.angle);

    const botY = b.h * 0.52;
    const topY = -b.h * 0.52;

    ctx.beginPath();
    ctx.moveTo(-7.5, topY);
    ctx.lineTo(7.5, topY);
    ctx.lineTo(9, topY + 34);
    ctx.bezierCurveTo(12, topY + 48, 23, topY + 56, 23, topY + 74);
    ctx.lineTo(23, botY - 6);
    ctx.quadraticCurveTo(23, botY, 17, botY);
    ctx.lineTo(-17, botY);
    ctx.quadraticCurveTo(-23, botY, -23, botY - 6);
    ctx.lineTo(-23, topY + 74);
    ctx.bezierCurveTo(-23, topY + 56, -12, topY + 48, -9, topY + 34);
    ctx.closePath();

    const grad = ctx.createLinearGradient(-23, 0, 23, 0);
    grad.addColorStop(0, theme.c0);
    grad.addColorStop(0.45, theme.c1);
    grad.addColorStop(1, theme.c2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.stroke();

    if (!isHeld) {
      ctx.fillStyle = theme.cap;
      ctx.beginPath();
      ctx.roundRect(-8, topY - 3, 16, 11, 2.5);
      ctx.fill();
    }

    ctx.beginPath();
    ctx.roundRect(-18.5, topY + 72, 37, 50, 4);
    ctx.fillStyle = theme.labelBg;
    ctx.fill();
    ctx.strokeStyle = theme.labelBorder;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = theme.titleColor;
    ctx.font = '800 8px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(theme.title, 0, topY + 95);
    ctx.fillStyle = theme.subColor;
    ctx.font = '700 6.5px Inter, sans-serif';
    ctx.fillText(theme.sub, 0, topY + 108);

    ctx.restore();

    if (ownerName) {
      drawOwnerTag(b.x, b.y - b.h - 14, ownerName);
    }
  }

  const VIP_BOTTLE_THEMES = {
    water: {
      c0: 'rgba(175, 226, 250, 0.62)',
      c1: 'rgba(232, 250, 255, 0.82)',
      c2: 'rgba(146, 206, 238, 0.68)',
      cap: '#2980b9',
      labelBg: '#e8f7ff',
      labelBorder: '#3498db',
      title: 'AGUA',
      sub: 'MINERAL',
      titleColor: '#0f4c75',
      subColor: '#2980b9'
    },
    gancia: {
      c0: 'rgba(24, 68, 34, 0.92)',
      c1: 'rgba(46, 118, 58, 0.94)',
      c2: 'rgba(18, 52, 26, 0.94)',
      cap: '#d4af37',
      labelBg: '#fdf8e8',
      labelBorder: '#c0392b',
      title: 'GANCIA',
      sub: 'AMERICANO',
      titleColor: '#a92219',
      subColor: '#2c5e3b'
    },
    sprite: {
      c0: 'rgba(16, 118, 56, 0.88)',
      c1: 'rgba(42, 184, 92, 0.92)',
      c2: 'rgba(12, 96, 44, 0.9)',
      cap: '#f1c40f',
      labelBg: '#0b8a42',
      labelBorder: '#f1c40f',
      title: 'SPRITE',
      sub: 'LIMA LIMÓN',
      titleColor: '#ffffff',
      subColor: '#ffeaa7'
    },
    gin: {
      c0: 'rgba(18, 88, 138, 0.9)',
      c1: 'rgba(56, 168, 224, 0.92)',
      c2: 'rgba(14, 68, 112, 0.92)',
      cap: '#d9dfe6',
      labelBg: '#f4f9fc',
      labelBorder: '#2980b9',
      title: 'GIN',
      sub: 'BOTÁNICO',
      titleColor: '#134b70',
      subColor: '#2980b9'
    },
    tonic: {
      c0: 'rgba(195, 225, 232, 0.55)',
      c1: 'rgba(235, 250, 255, 0.72)',
      c2: 'rgba(170, 206, 218, 0.6)',
      cap: '#e5b82e',
      labelBg: '#f8d24a',
      labelBorder: '#b88e14',
      title: 'TÓNICA',
      sub: 'INDIAN',
      titleColor: '#1e1c16',
      subColor: '#5c4708'
    },
    campari: {
      c0: 'rgba(130, 8, 20, 0.94)',
      c1: 'rgba(214, 24, 40, 0.95)',
      c2: 'rgba(104, 6, 15, 0.95)',
      cap: '#c59b38',
      labelBg: '#f7f1e1',
      labelBorder: '#a81c28',
      title: 'CAMPARI',
      sub: 'MILANO',
      titleColor: '#9e111e',
      subColor: '#243b55'
    },
    orange: {
      c0: 'rgba(214, 108, 14, 0.92)',
      c1: 'rgba(255, 168, 42, 0.95)',
      c2: 'rgba(196, 92, 10, 0.92)',
      cap: '#2e8b3c',
      labelBg: '#fff6e3',
      labelBorder: '#e67e22',
      title: 'NARANJA',
      sub: 'EXPRIMIDO',
      titleColor: '#c95908',
      subColor: '#2e7d32'
    },
    rum: {
      c0: 'rgba(210, 222, 228, 0.65)',
      c1: 'rgba(246, 252, 255, 0.82)',
      c2: 'rgba(186, 202, 212, 0.68)',
      cap: '#b03a2e',
      labelBg: '#fffaf0',
      labelBorder: '#c0392b',
      title: 'RON',
      sub: 'HABANA',
      titleColor: '#8e1b12',
      subColor: '#b7950b'
    },
    soda: {
      c0: 'rgba(42, 128, 198, 0.72)',
      c1: 'rgba(116, 196, 248, 0.84)',
      c2: 'rgba(28, 104, 172, 0.76)',
      cap: '#ecf0f1',
      labelBg: '#eef8ff',
      labelBorder: '#2980b9',
      title: 'SODA',
      sub: 'SIFÓN',
      titleColor: '#154360',
      subColor: '#2980b9'
    },
    aperol: {
      c0: 'rgba(204, 62, 12, 0.93)',
      c1: 'rgba(255, 112, 32, 0.96)',
      c2: 'rgba(182, 48, 8, 0.94)',
      cap: '#1f3a60',
      labelBg: '#fff7eb',
      labelBorder: '#e65100',
      title: 'APEROL',
      sub: '1919',
      titleColor: '#d84315',
      subColor: '#1f3a60'
    },
    prosecco: {
      c0: 'rgba(20, 52, 28, 0.94)',
      c1: 'rgba(42, 92, 50, 0.95)',
      c2: 'rgba(14, 38, 20, 0.95)',
      cap: '#d4af37',
      labelBg: '#f9f3e3',
      labelBorder: '#c5a03f',
      title: 'PROSECCO',
      sub: 'SPUMANTE',
      titleColor: '#2c2416',
      subColor: '#9a7b2c'
    },
    vodka: {
      c0: 'rgba(205, 224, 238, 0.62)',
      c1: 'rgba(244, 250, 255, 0.84)',
      c2: 'rgba(182, 206, 226, 0.66)',
      cap: '#1b4f72',
      labelBg: '#f4f9ff',
      labelBorder: '#2e86c1',
      title: 'VODKA',
      sub: 'HELADO',
      titleColor: '#154360',
      subColor: '#2e86c1'
    }
  };

  function drawFernetBottle(b, ownerName = null) {
    const pivotX = b.x;
    const pivotY = b.y - b.h * 0.52;
    const isHeld =
      Boolean(ownerName) ||
      (state.pointer.dragging &&
        state.pointer.dragging.kind === 'bottle' &&
        state.pointer.dragging.ref === b);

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

    ctx.restore();

    if (ownerName) {
      drawOwnerTag(b.x, b.y - b.h - 14, ownerName);
    }
  }

  function drawCocaBottle(b, ownerName = null) {
    const pivotX = b.x;
    const pivotY = b.y - b.h * 0.52;
    const isHeld =
      Boolean(ownerName) ||
      (state.pointer.dragging &&
        state.pointer.dragging.kind === 'bottle' &&
        state.pointer.dragging.ref === b);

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
    ctx.fillStyle = '#d82c20';
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic 700 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Coca', 0, topY + 93);

    ctx.restore();

    if (ownerName) {
      drawOwnerTag(b.x, b.y - b.h - 14, ownerName);
    }
  }

  function drawTequilaBottle(b, ownerName = null) {
    const pivotX = b.x;
    const pivotY = b.y - b.h * 0.52;
    const isHeld =
      Boolean(ownerName) ||
      (state.pointer.dragging &&
        state.pointer.dragging.kind === 'bottle' &&
        state.pointer.dragging.ref === b);

    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(b.angle);

    const botY = b.h * 0.52;
    const topY = -b.h * 0.52;

    ctx.beginPath();
    ctx.moveTo(-8, topY + 4);
    ctx.lineTo(8, topY + 4);
    ctx.lineTo(9, topY + 34);
    ctx.lineTo(24, topY + 50);
    ctx.lineTo(22, botY - 6);
    ctx.quadraticCurveTo(22, botY, 16, botY);
    ctx.lineTo(-16, botY);
    ctx.quadraticCurveTo(-22, botY, -22, botY - 6);
    ctx.lineTo(-24, topY + 50);
    ctx.lineTo(-9, topY + 34);
    ctx.closePath();

    const tGrad = ctx.createLinearGradient(-24, 0, 24, 0);
    tGrad.addColorStop(0, 'rgba(195, 146, 56, 0.85)');
    tGrad.addColorStop(0.5, 'rgba(244, 212, 124, 0.92)');
    tGrad.addColorStop(1, 'rgba(176, 126, 42, 0.88)');
    ctx.fillStyle = tGrad;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 250, 230, 0.42)';
    ctx.stroke();

    if (!isHeld) {
      ctx.fillStyle = '#8b5a2b';
      ctx.beginPath();
      ctx.roundRect(-10, topY - 7, 20, 12, 3);
      ctx.fill();
    }

    ctx.beginPath();
    ctx.roundRect(-18, topY + 66, 36, 54, 4);
    ctx.fillStyle = '#f6eedb';
    ctx.fill();
    ctx.strokeStyle = '#3b7a6b';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#265c4f';
    ctx.font = '800 7.5px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TEQUILA', 0, topY + 90);
    ctx.fillStyle = '#8a5a1e';
    ctx.font = '700 6.5px Inter, sans-serif';
    ctx.fillText('AGAVE', 0, topY + 102);

    ctx.restore();

    if (ownerName) {
      drawOwnerTag(b.x, b.y - b.h - 14, ownerName);
    }
  }

  function drawAnyBottleByKey(key, obj, ownerName = null) {
    if (key === 'fernet') drawFernetBottle(obj, ownerName);
    else if (key === 'coca') drawCocaBottle(obj, ownerName);
    else if (key === 'tequila') drawTequilaBottle(obj, ownerName);
    else if (VIP_BOTTLE_THEMES[key]) drawStyledBottle(obj, VIP_BOTTLE_THEMES[key], ownerName);
  }

  const STREAM_COLORS = {
    water: 'rgba(204, 242, 255, 0.85)',
    tequila: '#e8c468',
    fernet: '#3a1808',
    coca: '#65210e',
    gancia: 'rgba(240, 224, 150, 0.88)',
    sprite: 'rgba(232, 255, 242, 0.85)',
    gin: 'rgba(195, 240, 255, 0.85)',
    tonic: 'rgba(235, 252, 255, 0.85)',
    campari: '#cf192b',
    orange: '#ffa424',
    rum: 'rgba(238, 248, 252, 0.86)',
    soda: 'rgba(212, 246, 255, 0.86)',
    aperol: '#ff5e1a',
    prosecco: 'rgba(250, 232, 162, 0.88)',
    vodka: 'rgba(228, 244, 255, 0.86)'
  };

  function drawStreamsAndDrips() {
    state.streamDrops.forEach((d) => {
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fillStyle = STREAM_COLORS[d.kind] || '#65210e';
      ctx.fill();
    });

    state.saltGrains.forEach((sg) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sg.x, sg.y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    });

    state.ledgeDrips.forEach((dr) => {
      ctx.save();
      ctx.globalAlpha = dr.alpha;
      ctx.fillStyle =
        dr.kind === 'foam'
          ? '#ead3b0'
          : dr.kind === 'campari'
          ? 'rgba(195, 24, 40, 0.82)'
          : dr.kind === 'orange'
          ? 'rgba(245, 158, 36, 0.85)'
          : 'rgba(54, 22, 8, 0.85)';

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

  // Guía visual táctil lateral: el dedo agarra desde la izquierda o derecha del elemento sin taparlo nunca
  function drawTouchGrabGuide() {
    const p = state.pointer;
    if (!p.isTouch || !p.dragging) return;
    const d = p.dragging;
    let centerX = d.ref.x;
    let centerY = d.ref.y;
    let edgeR = 14;
    if (d.kind === 'bottle') {
      centerY = d.ref.y - d.ref.h * 0.52;
      edgeR = 22;
    } else if (d.kind === 'salt') {
      centerY = d.ref.y - 30;
      edgeR = 16;
    } else if (d.kind === 'lighter') {
      centerY = d.ref.y - 26;
      edgeR = 12;
    } else if (d.kind === 'glass') {
      centerY = d.ref.y - d.ref.height * 0.46;
      edgeR = Math.max(18, d.ref.topW * 0.42);
    }

    const dx = p.x - centerX;
    const dy = p.y - centerY;
    const dist = Math.hypot(dx, dy);
    if (dist < edgeR + 14) return;

    const ux = dx / dist;
    const uy = dy / dist;
    const anchorX = centerX + ux * edgeR;
    const anchorY = centerY + uy * edgeR;
    const ringEdgeX = p.x - ux * 13;
    const ringEdgeY = p.y - uy * 13;

    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([3, 4]);
    ctx.moveTo(ringEdgeX, ringEdgeY);
    ctx.lineTo(anchorX, anchorY);
    ctx.strokeStyle = 'rgba(246, 214, 152, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(246, 214, 152, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(anchorX, anchorY, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 226, 168, 0.85)';
    ctx.fill();
    ctx.restore();
  }

  // Guirnalda de luces cálidas de patio nocturno (decoración de cielo DETRÁS de todos los objetos)
  function drawPatioGarland(now) {
    const reduced = isReducedMotion();
    const swayY = reduced ? 0 : Math.sin(now * 0.0016) * 2.2;
    const sag = isMobileStage ? 18 : 24;
    const yEnds = 6;
    const bulbCount = isMobileStage ? 7 : 12;
    const palette = ['#FFD166', '#F4F6FB', '#FF3366', '#FFD166', '#2EC4B6', '#F4F6FB'];

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, yEnds);
    ctx.quadraticCurveTo(W * 0.5, yEnds + sag + swayY, W, yEnds + 2);
    ctx.strokeStyle = 'rgba(255, 248, 234, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    for (let i = 1; i <= bulbCount; i++) {
      const t = i / (bulbCount + 1);
      const bx = W * t;
      const curveY =
        (1 - t) * (1 - t) * yEnds +
        2 * (1 - t) * t * (yEnds + sag + swayY) +
        t * t * (yEnds + 2);
      const by = curveY + 4;
      const col = palette[(i - 1) % palette.length];
      const pulse = reduced ? 0.85 : 0.72 + 0.24 * Math.sin(now * 0.003 + i * 1.1);

      ctx.beginPath();
      ctx.moveTo(bx, curveY);
      ctx.lineTo(bx, by - 2);
      ctx.strokeStyle = 'rgba(255, 248, 234, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.save();
      ctx.globalAlpha = 0.24 * pulse;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(bx, by + 1, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = 0.94;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(bx, by + 1, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawSceneContents(now) {
    // En celular dibujamos una repisa superior del bar (SHELF_Y) para botellas, hielera y frutas,
    // dejando toda la mesa frontal despejada y con objetos al doble de escala visual.
    if (isMobileStage) {
      const shelfGrad = ctx.createLinearGradient(0, SHELF_Y - 12, 0, TABLE_TOP_Y);
      shelfGrad.addColorStop(0, 'rgba(58, 39, 26, 0.65)');
      shelfGrad.addColorStop(0.65, 'rgba(34, 22, 15, 0.92)');
      shelfGrad.addColorStop(1, 'rgba(18, 12, 8, 0.96)');
      ctx.fillStyle = shelfGrad;
      ctx.fillRect(0, SHELF_Y - 12, W, TABLE_TOP_Y - (SHELF_Y - 12));

      ctx.beginPath();
      ctx.moveTo(0, SHELF_Y + 2);
      ctx.lineTo(W, SHELF_Y + 2);
      ctx.strokeStyle = 'rgba(224, 177, 94, 0.24)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Superficie amplia de madera cálida de la mesa del bar para apoyar y mover vasos libremente
    const woodGrad = ctx.createLinearGradient(0, TABLE_TOP_Y, 0, H);
    woodGrad.addColorStop(0, 'rgba(42, 28, 19, 0.56)');
    woodGrad.addColorStop(0.55, 'rgba(54, 35, 23, 0.8)');
    woodGrad.addColorStop(0.88, 'rgba(38, 24, 16, 0.93)');
    woodGrad.addColorStop(1, 'rgba(24, 15, 10, 0.98)');
    ctx.fillStyle = woodGrad;
    ctx.fillRect(0, TABLE_TOP_Y, W, H - TABLE_TOP_Y);

    // Borde superior sutil de la barra de madera
    ctx.beginPath();
    ctx.moveTo(0, TABLE_TOP_Y);
    ctx.lineTo(W, TABLE_TOP_Y);
    ctx.strokeStyle = 'rgba(224, 177, 94, 0.18)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const shadowGrad = ctx.createLinearGradient(0, LEDGE_Y - 5, 0, LEDGE_Y + 7);
    shadowGrad.addColorStop(0, 'rgba(0,0,0,0)');
    shadowGrad.addColorStop(0.5, 'rgba(0,0,0,0.32)');
    shadowGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = shadowGrad;
    ctx.fillRect(14, LEDGE_Y - 5, W - 28, 12);

    const meta = getDrinkMeta(state.drinkType);
    const fruitMeta = getDrinkFruitMeta(state.drinkType);

    if (meta.usesIce) {
      drawIceBucket();
      if (state.drinkType === 'fernet' && state.vesselMode === 'viajero') {
        drawLighter(state.lighter.x, state.lighter.y, state.lighter.lit);
      }
    }
    if (state.drinkType === 'tequila') {
      drawSaltShaker(state.saltShaker);
    }
    if (fruitMeta) {
      drawFruitPlate(fruitMeta.key);
    }

    const activeBottleKeys = getActiveBottleKeysForDrink(state.drinkType);
    const heldBottle =
      state.pointer.dragging && state.pointer.dragging.kind === 'bottle'
        ? state.pointer.dragging.ref.id
        : null;

    // En celular las botellas en reposo están en la repisa trasera (detrás de los vasos de la mesa)
    if (isMobileStage) {
      activeBottleKeys.forEach((k) => {
        if (k !== heldBottle) drawAnyBottleByKey(k, state.bottles[k]);
      });
    }

    const sortedPeers = Array.from(state.peers.values()).sort((a, b) => a.y - b.y);
    sortedPeers.forEach((peer) => drawPeerGlass(peer, now));

    for (const rb of state.remoteBottles.values()) {
      if (!TOOL_HOMES[rb.tool]) continue;
      ctx.save();
      ctx.globalAlpha = 0.88;
      const tempObj = {
        x: rb.x,
        y: rb.y,
        w: TOOL_HOMES[rb.tool].w,
        h: TOOL_HOMES[rb.tool].h,
        angle: rb.angle
      };
      if (rb.tool === 'salt') drawSaltShaker(tempObj, rb.actorName);
      else if (rb.tool === 'lighter') drawLighter(rb.x, rb.y, rb.pouring, rb.actorName);
      else drawAnyBottleByKey(rb.tool, tempObj, rb.actorName);
      ctx.restore();
    }

    drawGlassAndContents(now);
    drawStreamsAndDrips();

    state.iceCubes.forEach((c) => {
      if (!c.inGlass) {
        const isTouchHeldIce =
          state.pointer.isTouch &&
          state.pointer.dragging &&
          state.pointer.dragging.kind === 'ice' &&
          state.pointer.dragging.ref === c;
        drawRoundedCube(c.x, c.y, isTouchHeldIce ? c.size * 1.24 : c.size, c.rot, c.alpha);
      }
    });

    state.looseLimes.forEach((lw) => {
      const isTouchHeldFruit =
        state.pointer.isTouch &&
        state.pointer.dragging &&
        state.pointer.dragging.kind === 'lime' &&
        state.pointer.dragging.ref === lw;
      drawFruitPiece(
        lw.x,
        lw.y,
        lw.rot,
        isTouchHeldFruit ? 1.04 : 0.78,
        lw.fruitKey || (fruitMeta ? fruitMeta.key : 'lime')
      );
    });

    if (isMobileStage) {
      if (heldBottle && activeBottleKeys.includes(heldBottle)) {
        drawAnyBottleByKey(heldBottle, state.bottles[heldBottle]);
      }
    } else {
      activeBottleKeys
        .slice()
        .sort((a, b) => (a === heldBottle ? 1 : b === heldBottle ? -1 : 0))
        .forEach((k) => drawAnyBottleByKey(k, state.bottles[k]));
    }

    drawTouchGrabGuide();
  }

  function renderStage(now) {
    ctx.clearRect(0, 0, W, H);
    drawSceneContents(now);

    // Visión doble sutil en el escenario cuando el alcohol en sangre supera 1.35 g/L
    if (state.bac >= 1.35) {
      const ghostFactor = Math.min(1, (state.bac - 1.35) / 1.4);
      const offsetX = Math.sin(now * 0.0028) * (9 * ghostFactor);
      const offsetY = Math.cos(now * 0.0022) * (3.5 * ghostFactor);
      ctx.save();
      ctx.globalAlpha = 0.16 * ghostFactor;
      ctx.translate(offsetX, offsetY);
      drawGlassAndContents(now);
      ctx.restore();
    }
  }

  // ---------- Fondo Ambiente: Burbujas Nocturnas + Fuegos Artificiales a las 00:00 ----------
  const embers = [];
  const fireworks = [];
  let lastFireworkLaunchMs = 0;

  function resizeAmbient() {
    ambientCanvas.width = window.innerWidth;
    ambientCanvas.height = window.innerHeight;
  }
  resizeAmbient();
  window.addEventListener('resize', resizeAmbient);

  for (let i = 0; i < 36; i++) {
    embers.push({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 1.2 + Math.random() * 2.4,
      vx: (Math.random() - 0.5) * 0.26,
      vy: -0.16 - Math.random() * 0.36,
      phase: Math.random() * Math.PI * 2,
      tint: i % 5 === 0 ? '#2EC4B6' : i % 4 === 0 ? '#FF3366' : '#FFD166'
    });
  }

  function spawnPatioFireworkBurst(cx, cy) {
    if (isReducedMotion()) return;
    const colors = ['#FFD166', '#FF3366', '#2EC4B6', '#F4F6FB'];
    const baseColor = colors[Math.floor(Math.random() * colors.length)];
    const count = 26;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.14;
      const spd = 1.6 + Math.random() * 3.2;
      fireworks.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 1,
        decay: 0.014 + Math.random() * 0.01,
        color: i % 4 === 0 ? '#F4F6FB' : baseColor
      });
    }
  }

  function renderAmbient(now) {
    const aw = ambientCanvas.width;
    const ah = ambientCanvas.height;
    ambientCtx.clearRect(0, 0, aw, ah);
    const reduced = isReducedMotion();

    // Fuegos artificiales automáticos a las 00:00 (1/1/2027 o ?test=10) detrás de los elementos
    const clock = new Date();
    const isMidnightMinute = clock.getHours() === 0 && clock.getMinutes() === 0;
    const shouldLaunchFireworks = isMidnightMinute || now < fireworksActiveUntilMs;
    if (shouldLaunchFireworks && !reduced && now - lastFireworkLaunchMs > 620) {
      lastFireworkLaunchMs = now;
      spawnPatioFireworkBurst(
        aw * (0.12 + Math.random() * 0.76),
        ah * (0.08 + Math.random() * 0.36)
      );
    }

    embers.forEach((e) => {
      if (!reduced) {
        e.x += e.vx + Math.sin(now * 0.0007 + e.phase) * 0.14;
        e.y += state.musicPlaying ? e.vy * 1.45 : e.vy;
        if (e.y < -10) {
          e.y = ah + 10;
          e.x = Math.random() * aw;
        }
        if (e.x < -10) e.x = aw + 10;
        if (e.x > aw + 10) e.x = -10;
      }

      const alpha = reduced ? 0.22 : 0.16 + 0.18 * Math.sin(now * 0.002 + e.phase);
      ambientCtx.save();
      ambientCtx.globalAlpha = Math.max(0.05, alpha);
      ambientCtx.beginPath();
      ambientCtx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ambientCtx.fillStyle = state.musicPlaying ? e.tint : '#F4F6FB';
      ambientCtx.fill();
      ambientCtx.restore();
    });

    for (let i = fireworks.length - 1; i >= 0; i--) {
      const fw = fireworks[i];
      fw.x += fw.vx;
      fw.y += fw.vy;
      fw.vy += 0.045;
      fw.vx *= 0.985;
      fw.life -= fw.decay;
      if (fw.life <= 0) {
        fireworks.splice(i, 1);
        continue;
      }
      ambientCtx.save();
      ambientCtx.globalAlpha = Math.max(0, fw.life);
      ambientCtx.fillStyle = fw.color;
      ambientCtx.beginPath();
      ambientCtx.arc(fw.x, fw.y, 2.2, 0, Math.PI * 2);
      ambientCtx.fill();
      ambientCtx.restore();
    }
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));
  }

  // ---------- Rocola en Tiempo Real + Efectos Progresivos del Alcoholímetro (locales y acotados) ----------
  const INITIAL_VOLUME = 10;
  let userVolume = INITIAL_VOLUME;
  let isMutedLocal = false;
  let alcoholAudioFxEnabled = localStorage.getItem('brindis_alcohol_fx') !== '0';
  let audioUnlockedByGesture = false;
  let lastDrunkVolUpdateMs = 0;
  let currentDrunkRate = 1;
  let lastRateSwitchMs = 0;
  let drunkHiccupUntilMs = 0;
  let nextHiccupAtMs = 0;

  volumeSlider.value = String(INITIAL_VOLUME);
  volumeLabel.textContent = `${INITIAL_VOLUME}%`;

  let jukebox = {
    tracks: [],
    currentIndex: 0,
    isPlaying: false,
    elapsedSec: 0,
    receivedAtMs: performance.now(),
    lastActionBy: null
  };

  let ytPlayer = null;
  let ytReady = false;
  let loadedVideoId = null;

  function syncAlcoholFxToggleUI() {
    if (!btnAlcoholFxToggle) return;
    btnAlcoholFxToggle.classList.toggle('active', alcoholAudioFxEnabled);
    setBtnSvgLabel(btnAlcoholFxToggle, 'wave', alcoholAudioFxEnabled ? 'Efectos: Sí' : 'Efectos: No');
  }
  syncAlcoholFxToggleUI();

  function setSafeYouTubeRate(desiredRate) {
    if (!ytReady || !ytPlayer || typeof ytPlayer.setPlaybackRate !== 'function') return false;
    if (currentDrunkRate === desiredRate) return true;
    try {
      const avail =
        typeof ytPlayer.getAvailablePlaybackRates === 'function'
          ? ytPlayer.getAvailablePlaybackRates()
          : [];
      if (!Array.isArray(avail) || !avail.includes(desiredRate)) return false;
      ytPlayer.setPlaybackRate(desiredRate);
      currentDrunkRate = desiredRate;
      return true;
    } catch {
      return false;
    }
  }

  function resyncPlayerToRoomClock() {
    if (!ytReady || !ytPlayer || !jukebox.isPlaying || typeof ytPlayer.getCurrentTime !== 'function') return;
    const expected = Math.floor(getLiveExpectedSec());
    if (Math.abs(ytPlayer.getCurrentTime() - expected) > 1.4) {
      try {
        ytPlayer.seekTo(expected, true);
      } catch {
        // ignorar
      }
    }
  }

  function restoreNormalPlaybackRate(resyncToRoom = false) {
    volumeLabel.classList.remove('drunk-vol-active');
    const effectivelyMuted = isMutedLocal || userVolume === 0;
    volumeLabel.textContent = effectivelyMuted ? 'Mudo' : `${userVolume}%`;

    if (!ytReady || !ytPlayer) {
      currentDrunkRate = 1;
      return;
    }
    const wasWarped = currentDrunkRate !== 1;
    if (wasWarped) {
      try {
        if (typeof ytPlayer.setPlaybackRate === 'function') ytPlayer.setPlaybackRate(1);
      } catch {
        // ignorar
      }
      currentDrunkRate = 1;
    }
    if (resyncToRoom || wasWarped) {
      resyncPlayerToRoomClock();
    }
    if (jukebox.isPlaying) {
      nowPlayingLabel.textContent = 'EN VIVO PARA TODA LA SALA';
      if (miniLiveBadge) miniLiveBadge.textContent = 'VIVO';
    }
  }

  // Corte instantáneo exigido al tocar "Silenciar", "Reset" o "Efectos: Sí/No"
  function cutAllAlcoholAudioEffectsImmediately(resync = true) {
    sfx.stopDrunkHumImmediate();
    drunkHiccupUntilMs = 0;
    restoreNormalPlaybackRate(resync);
    if (ytReady && ytPlayer) {
      if (isMutedLocal || userVolume === 0) {
        if (typeof ytPlayer.mute === 'function') ytPlayer.mute();
      } else {
        if (typeof ytPlayer.unMute === 'function') ytPlayer.unMute();
        if (typeof ytPlayer.setVolume === 'function') ytPlayer.setVolume(userVolume);
      }
    }
  }

  if (btnAlcoholFxToggle) {
    btnAlcoholFxToggle.addEventListener('click', () => {
      alcoholAudioFxEnabled = !alcoholAudioFxEnabled;
      localStorage.setItem('brindis_alcohol_fx', alcoholAudioFxEnabled ? '1' : '0');
      syncAlcoholFxToggleUI();
      if (!alcoholAudioFxEnabled) {
        cutAllAlcoholAudioEffectsImmediately(true);
      }
    });
  }

  // Efectos según alcohol en sangre (locales para quien tomó, NUNCA superan userVolume, sin tapar video):
  // - Sobrio (< 0.35): música nítida.
  // - Entonado (0.35..0.84): volumen oscila suave hacia abajo (62%..100% del volumen elegido).
  // - Mareado (0.85..1.49): oscilación mayor (25%..100% del elegido) + velocidad 0.75 por instantes y resincronización posterior.
  // - Muy pasado (>= 1.50): además, microcortes y un zumbido tenue con Web Audio.
  function updateDrunkMusicEffects(nowMs) {
    const musicAudible = Boolean(
      alcoholAudioFxEnabled && jukebox.isPlaying && !isMutedLocal && userVolume > 0
    );

    if (!ytReady || !ytPlayer || !musicAudible || state.bac < 0.35) {
      sfx.stopDrunkHumImmediate();
      if (currentDrunkRate !== 1 || volumeLabel.classList.contains('drunk-vol-active')) {
        cutAllAlcoholAudioEffectsImmediately(state.bac < 0.35 || !alcoholAudioFxEnabled);
      }
      return;
    }

    if (nowMs - lastDrunkVolUpdateMs < 160) return;
    lastDrunkVolUpdateMs = nowMs;

    const isMareado = state.bac >= 0.85;
    const isMuyPasado = state.bac >= 1.5;

    // Zumbido tenue con Web Audio solo en "Muy pasado"
    sfx.updateDrunkAudioPulse(state.bac, isMuyPasado, nowMs);

    // Oscilación que NUNCA supera userVolume (techo estricto = userVolume)
    const wave01 =
      0.5 +
      0.5 * (0.6 * Math.sin(nowMs * 0.0017) + 0.4 * Math.cos(nowMs * 0.0029));
    const floorRatio = isMuyPasado ? 0.16 : isMareado ? 0.26 : 0.62;
    const minVol = Math.min(userVolume, Math.max(1, Math.round(userVolume * floorRatio)));
    let modulatedVol = Math.min(
      userVolume,
      Math.round(minVol + wave01 * (userVolume - minVol))
    );

    // Microcortes breves solo en "Muy pasado" (>= 1.50 g/L)
    if (isMuyPasado) {
      if (nextHiccupAtMs === 0) nextHiccupAtMs = nowMs + 6000;
      if (nowMs >= nextHiccupAtMs) {
        drunkHiccupUntilMs = nowMs + 220;
        nextHiccupAtMs = nowMs + 6000 + Math.random() * 4800;
      }
      if (nowMs < drunkHiccupUntilMs) {
        modulatedVol = 0;
      }
    }

    // Nunca superar el volumen elegido por el usuario
    modulatedVol = Math.max(0, Math.min(userVolume, modulatedVol));
    if (typeof ytPlayer.setVolume === 'function') {
      ytPlayer.setVolume(modulatedVol);
    }

    volumeLabel.classList.add('drunk-vol-active');
    volumeLabel.textContent = `${modulatedVol}%`;

    // Velocidad 0.75 por instantes en Mareado y Muy pasado (si YouTube lo permite), resincronizando al volver a 1.0x
    let desiredRate = 1;
    if (isMareado) {
      const cycleLen = isMuyPasado ? 9500 : 12000;
      const dipWindow = isMuyPasado ? 0.34 : 0.22;
      const cyclePos = (nowMs % cycleLen) / cycleLen;
      desiredRate = cyclePos > 1 - dipWindow ? 0.75 : 1;
    }

    if (desiredRate !== currentDrunkRate && nowMs - lastRateSwitchMs > 1100) {
      lastRateSwitchMs = nowMs;
      if (desiredRate === 0.75) {
        setSafeYouTubeRate(0.75);
      } else {
        const hadSlow = currentDrunkRate !== 1;
        setSafeYouTubeRate(1);
        currentDrunkRate = 1;
        if (hadSlow) {
          resyncPlayerToRoomClock();
        }
      }
    }

    if (currentDrunkRate === 0.75) {
      nowPlayingLabel.textContent = 'EN VIVO · TEMA LENTO (0.75x)';
      if (miniLiveBadge) miniLiveBadge.textContent = '0.75x';
    } else if (isMuyPasado) {
      nowPlayingLabel.textContent = 'EN VIVO · MUY PASADO';
      if (miniLiveBadge) miniLiveBadge.textContent = 'MAREO';
    } else if (isMareado) {
      nowPlayingLabel.textContent = 'EN VIVO · MAREADO';
      if (miniLiveBadge) miniLiveBadge.textContent = 'VIVO';
    } else {
      nowPlayingLabel.textContent = 'EN VIVO · ENTONADO';
      if (miniLiveBadge) miniLiveBadge.textContent = 'VIVO';
    }
  }

  function getLiveExpectedSec() {
    if (!jukebox.isPlaying) return Math.max(0, jukebox.elapsedSec || 0);
    const delta = Math.max(0, (performance.now() - (jukebox.receivedAtMs || performance.now())) / 1000);
    return Math.max(0, (jukebox.elapsedSec || 0) + delta);
  }

  function updateMuteButtonUI() {
    const effectivelyMuted = isMutedLocal || userVolume === 0;
    btnMuteToggle.classList.toggle('muted', effectivelyMuted);
    setBtnSvgLabel(
      btnMuteToggle,
      effectivelyMuted ? 'soundOff' : 'soundOn',
      effectivelyMuted ? 'Activar audio' : 'Silenciar'
    );
    if (btnMiniMute) {
      btnMiniMute.classList.toggle('muted', effectivelyMuted);
      btnMiniMute.innerHTML = effectivelyMuted ? UI_ICONS.soundOff : UI_ICONS.soundOn;
    }
    volumeLabel.textContent = effectivelyMuted ? 'Mudo' : `${userVolume}%`;
  }

  function applyLocalVolume() {
    updateMuteButtonUI();
    if (!ytReady || !ytPlayer) return;
    if (isMutedLocal || userVolume === 0) {
      if (typeof ytPlayer.mute === 'function') ytPlayer.mute();
    } else {
      if (typeof ytPlayer.unMute === 'function') ytPlayer.unMute();
      if (typeof ytPlayer.setVolume === 'function') ytPlayer.setVolume(userVolume);
    }
  }

  function unlockRoomAudioOnGesture() {
    sfx.ensure();
    if (audioUnlockedByGesture) return;
    audioUnlockedByGesture = true;
    if (jukebox.isPlaying && ytReady && ytPlayer) {
      applyLocalVolume();
      applyPlayerSync(true);
    }
  }

  volumeSlider.addEventListener('input', () => {
    userVolume = Number(volumeSlider.value) || 0;
    isMutedLocal = userVolume === 0;
    applyLocalVolume();
  });

  btnMuteToggle.addEventListener('click', () => {
    isMutedLocal = !isMutedLocal;
    if (!isMutedLocal && userVolume === 0) {
      userVolume = INITIAL_VOLUME;
      volumeSlider.value = String(INITIAL_VOLUME);
    }
    if (isMutedLocal) {
      cutAllAlcoholAudioEffectsImmediately(false);
    }
    applyLocalVolume();
  });

  function renderPlaylist() {
    if (!jukebox.tracks.length) {
      trackListEl.innerHTML = '<div class="loading-tracks">No hay videos cargados. Buscá o pegá un enlace arriba.</div>';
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
          <div class="track-sub">${escapeHtml(tr.channel || 'YouTube')}${
            tr.addedBy ? ` · Lo puso ${escapeHtml(tr.addedBy)}` : ''
          }</div>
        </div>
        <span class="track-duration">${escapeHtml(tr.duration || '')}</span>
      `;
      btn.addEventListener('click', () => {
        audioUnlockedByGesture = true;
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
      const byInfo = tr.addedBy || jukebox.lastActionBy;
      const subLine = `${tr.channel || 'YouTube'}${byInfo ? ` · Lo puso ${byInfo}` : ''}`;
      nowPlayingChannel.textContent = subLine;
      btnOpenYoutube.href = `https://www.youtube.com/watch?v=${encodeURIComponent(tr.videoId)}`;
      if (tr.quote) {
        floatingQuote.textContent = tr.quote;
        if (rocolaJokeStrip) rocolaJokeStrip.textContent = tr.quote;
      }
      if (miniNowPlayingTitle) miniNowPlayingTitle.textContent = tr.title;
      if (miniNowPlayingSub) miniNowPlayingSub.textContent = subLine;
    }

    state.musicPlaying = Boolean(jukebox.isPlaying);
    eqBars.classList.toggle('paused', !jukebox.isPlaying);
    nowPlayingLabel.textContent = jukebox.isPlaying ? 'EN VIVO PARA TODA LA SALA' : 'EN PAUSA';
    setBtnSvgLabel(btnPlayPause, jukebox.isPlaying ? 'pause' : 'play', jukebox.isPlaying ? 'Pausa' : 'Play');
    if (btnMiniPlayPause) {
      btnMiniPlayPause.innerHTML = jukebox.isPlaying ? UI_ICONS.pause : UI_ICONS.play;
    }
    if (miniLiveBadge) {
      miniLiveBadge.textContent = jukebox.isPlaying ? 'VIVO' : 'PAUSA';
      miniLiveBadge.classList.toggle('paused', !jukebox.isPlaying);
    }
    if (jukebox.isPlaying && audioUnlockedByGesture) playerOverlayHint.classList.add('hidden');
    renderPlaylist();
  }

  function applyPlayerSync(forceSeek = false) {
    if (!ytReady || !ytPlayer || !jukebox.tracks.length) return;
    const tr = jukebox.tracks[jukebox.currentIndex];
    if (!tr) return;

    applyLocalVolume();

    const targetSec = Math.max(0, Math.floor(getLiveExpectedSec()));
    if (loadedVideoId !== tr.videoId) {
      loadedVideoId = tr.videoId;
      currentDrunkRate = 1;
      if (jukebox.isPlaying) {
        ytPlayer.loadVideoById({ videoId: tr.videoId, startSeconds: targetSec });
      } else {
        ytPlayer.cueVideoById({ videoId: tr.videoId, startSeconds: targetSec });
      }
      setTimeout(applyLocalVolume, 150);
    } else {
      if (forceSeek && typeof ytPlayer.getCurrentTime === 'function') {
        const diff = Math.abs(ytPlayer.getCurrentTime() - targetSec);
        if (diff > 2.6) ytPlayer.seekTo(targetSec, true);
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
    jukebox = {
      ...jbSnap,
      receivedAtMs: performance.now()
    };
    ytSourceBadge.textContent = `● En tiempo real con la sala (${jukebox.tracks.length} temas)`;
    updateJukeboxUI();
    applyPlayerSync(forceSeek);
  }

  socket.on('jukebox:sync', (jbSnap) => {
    syncJukeboxFromServer(jbSnap, true);
  });

  socket.on('jukebox:heartbeat', (hb) => {
    if (!hb || !jukebox.tracks.length) return;
    jukebox.currentIndex = hb.currentIndex;
    jukebox.isPlaying = hb.isPlaying;
    jukebox.elapsedSec = hb.elapsedSec;
    jukebox.receivedAtMs = performance.now();

    if (ytReady && ytPlayer && jukebox.isPlaying) {
      const tr = jukebox.tracks[jukebox.currentIndex];
      if (tr && loadedVideoId !== tr.videoId) {
        applyPlayerSync(true);
      } else if (typeof ytPlayer.getCurrentTime === 'function') {
        const st = ytPlayer.getPlayerState ? ytPlayer.getPlayerState() : -1;
        // Si el usuario tiene el tempo deformado por el alcohol (0.75x / 1.25x), damos margen amplio para no cortar el efecto cada 5s
        const maxDrift = currentDrunkRate !== 1 || state.bac >= 1.05 ? 16 : 2.8;
        if (st === window.YT.PlayerState.PLAYING) {
          const drift = Math.abs(ytPlayer.getCurrentTime() - hb.elapsedSec);
          if (drift > maxDrift) {
            ytPlayer.seekTo(Math.floor(hb.elapsedSec), true);
          }
        } else if (audioUnlockedByGesture) {
          ytPlayer.playVideo();
        }
      }
    }
  });

  function initYouTubePlayer() {
    if (ytPlayer || !window.YT || !window.YT.Player) return;
    const initialId = (jukebox.tracks[0] && jukebox.tracks[0].videoId) || 'b_69rNlGYJQ';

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
          loadedVideoId = initialId;
          ytPlayer.setVolume(INITIAL_VOLUME);
          applyLocalVolume();
          applyPlayerSync(true);
        },
        onStateChange: (ev) => {
          if (ev.data === window.YT.PlayerState.PLAYING) {
            audioUnlockedByGesture = true;
            applyLocalVolume();
            playerOverlayHint.classList.add('hidden');
          } else if (ev.data === window.YT.PlayerState.ENDED) {
            if (jukebox.tracks.length > 1) {
              socket.emit('jukebox:select', { index: jukebox.currentIndex + 1 });
            }
          }
        },
        onError: (ev) => {
          const bad = jukebox.tracks[jukebox.currentIndex];
          if (bad && [100, 101, 150, 153].includes(Number(ev.data))) {
            socket.emit('jukebox:replaceBlocked', { badVideoId: bad.videoId });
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

  function triggerRoomPlayToggle() {
    sfx.ensure();
    audioUnlockedByGesture = true;
    playerOverlayHint.classList.add('hidden');
    applyLocalVolume();
    socket.emit('jukebox:togglePlay');
    if (ytReady && ytPlayer && !jukebox.isPlaying) {
      ytPlayer.playVideo();
    }
  }

  btnPlayPause.addEventListener('click', triggerRoomPlayToggle);
  if (btnMiniPlayPause) btnMiniPlayPause.addEventListener('click', triggerRoomPlayToggle);
  if (btnMiniMute) btnMiniMute.addEventListener('click', () => btnMuteToggle.click());

  btnPrevTrack.addEventListener('click', () => {
    audioUnlockedByGesture = true;
    playerOverlayHint.classList.add('hidden');
    socket.emit('jukebox:select', { index: jukebox.currentIndex - 1 });
  });

  btnNextTrack.addEventListener('click', () => {
    audioUnlockedByGesture = true;
    playerOverlayHint.classList.add('hidden');
    socket.emit('jukebox:select', { index: jukebox.currentIndex + 1 });
  });

  btnShuffle.addEventListener('click', () => {
    if (jukebox.tracks.length <= 1) return;
    audioUnlockedByGesture = true;
    playerOverlayHint.classList.add('hidden');
    let rnd = jukebox.currentIndex;
    while (rnd === jukebox.currentIndex) {
      rnd = Math.floor(Math.random() * jukebox.tracks.length);
    }
    socket.emit('jukebox:select', { index: rnd });
  });

  ytSearchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = ytSearchInput.value.trim();
    if (!raw) return;

    audioUnlockedByGesture = true;
    playerOverlayHint.classList.add('hidden');
    applyLocalVolume();
    ytSearchInput.value = '';
    ytSourceBadge.textContent = '● Poniendo tema en vivo para la sala...';

    socket.emit('jukebox:addUrlOrSearch', { input: raw }, (res) => {
      if (res && res.ok) {
        ytSourceBadge.textContent = `● En tiempo real con la sala (${jukebox.tracks.length} temas)`;
      } else {
        ytSourceBadge.textContent = (res && res.error) || '● No se encontró ese video';
      }
    });
  });

  updateMuteButtonUI();

  function tick(now) {
    stepPhysics(now);
    renderStage(now);
    renderAmbient(now);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  updateHUD();
})();
