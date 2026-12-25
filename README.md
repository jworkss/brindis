# 🥂 Barra Fernetera Multijugador — Jay les desea felices fiestas

Barra interactiva multijugador en tiempo real (**Node.js + Socket.IO**) para preparar y tomar Fernet con amigos escuchando clásicos de **Leo Mattioli** o pegando cualquier enlace de **YouTube**.

## ✨ Características
- **Ingreso directo sin nombre obligatorio:** Al abrir la página entrás automáticamente con un vaso asignado (`Invitado 1`, `Invitado 2`...) y podés cambiar tu nombre cuando quieras sin perder el fernet servido.
- **Salas Generales con salto automático:** Todos ingresan primero a `#general-1` (máx. **15 personas**); al llenarse, los siguientes pasan automáticamente a `#general-2`, `#general-3`, etc.
- **Salas personalizadas y Salas Privadas con contraseña:** Desde **`✏️ Cambiar nombre / Unirse a sala`** podés crear salas públicas o salas privadas protegidas con contraseña.
- **Libertad total en la barra (60fps):** Podés mover tu vaso con tu nombre libremente en 2D por toda la pantalla, chocar vasos para brindar (`🥂`), servirte hielo, Fernet y Coca con física de espuma, inclinar a 45°, usar modo viajero con encendedor y revolver con el dedo. Además, 1 de cada 3 jugadores tiene rol de Barman y también puede servirle a los vasos de sus amigos.
- **Rockola compartida:** Lista de clásicos de Leo Mattioli extraída de YouTube + campo para **pegar cualquier link de YouTube** (`youtube.com/watch?v=...` o `youtu.be/...`) sincronizado con toda la sala.

## 🚀 Correr en local
```bash
npm install
npm start
```
Abrí `http://localhost:3000`.

## 🌐 Cómo subirlo gratis a Internet (2 minutos)

### Opción A: Render.com (Gratis y soporta Socket.IO directo)
1. Subí esta carpeta a un repositorio de **GitHub**.
2. Entrá a [render.com](https://render.com) → **New +** → **Web Service** y conectá tu repo.
3. Render detecta automáticamente el archivo `render.yaml` (o poné **Build Command:** `npm install` y **Start Command:** `node server.js`).
4. Dale **Deploy** y compartí el enlace con tus amigos.

### Opción B: Railway.app / Fly.io / Koyeb
- Incluye `Dockerfile` y escucha en `0.0.0.0` usando `process.env.PORT`, listo para desplegar sin cambios adicionales.
