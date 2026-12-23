// Pantallas de la web: catálogo, elección de modo, sala, partida y resultados.
(() => {
  const app = document.getElementById('app');
  const { escapar, AVATARES, COLORES } = Plataforma;
  const params = new URLSearchParams(location.search);

  // ---------------- Utilidades ----------------
  const $ = (sel, raiz = app) => raiz.querySelector(sel);
  const $$ = (sel, raiz = app) => [...raiz.querySelectorAll(sel)];

  // Solo reemplaza el contenido si ha cambiado (evita parpadeos y animaciones repetidas).
  function ponerHtml(el, html) {
    if (el.dataset.html !== html) { el.innerHTML = html; el.dataset.html = html; }
  }

  function aviso(texto, ms = 2600) {
    const el = document.getElementById('aviso');
    el.textContent = texto;
    el.classList.add('visible');
    clearTimeout(aviso.t);
    aviso.t = setTimeout(() => el.classList.remove('visible'), ms);
  }

  // El nombre y el personaje se recuerdan en el dispositivo; el identificador es por pestaña,
  // así dos pestañas del mismo dispositivo cuentan como jugadores distintos.
  function perfilGuardado() {
    let p = {};
    try { p = JSON.parse(localStorage.getItem('jfam-perfil')) || {}; } catch (_) { /* nada */ }
    let id = sessionStorage.getItem('jfam-id');
    if (!id) {
      id = 'j' + Math.random().toString(36).slice(2, 10);
      sessionStorage.setItem('jfam-id', id);
    }
    return { id, nombre: p.nombre || '', avatar: p.avatar || AVATARES[Math.floor(Math.random() * AVATARES.length)] };
  }
  function guardarPerfil(p) {
    localStorage.setItem('jfam-perfil', JSON.stringify({ nombre: p.nombre, avatar: p.avatar }));
  }

  function urlUnirse(codigo) {
    const u = new URL(location.href);
    u.hash = '';
    u.search = '';
    u.searchParams.set('sala', codigo);
    const servidor = params.get('servidor');
    if (servidor) u.searchParams.set('servidor', servidor);
    return u.toString();
  }

  function qrSvg(texto) {
    const qr = qrcode(0, 'M');
    qr.addData(texto);
    qr.make();
    return qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  }

  function huecoAnuncio(lugar) {
    // Solo en pantalla compartida: menú y entre partidas.
    if (!CONFIG.anuncios.activos) return '';
    return `<aside class="hueco-anuncio" data-lugar="${lugar}">Publicidad</aside>`;
  }

  function mantenerPantallaEncendida() {
    if (!('wakeLock' in navigator)) return;
    const pedir = () => navigator.wakeLock.request('screen').catch(() => {});
    pedir();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pedir(); });
  }

  function pantallaCompleta() {
    const el = document.documentElement;
    if (document.fullscreenElement) document.exitFullscreen();
    else if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
  }

  function chipJugador(j, extra = '') {
    return `<li class="chip-jugador ${j.conectado === false ? 'desconectado' : ''}" style="--color:${j.color}">
      <span class="avatar">${j.avatar}</span><span class="nombre">${escapar(j.nombre)}</span>${extra}</li>`;
  }

  function formularioPerfil({ titulo, boton, conCodigo }) {
    const p = perfilGuardado();
    return `
      <form class="tarjeta formulario-perfil" id="form-perfil">
        <h2>${titulo}</h2>
        ${conCodigo ? `<label>Código de sala
          <input name="codigo" maxlength="4" autocomplete="off" autocapitalize="characters" placeholder="ABCD" required class="entrada-codigo"></label>` : ''}
        <label>Tu nombre
          <input name="nombre" maxlength="14" autocomplete="nickname" placeholder="Escribe tu nombre" value="${escapar(p.nombre)}" required></label>
        <fieldset class="selector-avatar">
          <legend>Elige tu personaje</legend>
          ${AVATARES.map((a) => `<label><input type="radio" name="avatar" value="${a}" ${a === p.avatar ? 'checked' : ''}><span>${a}</span></label>`).join('')}
        </fieldset>
        <button class="boton boton-grande" type="submit">${boton}</button>
      </form>`;
  }

  function leerPerfil(form) {
    const datos = new FormData(form);
    const p = perfilGuardado();
    p.nombre = String(datos.get('nombre') || '').trim().slice(0, 14) || 'Jugador';
    p.avatar = datos.get('avatar') || p.avatar;
    guardarPerfil(p);
    return { perfil: p, codigo: String(datos.get('codigo') || '').trim().toUpperCase() };
  }

  function pantallaRanking(ranking, jugadores) {
    const porId = Object.fromEntries(jugadores.map((j) => [j.id, j]));
    const medallas = ['🥇', '🥈', '🥉'];
    return `<ol class="ranking">${ranking.map((r, i) => {
      const j = porId[r.id] || { nombre: '?', avatar: '❔', color: '#888' };
      return `<li style="--color:${j.color}"><span class="puesto">${medallas[i] || i + 1}</span>
        <span class="avatar">${j.avatar}</span><span class="nombre">${escapar(j.nombre)}</span>
        <span class="puntos">${r.puntos}</span></li>`;
    }).join('')}</ol>`;
  }

  // ---------------- Catálogo ----------------
  function verCatalogo() {
    document.title = CONFIG.nombre;
    const juegos = Plataforma.juegos();
    app.className = 'vista-catalogo';
    app.innerHTML = `
      <header class="cabecera">
        <div class="logo"><span class="logo-dado">🎲</span><h1>${escapar(CONFIG.nombre)}</h1></div>
        <p class="lema">${escapar(CONFIG.lema)}</p>
        <form class="unirse-rapido" id="unirse-rapido">
          <span>¿Te han dado un código?</span>
          <input name="codigo" maxlength="4" placeholder="ABCD" autocomplete="off" autocapitalize="characters" aria-label="Código de sala" class="entrada-codigo">
          <button class="boton boton-secundario" type="submit">Unirme</button>
        </form>
      </header>
      <section class="rejilla-juegos">
        ${juegos.map((j) => `
          <button class="tarjeta-juego" data-juego="${j.id}" style="--color:${j.color}">
            <span class="emoji-juego">${j.emoji}</span>
            <span class="nombre-juego">${escapar(j.nombre)}</span>
            <span class="desc-juego">${escapar(j.descripcion)}</span>
            <span class="etiquetas">
              <span>👥 ${j.jugadores.min}–${j.jugadores.max}</span>
              <span>⏱️ ${escapar(j.duracion)}</span>
              <span>🎂 ${escapar(j.edad)}</span>
            </span>
          </button>`).join('')}
        <div class="tarjeta-juego proximamente" aria-disabled="true">
          <span class="emoji-juego">🧩</span>
          <span class="nombre-juego">Próximamente</span>
          <span class="desc-juego">Nuevos juegos en camino, ¡incluidos algunos inventados por nosotros!</span>
        </div>
      </section>
      ${huecoAnuncio('menu')}
      <footer class="pie">Gratis para siempre · Sin registros · Funciona en cualquier navegador</footer>`;

    $$('[data-juego]').forEach((b) => b.addEventListener('click', () => { location.hash = '#/juego/' + b.dataset.juego; }));
    $('#unirse-rapido').addEventListener('submit', (e) => {
      e.preventDefault();
      const codigo = new FormData(e.target).get('codigo').trim().toUpperCase();
      if (codigo.length !== 4) { aviso('El código tiene 4 letras'); return; }
      irAUnirse(codigo);
    });
  }

  function irAUnirse(codigo) {
    const u = new URL(location.href);
    u.searchParams.set('sala', codigo);
    u.hash = '';
    location.href = u.toString();
  }

  // ---------------- Elegir modo ----------------
  function verElegirModo(id) {
    const j = Plataforma.juego(id);
    if (!j) { location.hash = ''; return; }
    app.className = 'vista-modo';
    app.innerHTML = `
      <button class="boton-volver" id="volver">← Juegos</button>
      <section class="ficha-juego tarjeta" style="--color:${j.color}">
        <span class="emoji-juego grande">${j.emoji}</span>
        <h1>${escapar(j.nombre)}</h1>
        <p>${escapar(j.descripcion)}</p>
        ${j.comoJugar ? `<details class="como-jugar"><summary>¿Cómo se juega?</summary><p>${escapar(j.comoJugar)}</p></details>` : ''}
        <p class="etiquetas"><span>👥 ${j.jugadores.min}–${j.jugadores.max} jugadores</span><span>⏱️ ${escapar(j.duracion)}</span></p>
      </section>
      <h2 class="pregunta">¿Cómo queréis jugar?</h2>
      <section class="opciones-modo">
        <button class="opcion-modo" data-modo="tele">
          <span class="icono">📺</span>
          <strong>Con tele</strong>
          <span>Esta pantalla es el tablero. Cada jugador usa su móvil como mando.</span>
        </button>
        <button class="opcion-modo" data-modo="sinTele">
          <span class="icono">📱</span>
          <strong>Sin tele</strong>
          <span>Este móvil crea la partida y también juega. Los demás se unen con el suyo.</span>
        </button>
      </section>`;
    $('#volver').addEventListener('click', () => { location.hash = ''; });
    $$('[data-modo]').forEach((b) => b.addEventListener('click', () => iniciarAnfitrion(j, b.dataset.modo)));
  }

  // ======================================================================
  //  ANFITRIÓN: guarda la partida y la lógica del juego
  // ======================================================================
  let anfitrion = null;

  async function iniciarAnfitrion(juego, modo) {
    const sinTele = modo === 'sinTele';
    anfitrion = {
      juego, sinTele, sala: null, fase: 'sala',
      jugadores: [], participantes: [], estado: null, temporizadores: [],
      capitanId: null, local: null,
    };

    if (sinTele) {
      app.className = 'vista-unirse';
      app.innerHTML = `<button class="boton-volver" id="volver">← Atrás</button>
        ${formularioPerfil({ titulo: '¿Quién eres?', boton: 'Crear partida' })}`;
      $('#volver').addEventListener('click', () => verElegirModo(juego.id));
      $('#form-perfil').addEventListener('submit', (e) => {
        e.preventDefault();
        const { perfil } = leerPerfil(e.target);
        anfitrion.local = perfil.id;
        añadirJugador(perfil, true);
        abrirSala();
      });
    } else {
      abrirSala();
    }
  }

  async function abrirSala() {
    const a = anfitrion;
    app.className = 'vista-cargando';
    app.innerHTML = '<div class="cargando"><span class="dado-girando">🎲</span><p>Preparando la sala…</p></div>';
    try {
      a.sala = await Red.crearSala({
        alConectar: (id, datos) => {
          const existente = a.jugadores.find((j) => j.id === id);
          if (existente) {
            existente.conectado = true;
            existente.nombre = String(datos.nombre || existente.nombre).slice(0, 14);
            existente.avatar = datos.avatar || existente.avatar;
          } else {
            if (a.jugadores.length >= a.juego.jugadores.max) { a.sala.enviar(id, { t: 'lleno' }); return; }
            añadirJugador(datos, false);
            aviso(`${datos.avatar} ${datos.nombre} se ha unido`);
          }
          refrescarAnfitrion();
        },
        alMensaje: (id, msg) => mensajeDeJugador(id, msg),
        alDesconectar: (id) => {
          const j = a.jugadores.find((x) => x.id === id);
          if (!j) return;
          if (a.fase === 'sala') {
            a.jugadores = a.jugadores.filter((x) => x.id !== id);
          } else {
            j.conectado = false;
          }
          if (a.capitanId === id) elegirCapitan();
          refrescarAnfitrion();
        },
      });
    } catch (err) {
      console.error(err);
      app.innerHTML = `<div class="tarjeta centro"><h2>😵 No se pudo crear la sala</h2>
        <p>Comprueba la conexión a internet y vuelve a intentarlo.</p>
        <button class="boton" onclick="location.reload()">Reintentar</button></div>`;
      return;
    }
    mantenerPantallaEncendida();
    window.addEventListener('beforeunload', avisoSalir);
    refrescarAnfitrion(true);
  }

  function avisoSalir(e) {
    if (anfitrion && anfitrion.jugadores.length) { e.preventDefault(); e.returnValue = ''; }
  }

  function añadirJugador(datos, esLocal) {
    const a = anfitrion;
    const usados = a.jugadores.map((j) => j.color);
    a.jugadores.push({
      id: datos.id,
      nombre: String(datos.nombre || 'Jugador').slice(0, 14),
      avatar: datos.avatar || '🙂',
      color: COLORES.find((c) => !usados.includes(c)) || COLORES[a.jugadores.length % COLORES.length],
      conectado: true,
      esLocal,
    });
    if (!a.capitanId) a.capitanId = datos.id;
  }

  function elegirCapitan() {
    const a = anfitrion;
    const c = a.jugadores.find((j) => j.conectado !== false);
    a.capitanId = c ? c.id : null;
  }

  function mensajeDeJugador(id, msg) {
    const a = anfitrion;
    if (!msg) return;
    if (msg.t === 'empezar' && id === a.capitanId) empezarPartida();
    else if (msg.t === 'otra' && id === a.capitanId) volverASala();
    else if (msg.t === 'accion' && a.fase === 'jugando' && a.participantes.includes(id)) aplicarAccion(id, msg.accion);
  }

  function utilJuego() {
    const a = anfitrion;
    return {
      programar(ms, accion) {
        const t = setTimeout(() => {
          a.temporizadores = a.temporizadores.filter((x) => x !== t);
          if (a.fase === 'jugando') aplicarAccion(null, accion);
        }, ms);
        a.temporizadores.push(t);
      },
      terminar() { a.terminar = true; },
    };
  }

  function limpiarTemporizadores() {
    anfitrion.temporizadores.forEach(clearTimeout);
    anfitrion.temporizadores = [];
  }

  function empezarPartida() {
    const a = anfitrion;
    const activos = a.jugadores.filter((j) => j.conectado !== false);
    if (activos.length < a.juego.jugadores.min) {
      aviso(`Hacen falta al menos ${a.juego.jugadores.min} jugadores`);
      return;
    }
    limpiarTemporizadores();
    a.participantes = activos.map((j) => j.id);
    a.terminar = false;
    a.fase = 'jugando';
    a.estado = a.juego.iniciar(activos.map((j) => ({ ...j })), utilJuego());
    comprobarFin();
    refrescarAnfitrion(true);
  }

  function aplicarAccion(jugadorId, accion) {
    const a = anfitrion;
    try {
      a.estado = a.juego.accion(a.estado, jugadorId, accion, utilJuego()) || a.estado;
    } catch (err) {
      console.error('Error en el juego', err);
      return;
    }
    comprobarFin();
    refrescarAnfitrion();
  }

  function comprobarFin() {
    const a = anfitrion;
    if (a.terminar) {
      a.fase = 'fin';
      limpiarTemporizadores();
      a.ranking = (a.juego.puntuaciones ? a.juego.puntuaciones(a.estado) : [])
        .slice().sort((x, y) => y.puntos - x.puntos);
    }
  }

  function volverASala() {
    const a = anfitrion;
    limpiarTemporizadores();
    a.fase = 'sala';
    a.estado = null;
    a.jugadores = a.jugadores.filter((j) => j.conectado !== false);
    elegirCapitan();
    refrescarAnfitrion(true);
  }

  function cambiarJuego(id) {
    const j = Plataforma.juego(id);
    if (!j) return;
    anfitrion.juego = j;
    refrescarAnfitrion(true);
  }

  // Vista que recibe cada móvil.
  function vistaPara(id) {
    const a = anfitrion;
    const v = {
      t: 'vista', fase: a.fase, juegoId: a.juego.id, sinTele: a.sinTele, codigo: a.sala.codigo,
      jugadores: a.jugadores.map(({ id: jid, nombre, avatar, color, conectado }) => ({ id: jid, nombre, avatar, color, conectado })),
      capitanId: a.capitanId, tu: id,
    };
    if (a.fase === 'jugando') {
      v.participa = a.participantes.includes(id);
      if (v.participa) v.mando = a.juego.vistaJugador(a.estado, id, a.jugadores);
      if (a.sinTele) v.tablero = a.juego.vistaTablero(a.estado, a.jugadores);
    }
    if (a.fase === 'fin') v.ranking = a.ranking;
    return v;
  }

  let faseDibujada = null;
  function refrescarAnfitrion(forzar = false) {
    const a = anfitrion;
    if (!a || !a.sala) return;
    // Enviar a los móviles
    a.jugadores.forEach((j) => { if (!j.esLocal) a.sala.enviar(j.id, vistaPara(j.id)); });

    if (a.sinTele) {
      // El móvil anfitrión se dibuja como un jugador más (más el código de sala)
      dibujarJugador(vistaPara(a.local), (msg) => mensajeDeJugador(a.local, msg), forzar);
      return;
    }
    const clave = a.fase + ':' + a.juego.id;
    if (forzar || faseDibujada !== clave) { construirPantallaTele(); faseDibujada = clave; }
    actualizarPantallaTele();
  }

  // ---------------- Pantalla de tele ----------------
  function construirPantallaTele() {
    const a = anfitrion;
    const j = a.juego;
    const url = urlUnirse(a.sala.codigo);
    const barra = `<div class="barra-tele">
        <span class="mini-logo">🎲 ${escapar(CONFIG.nombre)}</span>
        <span class="codigo-mini">Sala <strong>${a.sala.codigo}</strong></span>
        <button class="boton-icono" id="btn-completa" title="Pantalla completa">⛶</button>
      </div>`;

    if (a.fase === 'sala') {
      app.className = 'vista-tele vista-sala';
      app.innerHTML = `${barra}
        <section class="sala-tele">
          <div class="tarjeta panel-unirse">
            <h2>¡Uníos con el móvil!</h2>
            <div class="qr">${qrSvg(url)}</div>
            <p>o entrad en <strong class="url">${escapar(url.replace(/^https?:\/\//, '').split('?')[0])}</strong><br>y escribid el código</p>
            <div class="codigo-grande">${a.sala.codigo.split('').map((l) => `<span>${l}</span>`).join('')}</div>
          </div>
          <div class="tarjeta panel-jugadores" style="--color:${j.color}">
            <div class="juego-elegido">
              <span class="emoji-juego">${j.emoji}</span>
              <div><h2>${escapar(j.nombre)}</h2><p>${j.jugadores.min}–${j.jugadores.max} jugadores</p></div>
              ${Plataforma.juegos().length > 1 ? `<select id="cambiar-juego" aria-label="Cambiar juego">
                ${Plataforma.juegos().map((x) => `<option value="${x.id}" ${x.id === j.id ? 'selected' : ''}>${x.emoji} ${escapar(x.nombre)}</option>`).join('')}</select>` : ''}
            </div>
            <ul class="lista-jugadores" id="lista-jugadores"></ul>
            <p class="ayuda" id="ayuda-sala"></p>
            <button class="boton boton-grande" id="btn-empezar">¡Empezar!</button>
          </div>
        </section>
        ${huecoAnuncio('sala')}`;
      $('#btn-empezar').addEventListener('click', empezarPartida);
      const sel = $('#cambiar-juego');
      if (sel) sel.addEventListener('change', () => cambiarJuego(sel.value));
    } else if (a.fase === 'jugando') {
      app.className = 'vista-tele vista-jugando';
      app.innerHTML = `${barra}<section class="tablero" id="tablero" style="--color:${j.color}"></section>`;
    } else {
      app.className = 'vista-tele vista-fin';
      app.innerHTML = `${barra}
        <section class="tarjeta fin-partida">
          <h1>🎉 ¡Fin de la partida! 🎉</h1>
          <div id="ranking"></div>
          <div class="botones">
            <button class="boton boton-grande" id="btn-otra">Otra partida</button>
            <button class="boton boton-secundario" id="btn-salir">Salir al menú</button>
          </div>
        </section>
        ${huecoAnuncio('entre-partidas')}`;
      $('#btn-otra').addEventListener('click', volverASala);
      $('#btn-salir').addEventListener('click', salirAnfitrion);
    }
    $('#btn-completa').addEventListener('click', pantallaCompleta);
  }

  function actualizarPantallaTele() {
    const a = anfitrion;
    if (a.fase === 'sala') {
      const capitan = a.jugadores.find((j) => j.id === a.capitanId);
      ponerHtml($('#lista-jugadores'), a.jugadores.length
        ? a.jugadores.map((j) => chipJugador(j, j.id === a.capitanId ? '<span class="corona" title="Puede empezar la partida">👑</span>' : '')).join('')
        : '<li class="vacio">Esperando jugadores…</li>');
      const faltan = a.juego.jugadores.min - a.jugadores.length;
      $('#ayuda-sala').textContent = faltan > 0
        ? `Faltan ${faltan} jugador${faltan > 1 ? 'es' : ''} para empezar`
        : `Pulsa ¡Empezar! aquí o desde el móvil de ${capitan ? capitan.nombre : 'un jugador'} 👑`;
      $('#btn-empezar').disabled = faltan > 0;
    } else if (a.fase === 'jugando') {
      a.juego.pintarTablero($('#tablero'), a.juego.vistaTablero(a.estado, a.jugadores), { jugadores: a.jugadores, sinTele: false });
    } else {
      $('#ranking').innerHTML = pantallaRanking(a.ranking, a.jugadores);
    }
  }

  function salirAnfitrion() {
    if (anfitrion) {
      limpiarTemporizadores();
      anfitrion.jugadores.forEach((j) => { if (!j.esLocal) anfitrion.sala.enviar(j.id, { t: 'cerrada' }); });
      setTimeout(() => anfitrion.sala.cerrar(), 300);
      window.removeEventListener('beforeunload', avisoSalir);
    }
    setTimeout(() => { location.href = location.pathname + (params.get('servidor') ? '?servidor=' + params.get('servidor') : ''); }, 400);
  }

  // ======================================================================
  //  JUGADOR: el móvil como mando (también lo usa el anfitrión sin tele)
  // ======================================================================
  let conexionJugador = null;

  function verUnirse(codigo) {
    app.className = 'vista-unirse';
    app.innerHTML = `
      <header class="cabecera compacta"><div class="logo"><span class="logo-dado">🎲</span><h1>${escapar(CONFIG.nombre)}</h1></div></header>
      ${codigo ? `<p class="sala-destino">Vas a entrar en la sala <strong>${escapar(codigo)}</strong></p>` : ''}
      ${formularioPerfil({ titulo: '¡Únete a la partida!', boton: '¡Entrar!', conCodigo: !codigo })}`;
    $('#form-perfil').addEventListener('submit', (e) => {
      e.preventDefault();
      const { perfil, codigo: c } = leerPerfil(e.target);
      const sala = codigo || c;
      if (!/^[A-Z]{4}$/.test(sala)) { aviso('El código tiene 4 letras'); return; }
      conectarJugador(sala, perfil);
    });
  }

  function conectarJugador(codigo, perfil) {
    app.className = 'vista-cargando';
    app.innerHTML = `<div class="cargando"><span class="dado-girando">🎲</span>
      <p id="txt-cargando">Entrando en la sala…</p><p class="ayuda" id="txt-detalle"></p></div>`;
    const textos = {
      servidor: 'Conectando…',
      buscando: `Buscando la sala ${codigo}…`,
      lento: 'Está tardando más de lo normal… seguimos intentándolo',
    };
    let ultimaVista = null;
    conexionJugador = Red.unirse(codigo, perfil, {
      alMensaje: (msg) => {
        if (!msg) return;
        if (msg.t === 'vista') { ultimaVista = msg; dibujarJugador(msg, (m) => conexionJugador.enviar(m)); }
        else if (msg.t === 'lleno') mensajeFinal('😅 La sala está llena', 'Ya no caben más jugadores en esta partida.');
        else if (msg.t === 'cerrada') mensajeFinal('👋 La partida ha terminado', 'El anfitrión ha cerrado la sala. ¡Gracias por jugar!');
      },
      alEstado: (estado) => {
        if (!ultimaVista && textos[estado] && $('#txt-cargando')) $('#txt-cargando').textContent = textos[estado];
        if (estado === 'no-existe') mensajeFinal('🤔 No encontramos esa sala', 'Revisa el código que aparece en la pantalla e inténtalo otra vez.', true);
        else if (estado === 'sin-servidor') mensajeFinal('📡 Sin conexión', 'No hemos podido conectar con el servidor. Comprueba que el móvil tiene internet.', true);
        else if (estado === 'reconectando' && ultimaVista) aviso('Reconectando…', 1500);
        else if (estado === 'perdido') {
          if (ultimaVista) mensajeFinal('📡 Se perdió la conexión', 'No hemos podido volver a conectar con la sala.', true);
          else mensajeFinal('😕 No conseguimos entrar en la sala',
            'La sala existe, pero tu móvil no logra conectar con la pantalla. Prueba a recargar la página de la tele y volver a escanear. Si sigue fallando, avísanos con el dato técnico de abajo.', true, true);
        }
      },
    });
  }

  // Comprueba qué tipos de conexión puede preparar este dispositivo (para diagnosticar fallos).
  async function diagnosticoRed() {
    const tipos = new Set();
    try {
      const pc = new RTCPeerConnection({ iceServers: await Red.servidoresIce() });
      pc.createDataChannel('prueba');
      pc.onicecandidate = (e) => { if (e.candidate) tipos.add(e.candidate.type || (e.candidate.candidate.match(/ typ (\w+)/) || [])[1]); };
      await pc.setLocalDescription(await pc.createOffer());
      await new Promise((r) => setTimeout(r, 5000));
      pc.close();
    } catch (err) { return 'error: ' + err.message; }
    const t = [...tipos].filter(Boolean);
    return `red: ${t.join(', ') || 'ninguna'} · relay ${t.includes('relay') ? 'sí' : 'no'}`;
  }

  function mensajeFinal(titulo, texto, reintentar = false, conDiagnostico = false) {
    if (conexionJugador) conexionJugador.salir();
    app.className = 'vista-unirse';
    app.innerHTML = `<div class="tarjeta centro"><h2>${titulo}</h2><p>${texto}</p>
      ${reintentar ? '<button class="boton" id="otra-vez">Volver a intentarlo</button>' : ''}
      <a class="boton boton-secundario" href="${location.pathname}">Ir al inicio</a>
      ${conDiagnostico ? '<p class="ayuda" id="diagnostico">Comprobando la red…</p>' : ''}</div>`;
    if (reintentar) $('#otra-vez').addEventListener('click', () => location.reload());
    if (conDiagnostico) diagnosticoRed().then((d) => { const el = $('#diagnostico'); if (el) el.textContent = d; });
  }

  let claveJugador = null;
  function dibujarJugador(v, enviar, forzar = false) {
    const juego = Plataforma.juego(v.juegoId);
    if (!juego) { mensajeFinal('🧩 Juego no disponible', 'Recarga la página para tener la última versión.', true); return; }
    const yo = v.jugadores.find((j) => j.id === v.tu) || { avatar: '🙂', nombre: '', color: '#fff' };
    const soyCapitan = v.capitanId === v.tu;
    const clave = [v.fase, v.juegoId, v.participa, soyCapitan].join(':');
    const reconstruir = forzar || clave !== claveJugador;
    claveJugador = clave;
    const cabecera = `<div class="barra-movil" style="--color:${yo.color}">
        <span class="avatar">${yo.avatar}</span><span class="nombre">${escapar(yo.nombre)}</span>
        <span class="codigo-mini">Sala <strong>${v.codigo}</strong></span></div>`;

    if (v.fase === 'sala') {
      if (reconstruir) {
        app.className = 'vista-movil vista-espera';
        app.innerHTML = `${cabecera}
          <section class="tarjeta espera" style="--color:${juego.color}">
            <span class="emoji-juego grande">${juego.emoji}</span>
            <h2>${escapar(juego.nombre)}</h2>
            <p id="txt-espera"></p>
            ${v.sinTele ? `<div class="invitar"><div class="qr">${qrSvg(urlUnirse(v.codigo))}</div>
              <p>Que los demás escaneen el código o escriban <strong>${v.codigo}</strong></p></div>` : ''}
            <ul class="lista-jugadores" id="lista-jugadores"></ul>
            ${soyCapitan ? '<button class="boton boton-grande" id="btn-empezar">¡Empezar!</button>' : ''}
          </section>`;
        const b = $('#btn-empezar');
        if (b) b.addEventListener('click', () => enviar({ t: 'empezar' }));
      }
      const faltan = juego.jugadores.min - v.jugadores.length;
      ponerHtml($('#lista-jugadores'), v.jugadores.map((j) => chipJugador(j, j.id === v.capitanId ? '<span class="corona">👑</span>' : '')).join(''));
      $('#txt-espera').textContent = faltan > 0
        ? `Esperando a más jugadores (faltan ${faltan})…`
        : soyCapitan ? '¡Todo listo! Pulsa empezar cuando estéis preparados.' : '¡Todo listo! Esperando a que empiece la partida…';
      const b = $('#btn-empezar');
      if (b) b.disabled = faltan > 0;
    } else if (v.fase === 'jugando') {
      if (reconstruir) {
        app.className = 'vista-movil vista-mando' + (v.sinTele ? ' con-tablero' : '');
        app.innerHTML = `${cabecera}
          ${v.sinTele ? `<section class="tablero compacto" id="tablero" style="--color:${juego.color}"></section>` : ''}
          <section class="mando" id="mando" style="--color:${yo.color}"></section>`;
      }
      const ctx = { jugadores: v.jugadores, jugadorId: v.tu, sinTele: v.sinTele };
      if (v.sinTele && v.tablero) juego.pintarTablero($('#tablero'), v.tablero, { ...ctx, compacto: true });
      if (v.participa) juego.pintarMando($('#mando'), v.mando, (accion) => enviar({ t: 'accion', accion }), ctx);
      else $('#mando').innerHTML = '<div class="tarjeta centro"><h2>⏳ Partida en curso</h2><p>Entrarás en la siguiente partida.</p></div>';
    } else if (v.fase === 'fin') {
      app.className = 'vista-movil vista-fin';
      app.innerHTML = `${cabecera}
        <section class="tarjeta fin-partida">
          <h2>🎉 ¡Fin de la partida!</h2>
          ${pantallaRanking(v.ranking || [], v.jugadores)}
          ${soyCapitan ? '<button class="boton boton-grande" id="btn-otra">Otra partida</button>' : '<p>Esperando a que alguien elija otra partida…</p>'}
          ${anfitrion && anfitrion.sinTele ? '<button class="boton boton-secundario" id="btn-salir">Salir al menú</button>' : ''}
        </section>`;
      const b = $('#btn-otra');
      if (b) b.addEventListener('click', () => enviar({ t: 'otra' }));
      const s = $('#btn-salir');
      if (s) s.addEventListener('click', salirAnfitrion);
    }
  }

  // ---------------- Navegación ----------------
  function enrutar() {
    if (anfitrion || conexionJugador) return; // en partida no se navega
    const sala = params.get('sala');
    if (sala) { verUnirse(sala.toUpperCase().slice(0, 4)); return; }
    const h = location.hash;
    if (h === '#/unirse') verUnirse(null);
    else if (h.startsWith('#/juego/')) verElegirModo(h.slice(8));
    else verCatalogo();
  }

  window.addEventListener('hashchange', enrutar);
  enrutar();
})();
