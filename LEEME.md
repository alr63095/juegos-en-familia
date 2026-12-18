# Juegos en Familia (web base)

Web estática (HTML, CSS y JavaScript sin compilar). No necesita servidor propio ni base de datos.

## Cómo funciona
- **Catálogo**: la portada muestra los juegos disponibles.
- **Con tele**: el dispositivo conectado a la tele crea la sala y hace de tablero. Cada jugador escanea el QR (o escribe el código de 4 letras) y su móvil se convierte en mando.
- **Sin tele**: un móvil crea la sala y juega a la vez; los demás se unen igual. Todos ven un tablero pequeño encima de su mando.
- El primer jugador que entra lleva la corona 👑 y puede empezar la partida desde su móvil.
- La conexión es directa entre dispositivos (WebRTC con PeerJS). El servidor público gratuito de PeerJS solo sirve para que se encuentren.

## Estructura
- `index.html`: página única. Añade aquí una línea `<script>` por cada juego nuevo.
- `js/config.js`: nombre de la web, huecos de anuncios (desactivados) y servidor de conexión.
- `js/app.js`: pantallas (catálogo, modo, sala, partida, resultados).
- `js/red.js`: conexión tele ↔ móviles.
- `js/plataforma.js`: registro de juegos (explica la forma que debe tener un juego).
- `juegos/pulsa-primero.js`: juego de prueba, sirve de plantilla.
- `vendor/`: librerías incluidas (PeerJS y generador de QR).

## Publicarla gratis
Hay que subirla a internet para que los móviles puedan abrir el enlace del QR. Opciones gratuitas: GitHub Pages, Netlify o Cloudflare Pages. Basta con subir esta carpeta tal cual.

## Probar en local
`python3 -m http.server 8080` dentro de esta carpeta y abrir `http://localhost:8080`. Para que los móviles se unan tienen que estar en la misma red y abrir la IP del ordenador (p. ej. `http://192.168.1.20:8080/?sala=ABCD`).
