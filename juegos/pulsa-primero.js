// Juego de prueba: "¡Pulsa primero!"
// Sirve para comprobar que la tele y los móviles están bien conectados.
Plataforma.registrarJuego({
  id: 'pulsa-primero',
  nombre: '¡Pulsa primero!',
  emoji: '⚡',
  color: '#ffd23f',
  descripcion: 'Juego de reflejos: cuando la pantalla diga ¡YA!, el primero en pulsar gana el punto.',
  comoJugar: 'Espera con el dedo preparado. Cuando aparezca ¡YA!, pulsa el botón de tu móvil lo más rápido posible. Si pulsas antes de tiempo, pierdes un punto. Gana quien tenga más puntos tras 5 rondas.',
  jugadores: { min: 1, max: 8 },
  duracion: '2 min',
  edad: '+4',

  RONDAS: 5,

  iniciar(jugadores, util) {
    const estado = {
      ronda: 1,
      fase: 'preparados', // preparados | ya | resultado
      puntos: Object.fromEntries(jugadores.map((j) => [j.id, 0])),
      ganador: null,
      tempraneros: [],
      token: 0,
    };
    this.programarYa(estado, util);
    return estado;
  },

  programarYa(estado, util) {
    estado.token++;
    util.programar(2000 + Math.random() * 3000, { tipo: 'ya', token: estado.token });
  },

  accion(estado, jugadorId, accion, util) {
    // Acciones automáticas (temporizadores)
    if (jugadorId === null) {
      if (accion.token !== estado.token) return estado;
      if (accion.tipo === 'ya' && estado.fase === 'preparados') {
        estado.fase = 'ya';
        estado.token++;
        util.programar(5000, { tipo: 'nadie', token: estado.token });
      } else if (accion.tipo === 'nadie' && estado.fase === 'ya') {
        estado.fase = 'resultado';
        estado.ganador = null;
        estado.token++;
        util.programar(2500, { tipo: 'siguiente', token: estado.token });
      } else if (accion.tipo === 'siguiente') {
        if (estado.ronda >= this.RONDAS) { util.terminar(); return estado; }
        estado.ronda++;
        estado.fase = 'preparados';
        estado.ganador = null;
        estado.tempraneros = [];
        this.programarYa(estado, util);
      }
      return estado;
    }

    // Acciones de jugadores
    if (accion.tipo !== 'pulsar') return estado;
    if (estado.fase === 'preparados' && !estado.tempraneros.includes(jugadorId)) {
      estado.tempraneros.push(jugadorId);
      estado.puntos[jugadorId] -= 1;
    } else if (estado.fase === 'ya') {
      estado.fase = 'resultado';
      estado.ganador = jugadorId;
      estado.puntos[jugadorId] += 1;
      estado.token++;
      util.programar(2500, { tipo: 'siguiente', token: estado.token });
    }
    return estado;
  },

  vistaTablero(estado) {
    return { ...estado };
  },

  vistaJugador(estado, jugadorId) {
    return {
      fase: estado.fase,
      puntos: estado.puntos[jugadorId],
      temprano: estado.tempraneros.includes(jugadorId),
      gane: estado.ganador === jugadorId,
    };
  },

  puntuaciones(estado) {
    return Object.entries(estado.puntos).map(([id, puntos]) => ({ id, puntos }));
  },

  pintarTablero(el, v, ctx) {
    const { escapar } = Plataforma;
    const porId = Object.fromEntries(ctx.jugadores.map((j) => [j.id, j]));
    const ganador = porId[v.ganador];
    let centro;
    if (v.fase === 'preparados') centro = '<div class="pp-senal pp-espera">Preparados…</div>';
    else if (v.fase === 'ya') centro = '<div class="pp-senal pp-ya">¡YA!</div>';
    else centro = ganador
      ? `<div class="pp-senal pp-gana" style="--color:${ganador.color}">${ganador.avatar} ¡${escapar(ganador.nombre)}!</div>`
      : '<div class="pp-senal pp-espera">¡Nadie pulsó! 😴</div>';

    const marcador = Object.entries(v.puntos)
      .map(([id, p]) => ({ j: porId[id], p }))
      .filter((x) => x.j)
      .map(({ j, p }) => `<li class="chip-jugador ${v.tempraneros.includes(j.id) ? 'pp-fallo' : ''}" style="--color:${j.color}">
        <span class="avatar">${j.avatar}</span><span class="nombre">${escapar(j.nombre)}</span><span class="pp-puntos">${p}</span></li>`)
      .join('');

    el.innerHTML = `
      <div class="pp-tablero ${ctx.compacto ? 'compacto' : ''}">
        <p class="pp-ronda">Ronda ${v.ronda} de ${this.RONDAS}</p>
        ${centro}
        <ul class="lista-jugadores pp-marcador">${marcador}</ul>
      </div>`;
  },

  pintarMando(el, v, enviar) {
    let texto = 'Espera…';
    let clase = 'pp-boton-espera';
    if (v.fase === 'ya') { texto = '¡PULSA!'; clase = 'pp-boton-ya'; }
    else if (v.fase === 'resultado') { texto = v.gane ? '¡Punto para ti! 🎉' : 'Siguiente ronda…'; clase = 'pp-boton-fin'; }
    else if (v.temprano) { texto = '¡Muy pronto! −1'; clase = 'pp-boton-fallo'; }

    el.innerHTML = `
      <div class="pp-mando">
        <button class="pp-boton ${clase}" id="pp-pulsar">${texto}</button>
        <p class="pp-mis-puntos">Tus puntos: <strong>${v.puntos}</strong></p>
      </div>`;
    const b = el.querySelector('#pp-pulsar');
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (navigator.vibrate) navigator.vibrate(30);
      enviar({ tipo: 'pulsar' });
    });
  },
});
