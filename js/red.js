// Conexión entre la pantalla anfitriona y los móviles, de dispositivo a dispositivo (WebRTC
// mediante PeerJS). El servidor público de PeerJS solo sirve para que los dispositivos se
// encuentren; después hablan directamente entre ellos.
//
// Cuando los dispositivos están en redes distintas (por ejemplo, un móvil con datos y la tele
// en la wifi), la conexión directa suele ser imposible y hace falta un servidor "TURN" que
// reenvíe los datos. Ver CONFIG.turn en js/config.js.

window.Red = (() => {
  const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sin I ni O para evitar confusiones
  const params = new URLSearchParams(location.search);

  // ---------- Servidores ICE (STUN + TURN) ----------
  async function credencialTurn(secreto) {
    // Credenciales temporales según la "TURN REST API": usuario = caducidad, clave = HMAC-SHA1.
    const usuario = `${Math.floor(Date.now() / 1000) + 24 * 3600}:familia`;
    const clave = await crypto.subtle.importKey('raw', new TextEncoder().encode(secreto),
      { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
    const firma = await crypto.subtle.sign('HMAC', clave, new TextEncoder().encode(usuario));
    return { username: usuario, credential: btoa(String.fromCharCode(...new Uint8Array(firma))) };
  }

  let iceCache = null;
  async function servidoresIce() {
    if (iceCache) return iceCache;
    const stun = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
    const turn = CONFIG.turn || {};
    let extra = [];
    try {
      if (turn.servidores && turn.servidores.length) {
        extra = turn.servidores;
      } else if (turn.meteredApp && turn.meteredApiKey) {
        const r = await fetch(`https://${turn.meteredApp}.metered.live/api/v1/turn/credentials?apiKey=${encodeURIComponent(turn.meteredApiKey)}`);
        extra = await r.json();
      } else if (turn.hostSecreto && turn.secreto && crypto.subtle) {
        const c = await credencialTurn(turn.secreto);
        const h = turn.hostSecreto;
        extra = [{
          urls: [`turn:${h}:80`, `turn:${h}:80?transport=tcp`, `turn:${h}:443`, `turns:${h}:443?transport=tcp`],
          ...c,
        }];
      }
    } catch (err) {
      console.warn('No se pudo preparar el servidor TURN', err);
    }
    iceCache = [...stun, ...extra];
    return iceCache;
  }

  async function opcionesPeer() {
    const servidor = params.get('servidor'); // solo para pruebas: ?servidor=localhost:9000
    const base = servidor
      ? { host: servidor.split(':')[0], port: Number(servidor.split(':')[1]) || 9000, path: '/', secure: location.protocol === 'https:' }
      : { ...(CONFIG.servidorPeer || {}) };
    return { ...base, debug: 1, config: { iceServers: await servidoresIce() } };
  }

  function codigoAleatorio() {
    let c = '';
    for (let i = 0; i < 4; i++) c += LETRAS[Math.floor(Math.random() * LETRAS.length)];
    return c;
  }

  // ---------- Anfitrión ----------
  async function crearSala({ alConectar, alMensaje, alDesconectar }) {
    const opciones = await opcionesPeer();
    return new Promise((resolver, rechazar) => {
      let intentos = 0;
      const intentar = () => {
        const codigo = codigoAleatorio();
        const peer = new Peer(CONFIG.prefijoSala + codigo, opciones);
        const conexiones = new Map(); // jugadorId -> conexión
        let abierta = false;

        peer.on('open', () => {
          if (abierta) return; // reaperturas tras reconectar con el servidor
          abierta = true;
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
              conexiones.set(jugadorId, conn);
              if (anterior && anterior !== conn) anterior.close();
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
          conn.on('error', (err) => console.warn('Error en conexión de jugador', err));
        });

        peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });

        peer.on('error', (err) => {
          if (err.type === 'unavailable-id' && intentos++ < 5) {
            peer.destroy();
            intentar();
          } else if (!abierta) {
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
  // alEstado recibe: 'servidor' | 'buscando' | 'conectado' | 'lento' | 'reconectando' | 'no-existe' | 'perdido' | 'sin-servidor'
  function unirse(codigo, datosJugador, { alMensaje, alEstado }) {
    let peer = null;
    let conn = null;
    let cerrado = false;
    let conectadoAlgunaVez = false;
    let intentos = 0;
    let vigilante = null;
    const destino = CONFIG.prefijoSala + codigo.toUpperCase();

    const conectar = () => {
      if (cerrado || !peer || peer.destroyed) return;
      clearTimeout(vigilante);
      if (conn) { try { conn.close(); } catch (_) { /* nada */ } }
      alEstado(conectadoAlgunaVez ? 'reconectando' : 'buscando');
      const esta = peer.connect(destino, { reliable: true });
      conn = esta;
      // Si en 10 s no se abre el canal, lo damos por fallido y reintentamos.
      vigilante = setTimeout(() => {
        if (esta.open || cerrado) return;
        console.warn('La conexión con la sala no se abrió a tiempo');
        if (!conectadoAlgunaVez && intentos >= 1) alEstado('lento');
        reintentar();
      }, 10000);
      esta.on('open', () => {
        if (esta !== conn) return;
        clearTimeout(vigilante);
        intentos = 0;
        conectadoAlgunaVez = true;
        alEstado('conectado');
        esta.send({ t: 'hola', ...datosJugador });
      });
      esta.on('data', (msg) => { if (esta === conn) alMensaje(msg); });
      esta.on('close', () => {
        if (cerrado || esta !== conn) return;
        alEstado('reconectando');
        reintentar();
      });
      esta.on('error', (err) => console.warn('Error en la conexión', err));
    };

    const reintentar = () => {
      if (cerrado) return;
      clearTimeout(vigilante);
      if (intentos++ >= (conectadoAlgunaVez ? 15 : 4)) { alEstado('perdido'); return; }
      setTimeout(() => {
        if (cerrado) return;
        if (peer.disconnected && !peer.destroyed) peer.reconnect();
        else conectar();
      }, 1500);
    };

    (async () => {
      alEstado('servidor');
      const opciones = await opcionesPeer();
      if (cerrado) return;
      peer = new Peer(opciones);
      peer.on('open', conectar); // también tras reconectar con el servidor
      peer.on('disconnected', () => { if (!cerrado && !peer.destroyed) setTimeout(() => peer.reconnect(), 1000); });
      peer.on('error', (err) => {
        console.warn('Error de red', err.type, err);
        if (err.type === 'peer-unavailable') {
          if (!conectadoAlgunaVez) { clearTimeout(vigilante); alEstado('no-existe'); } else reintentar();
        } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) {
          if (!peer.open && !conectadoAlgunaVez) alEstado('sin-servidor');
          else reintentar();
        } else if (err.type === 'webrtc') {
          reintentar();
        }
      });
      // Si el servidor de conexión no responde en 10 s, avisamos.
      setTimeout(() => { if (!cerrado && !peer.open && !conectadoAlgunaVez) alEstado('sin-servidor'); }, 10000);
    })();

    return {
      enviar(msg) { if (conn && conn.open) conn.send(msg); },
      salir() { cerrado = true; clearTimeout(vigilante); if (peer) peer.destroy(); },
    };
  }

  return { crearSala, unirse, servidoresIce };
})();
