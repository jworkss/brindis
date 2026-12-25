# 🥂 Brindis — Fernet & Leo Mattioli (Salas Online)

Animación interactiva para preparar un Fernet 70/30 (con hielos, física de espuma, modo viajero con encendedor y chistes del catador) escuchando clásicos de **Leo Mattioli** extraídos de **YouTube**.

## ✨ Características (rama `fernet-salas`)
- **Estética minimalista y físicas a 60fps:** Movimiento libre 2D de tu vaso por todo el escenario, olas reales, espuma que rebalsa por el borde de la barra, mezcla con el dedo y saludo sutil *«✨ Jay les desea felices fiestas»*.
- **Cada uno sirve únicamente su propio vaso:** Nadie puede arruinarte tu 70/30; ves en tiempo real los vasos con nombre de las demás personas de tu sala (máx. **10 personas por sala**) y podés chocar vasos para brindar (`🥂`).
- **Salas Comunitarias auto-escalables:** Al entrar ingresás directo a `comunitaria-1`; cuando llega a 10 personas se abre automáticamente `comunitaria-2`, `comunitaria-3`, etc.
- **Filtro de nombres ofensivos:** Activo automáticamente en todas las salas comunitarias (detecta insultos, variantes con números/símbolos y letras repetidas).
- **Salas nuevas o por nombre conocido:** Desde **`✏️ Nombre / Salas`** cualquiera puede abrir una sala nueva o ingresar escribiendo el nombre de una sala existente (o compartiendo `/?sala=nombre`).

## 🚀 Correr en local
```bash
npm install
npm start
```
Abrí `http://localhost:3000`.

## 🌐 Subir a Internet gratis
Listo para desplegar directo desde GitHub en **Render.com** (incluye `render.yaml`) o **Railway / Fly.io** (incluye `Dockerfile`).
