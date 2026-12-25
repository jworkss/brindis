# 🥂 Brindis — Fernet, Tequila, Tragos VIP & Leo Mattioli (Salas Online)

Barra interactiva multijugador en tiempo real (**Node.js + Socket.IO + SQLite nativo**) para preparar y brindar con **Fernet 70/30**, **Shot de Tequila**, **Gin Tonic Botánico** o **Campari con Naranja**, escuchando clásicos de **Leo Mattioli** o cualquier enlace de **YouTube** sincronizado en tiempo real en la sala.

## ✨ Novedades (rama `usuarios-pagos-alcoholimetro`)
- **Cuentas de Usuario Opcionales (`Ingresar / Crear usuario`):** Acceso libre como invitado o con usuario propio (contraseñas cifradas con `scrypt` + `timingSafeEqual` y sesiones en cookies `HttpOnly` firmadas con `HMAC-SHA256`).
- **Alcoholímetro en Vivo (`g/L`) con Efectos Reales:**
  - **Al agarrar objetos:** Inercia progresiva ("mano pesada"), vaivén involuntario en botellas/hielos/vaso y visión doble sutil en borrachera alta.
  - **Al escuchar la música:** Ondulación perceptual de distancia respecto a los parlantes de la barra, pulso grave cálido y leve arrastre de tempo (`0.9x`) cuando el alcohol en sangre supera `1.65 g/L`.
  - **1 Reset Gratuito (`💧 Agua`):** Validado en el servidor para evitar resets infinitos recargando la página (resets ilimitados con el Pack Mecenas).
- **Nuevos Tragos Desbloqueables (Pack Mecenas `👑`):**
  - **🍸 Gin Tonic Botánico:** Copa ancha, hielos, Gin azul artesanal, Agua Tónica con burbujas ascendentes y lima.
  - **🍹 Campari con Naranja:** Trago largo, hielos, Campari rojo intenso y jugo de naranja exprimido.
- **Arquitectura de Pagos Blindada (Mercado Pago / Stripe):**
  - **Cero exposición de tarjetas (`PCI SAQ-A`):** Redirección estricta únicamente a dominios oficiales HTTPS (`mercadopago.com(.ar)` y `checkout.stripe.com`).
  - **Anti-túnel de billetera:** Precios inmutables en servidor (`PRODUCTS_CATALOG`), fijación estricta de `MP_EXPECTED_COLLECTOR_ID` / `STRIPE_EXPECTED_ACCOUNT_ID` y verificación criptográfica `HMAC-SHA256` + anti-replay en webhooks antes de acreditar beneficios.

## ⚙️ Variables de Entorno para Producción
Copiá `.env.example` a `.env` en tu servidor y completá tus claves privadas de Mercado Pago o Stripe. Nunca subas `.env` al repositorio.
