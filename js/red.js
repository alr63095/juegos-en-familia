// Conexión entre la pantalla anfitriona y los móviles, de dispositivo a dispositivo (WebRTC
// mediante PeerJS). No hace falta servidor propio: el servidor público de PeerJS solo
// sirve para que los dispositivos se encuentren; después hablan directamente entre ellos.

window.Red = (() => {
  const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sin I ni O para evitar confusiones

  function opcionesPeer() {
    const params = new URLSearchParams(location.search);
    const servidor = params.get('servidor'); // solo para pruebas: ?servidor=localhost:9000
    if (servidor) {
      const [host, port] = servidor.split(':');
      return { host, port: Number(port) || 9000, path: '/', secure: location.protocol === 'https:', debug: 1 };
    }
    return { ...(CONFIG.servidorPeer || {}), debug: 1 };
  }

  function codigoAleatorio() {
    let c = '';
    for (let i = 0; i < 4; i++) c += LETRAS[Math.floor(Math.random() * LETRAS.length)];
    return c;
  }

  // ---------- Anfitrión ----------
  function crearSala({ alConectar, alMensaje, alDesconectar }) {
    return new Promise((resolver, rechazar) => {
      let intentos = 0;
      const intentar = () => {
        const codigo = codigoAleatorio();
        const peer = new Peer(CONFIG.prefijoSala + codigo, opcionesPeer());
        const conexiones = new Map(); // jugadorId -> conexión

        peer.on('open', () => {
          resolver({
            codigo,
            enviar(jugadorId, msg) {
              const c = conexiones.get(jugadorId);
              if (c && c.open) c.send(msg);
            },
            cerrar() { peer.destroy(); },
          });
        });

        peer.on('connection', (conn) => {
          let jugadorId = null;
          conn.on('data', (msg) => {
            if (msg && msg.t === 'hola') {
              jugadorId = msg.id;
              const anterior = conexiones.get(jugadorId);
              if (anterior && anterior !== conn) anterior.close();
              conexiones.set(jugadorId, conn);
              alConectar(jugadorId, msg, conn);
            } else if (jugadorId) {
              alMensaje(jugadorId, msg);
            }
          });
          conn.on('close', () => {
            if (jugadorId && conexiones.get(jugadorId) === conn) {
              conexiones.delete(jugadorId);
              alDesconectar(jugadorId);
            }
          });
        });

        peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });

        peer.on('error', (err) => {
          if (err.type === 'unavailable-id' && intentos++ < 5) {
            peer.destroy();
            intentar();
          } else if (!peer.open) {
            rechazar(err);
          } else {
            console.warn('Error de red', err);
          }
        });
      };
      intentar();
    });
  }

  // ---------- Móvil (jugador) ----------
  function unirse(codigo, datosJugador, { alMensaje, alEstado }) {
    const peer = new Peer(opcionesPeer());
    let conn = null;
    let cerrado = false;
    let reintentos = 0;

    const conectar = () => {
      if (cerrado) return;
      alEstado('conectando');
      conn = peer.connect(CONFIG.prefijoSala + codigo.toUpperCase(), { reliable: true });
      conn.on('open', () => {
        reintentos = 0;
        alEstado('conectado');
        conn.send({ t: 'hola', ...datosJugador });
      });
      conn.on('data', alMensaje);
      conn.on('close', () => {
        if (cerrado) return;
        alEstado('reconectando');
        reintentar();
      });
    };

    const reintentar = () => {
      if (cerrado) return;
      if (reintentos++ > 15) { alEstado('perdido'); return; }
      setTimeout(() => {
        if (peer.disconnected && !peer.destroyed) peer.reconnect();
        conectar();
      }, 1500);
    };

    peer.on('open', conectar);
    peer.on('error', (err) => {
      if (err.type === 'peer-unavailable') {
        if (reintentos === 0) alEstado('no-existe');
        else reintentar();
      } else if (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error') {
        alEstado('reconectando');
        reintentar();
      } else {
        console.warn('Error de red', err);
      }
    });

    return {
      enviar(msg) { if (conn && conn.open) conn.send(msg); },
      salir() { cerrado = true; peer.destroy(); },
    };
  }

  return { crearSala, unirse };
})();
