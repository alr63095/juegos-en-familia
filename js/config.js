// Ajustes generales de la web. Cambia aquí el nombre o activa los anuncios.
window.CONFIG = {
  nombre: 'Juegos en Familia',
  lema: 'Elige un juego, saca los móviles y ¡a jugar!',

  // Prefijo para los códigos de sala en el servidor de conexión (no lo ve nadie).
  prefijoSala: 'jfam-2026-',

  // Huecos para anuncios. Solo aparecen en la pantalla compartida,
  // en el menú y entre partidas; nunca durante una partida ni en los móviles.
  anuncios: {
    activos: false,
  },

  // Servidor TURN: reenvía los datos cuando los dispositivos no pueden hablar directamente
  // (routers que lo bloquean, móviles con datos, wifis de invitados...).
  // Por defecto usa Open Relay (gratuito y público, sin garantías). Para algo más fiable, crea una
  // cuenta gratuita en metered.ca y rellena meteredApp y meteredApiKey (20 GB/mes gratis).
  turn: {
    hostSecreto: 'staticauth.openrelay.metered.ca',
    secreto: 'openrelayprojectsecret',
    meteredApp: '',     // p. ej. 'juegosenfamilia' (de juegosenfamilia.metered.live)
    meteredApiKey: '',
    servidores: [],     // o una lista propia de iceServers
  },

  // Servidor de conexión entre dispositivos. null = servidor público gratuito de PeerJS.
  // Para usar uno propio: { host: 'mi-servidor.com', port: 443, path: '/', secure: true }
  servidorPeer: null,
};
