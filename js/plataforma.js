// Registro de juegos y utilidades compartidas.
//
// Cada juego es un archivo en /juegos que llama a Plataforma.registrarJuego({...}).
// La lógica del juego vive SOLO en el dispositivo anfitrión (la tele, o el móvil
// que crea la sala). Los móviles solo muestran su "vista" y envían acciones.
//
// Forma de un juego:
// {
//   id, nombre, emoji, color, descripcion, jugadores: {min, max}, duracion, edad,
//   iniciar(jugadores, util)            -> estado inicial
//   accion(estado, jugadorId, accion, util) -> nuevo estado (jugadorId = null si viene de un temporizador)
//   vistaTablero(estado, jugadores)     -> lo que se ve en la pantalla grande
//   vistaJugador(estado, jugadorId, jugadores) -> lo que ve cada móvil
//   pintarTablero(elemento, vista, ctx)
//   pintarMando(elemento, vista, enviar, ctx)
//   puntuaciones(estado)                -> [{id, puntos}]  (para la pantalla final)
// }
// util.programar(ms, accion) lanza una acción automática pasado un tiempo.
// util.terminar() marca la partida como acabada.

window.Plataforma = (() => {
  const juegos = [];

  const AVATARES = ['🦊', '🐼', '🐸', '🦁', '🐙', '🦄', '🐵', '🐧', '🐯', '🐨', '🦖', '🐰'];
  const COLORES = ['#ff5d8f', '#4cc9f0', '#ffd23f', '#3ddc97', '#b388ff', '#ff9f1c', '#f15bb5', '#00f5d4'];

  function registrarJuego(juego) {
    juegos.push({ disponible: true, ...juego });
  }

  function escapar(texto) {
    return String(texto ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[c]);
  }

  return {
    registrarJuego,
    juegos: () => juegos.filter((j) => j.disponible),
    juego: (id) => juegos.find((j) => j.id === id),
    AVATARES,
    COLORES,
    escapar,
  };
})();
