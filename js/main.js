'use strict';
/* =========================================================
   Aplicación: navegación, inicio y misiones
   ========================================================= */

const App = {
  current: 'inicio',
  inGame: false,

  init() {
    State.load();
    initPreview();
    $$('#nav [data-view]').forEach(b => b.onclick = () => App.show(b.dataset.view));
    State.onChange(() => App.updateHeader());
    App.updateHeader();
    Sfx.updateButton();
    $('#sound-toggle').onclick = () => Sfx.toggle();
    Sprites3D.updateButton();
    $('#sprites-toggle').onclick = () => Sprites3D.toggle();
    Fullscreen.init();
    // M: silenciar / activar el sonido · F: pantalla completa · S: sprites 3D (fuera de campos de texto)
    document.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target.matches && e.target.matches('input, textarea, select'))) return;
      if (e.key === 'm' || e.key === 'M') Sfx.toggle();
      else if (e.key === 'f' || e.key === 'F') Fullscreen.toggle();
      else if (e.key === 's' || e.key === 'S') Sprites3D.toggle();
    });
    App.show('inicio');
  },

  updateHeader() {
    $('#points').innerHTML = State.data.started ? pointsHTML(State.data.points) : '';
    const n = State.claimableCount();
    const badge = $('#mission-badge');
    badge.textContent = n;
    badge.style.display = n ? 'inline-flex' : 'none';
  },

  show(view) {
    hidePreview();
    if (!State.data.started && view !== 'inicio') view = 'inicio';
    const changed = App.current !== view;
    App.current = view;
    $$('#nav [data-view]').forEach(b => {
      const on = b.dataset.view === view;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    const root = $('#view');
    root.className = 'view-' + view;
    switch (view) {
      case 'inicio': renderHome(root); break;
      case 'jugar': App.inGame && GameUI.g ? rerender() : renderPlaySetup(root); break;
      case 'sobres': renderPacks(root); break;
      case 'coleccion': renderCollection(root); break;
      case 'mazo': renderDeck(root); break;
      case 'misiones': renderMissions(root); break;
    }
    document.body.classList.toggle('no-nav', !State.data.started);
    $('#nav').classList.toggle('hidden', !State.data.started);
    if (changed) {
      root.classList.add('view-enter');
      window.scrollTo(0, 0);
    }
  },
};

/* Cabecera de sección reutilizable */
function pageHead(ic, title, sub = '', extra = '') {
  return `<header class="page-head">
    <div class="page-title"><span class="page-ic">${icon(ic)}</span><div><h2>${title}</h2>${sub ? `<p class="muted">${sub}</p>` : ''}</div></div>
    ${extra ? `<div class="page-extra">${extra}</div>` : ''}
  </header>`;
}

/* Línea evolutiva completa de un Pokémon básico */
function evoLine(id) {
  const line = [id];
  let next;
  while ((next = CARD_LIST.find(c => c.kind === 'pokemon' && c.evo === line[line.length - 1]))) line.push(next.id);
  return line;
}

/* Abanico decorativo de cartas */
function cardFan(ids) {
  const n = ids.length;
  return `<div class="card-fan" aria-hidden="true">${ids.map((id, i) => {
    const off = i - (n - 1) / 2;
    return `<div class="fan-card" style="--off:${off};--i:${i}">${renderCard(id, { size: 'md' })}</div>`;
  }).join('')}</div>`;
}

/* ---------------- Inicio ---------------- */
function renderHome(root) {
  const d = State.data;
  if (!d.started) {
    root.innerHTML = `
      <section class="hero hero-intro">
        <span class="eyebrow">${icon('sparkles')} Juego de cartas coleccionables</span>
        <h1>Duelo de <span>Entrenadores</span></h1>
        <p class="lead">Invoca Pokémon con energía, evoluciónalos, lanza movimientos y deja a tu rival sin PS. Gana duelos y cumple misiones para abrir sobres y completar tu colección.</p>
      </section>
      <section class="starter-section" aria-labelledby="starter-title">
        <h2 id="starter-title" class="section-title">Elige tu mazo inicial</h2>
        <p class="muted center">Cada mazo trae 40 cartas listas para jugar y su línea evolutiva completa. Además empiezas con ${pointsHTML(300)}.</p>
        <div class="starter-grid">
          ${Object.entries(STARTERS).map(([t, st]) => `
            <button class="starter" data-starter="${t}" style="--tc:${TYPES[t].color}">
              ${cardFan(evoLine(st.mascot))}
              <span class="starter-info">
                <span class="starter-name">${typeIcon(t)} ${st.name}</span>
                <span class="small muted">${evoLine(st.mascot).map(id => CARDS[id].name).join(' → ')}</span>
              </span>
              <span class="starter-cta">Elegir ${icon('arrowRight')}</span>
            </button>`).join('')}
        </div>
      </section>
      ${rulesHTML()}`;
    $$('[data-starter]', root).forEach(b => b.onclick = () => {
      State.chooseStarter(b.dataset.starter);
      toast(`¡Has elegido el ${STARTERS[b.dataset.starter].name}! Ya puedes abrir tus primeros sobres.`, 'good');
      App.show('inicio');
    });
    return;
  }

  const s = d.stats;
  const claim = State.claimableCount();
  const total = collectibleCards().length;
  const unique = State.uniqueOwned();
  const games = s.wins + s.losses;
  const winRate = games ? Math.round(s.wins / games * 100) : 0;
  const deckOk = !State.deckProblems().length;
  const showcase = Object.keys(d.collection)
    .filter(id => d.collection[id] > 0 && CARDS[id] && CARDS[id].kind === 'pokemon')
    .sort((a, b) => RARITIES[CARDS[b].rarity].order - RARITIES[CARDS[a].rarity].order || costTotal(CARDS[b].cost) - costTotal(CARDS[a].cost))
    .slice(0, 3);
  const cheapest = Math.min(...Object.values(PACKS).map(p => p.cost));

  const tile = (go, ic, title, desc, meta, accent) => `
    <button class="tile" data-go="${go}" style="--accent-c:${accent}">
      <span class="tile-ic">${icon(ic)}</span>
      <span class="tile-body"><span class="tile-title">${title}</span><span class="tile-desc">${desc}</span></span>
      <span class="tile-meta">${meta}</span>
    </button>`;

  root.innerHTML = `
    <section class="hero hero-home">
      <div class="hero-copy">
        <span class="eyebrow">${icon('trophy')} ${s.wins ? `${s.wins} ${s.wins === 1 ? 'victoria' : 'victorias'} · ${winRate}% de acierto` : 'Tu primer duelo te espera'}</span>
        <h1>Duelo de <span>Entrenadores</span></h1>
        <p class="lead">${deckOk ? 'Tu mazo está listo. Elige rival y demuestra quién manda en el tablero.' : 'Tu mazo necesita ajustes antes de jugar.'}</p>
        <div class="hero-ctas">
          <button class="btn primary xl" data-go="${deckOk ? 'jugar' : 'mazo'}">${icon(deckOk ? 'swords' : 'deck')} ${deckOk ? 'Jugar duelo' : 'Arreglar mazo'}</button>
          <button class="btn ghost xl" data-go="sobres">${icon('gift')} Abrir sobres</button>
        </div>
      </div>
      ${showcase.length ? cardFan(showcase) : ''}
    </section>

    <section class="kpis" aria-label="Resumen">
      <div class="kpi"><span class="kpi-ic gold">${icon('coin')}</span><div><div class="kpi-n">${d.points}</div><div class="kpi-l">Puntos</div></div></div>
      <div class="kpi"><span class="kpi-ic green">${icon('trophy')}</span><div><div class="kpi-n">${s.wins}<small> / ${games}</small></div><div class="kpi-l">Victorias</div></div></div>
      <div class="kpi"><span class="kpi-ic blue">${icon('layers')}</span><div class="grow"><div class="kpi-n">${unique}<small> / ${total}</small></div><div class="kpi-l">Colección</div><div class="bar thin"><div style="width:${unique / total * 100}%"></div></div></div></div>
      <div class="kpi"><span class="kpi-ic purple">${icon('missions')}</span><div><div class="kpi-n">${claim}</div><div class="kpi-l">Recompensas por cobrar</div></div></div>
    </section>

    <section class="tiles">
      ${tile('sobres', 'gift', 'Sobres', 'Kanto, Johto y Premium', d.points >= cheapest ? `<span class="chip ok">Puedes abrir ${Math.floor(d.points / cheapest)}</span>` : `<span class="chip">Desde ${cheapest}</span>`, '#f59e0b')}
      ${tile('coleccion', 'layers', 'Colección', 'Todas tus cartas y duplicados', `<span class="chip">${Math.round(unique / total * 100)}%</span>`, '#3b82f6')}
      ${tile('mazo', 'deck', 'Mazo', 'Construye y ajusta tu estrategia', deckOk ? `<span class="chip ok">${icon('check')} Listo</span>` : '<span class="chip bad">Revisar</span>', '#8b5cf6')}
      ${tile('misiones', 'missions', 'Misiones', 'Retos diarios y logros', claim ? `<span class="chip gold">${claim} por cobrar</span>` : '<span class="chip">Al día</span>', '#10b981')}
    </section>

    ${rulesHTML()}

    <section class="panel settings">
      <details>
        <summary>${icon('sliders')} <span>Ajustes</span></summary>
        <div class="settings-body">
          <div>
            <b>Borrar partida guardada</b>
            <p class="small muted">Elimina puntos, colección, mazo, misiones y logros de este navegador. No se puede deshacer.</p>
          </div>
          <button class="btn danger" data-reset>${icon('trash')} Borrar datos</button>
        </div>
      </details>
    </section>`;
  $$('[data-go]', root).forEach(b => b.onclick = () => App.show(b.dataset.go));
  $('[data-reset]', root).onclick = () => confirmModal(
    'Se borrarán tus puntos, colección, mazo y progreso. Esta acción no se puede deshacer.',
    () => {
      State.reset();
      GameUI.g = null; App.inGame = false;
      App.show('inicio');
      toast('Partida borrada. ¡Empieza de nuevo!', 'good');
    },
    { title: '¿Borrar todos los datos?', yes: 'Sí, borrar todo', danger: true });
}

function rulesHTML() {
  return `
    <section class="panel rules">
      <details>
        <summary>${icon('book')} <span>Cómo se juega</span><span class="muted small summary-hint">Reglas, tipos y habilidades</span></summary>
        <div class="rules-grid">
          <div>
            <h4>Objetivo</h4>
            <p>Cada entrenador empieza con <b>${START_LIFE} PV</b> y 7 cartas. Ganas si los PV del rival llegan a 0, o si tiene que robar con el mazo vacío.</p>
            <h4>Antes de empezar</h4>
            <p>Se lanza una <b>moneda</b>: si aciertas cara o cruz, empiezas tú. Luego, en el <b>turno 0</b>, los dos colocáis gratis hasta 3 Pokémon básicos (el primero va a la casilla de ataque). Quien empieza no puede atacar en su primer turno.</p>
            <h4>Tu turno</h4>
            <ol>
              <li>Enderezas tus cartas y robas 1 carta.</li>
              <li><b>Fase principal:</b> juega 1 Energía por turno y cartas pagando su coste.</li>
              <li><b>Ataque:</b> tu Pokémon de la casilla de ataque golpea al atacante rival (1 vez por turno), que no devuelve el golpe. Si lo derrota, el <b>daño sobrante</b> va a los PV del rival.</li>
              <li>Puedes seguir jugando cartas y terminar el turno. El daño de los Pokémon <b>no se cura</b> solo.</li>
            </ol>
            <h4>El tablero</h4>
            <p>7 casillas: la <b>casilla de ataque</b> arriba y <b>6 de banquillo</b> (2 filas de 3). Los Pokémon nuevos van al banquillo (o a la casilla de ataque si está vacía). Con la casilla vacía, sube gratis uno del banquillo. Cambiar de atacante cuesta 1 energía (una vez por turno). Si el rival no tiene atacante, le golpeas directamente.</p>
          </div>
          <div>
            <h4>Tipos de carta</h4>
            <p><b>Energía</b>: se gira para pagar costes. Los símbolos de tipo exigen energía de ese tipo; el número se paga con cualquiera.</p>
            <p><b>Pokémon</b>: tienen <span class="lg-badge atk">ATK</span> (daño que hacen) y <span class="lg-badge hp">PS</span> (vida). Caen K.O. si reciben tanto daño como sus PS. No pueden atacar el turno que entran (salvo con Prisa).</p>
            <p><b>Pokémon de apoyo</b>: no atacan, pero tienen una habilidad <b>pasiva</b> que funciona mientras estén en juego (curarte, mejorar a tus Pokémon, dar energía…). Pueden ocupar la casilla de ataque para aguantar golpes.</p>
            <p><b>Evoluciones</b> (Fase 1 y 2): se juegan encima de su preevolución. Curan su daño y pueden atacar si la preevolución ya podía.</p>
            <p><b>Movimientos (MT)</b> y <b>Entrenadores</b>: efectos de un solo uso.</p>
            <p><b>Pokémon EX</b>: muy poderosos, pero si caen su entrenador pierde 3 PV.</p>
          </div>
          <div>
            <h4>Debilidades</h4>
            <p>En combate, un Pokémon inflige <b>doble daño</b> a un tipo débil:</p>
            ${weaknessTable()}
            <h4>Habilidades</h4>
            <dl class="kw-list">${Object.values(KEYWORDS).map(k => `<dt>${k.icon} ${k.name}</dt><dd>${k.desc}</dd>`).join('')}</dl>
          </div>
        </div>
      </details>
    </section>`;
}

/* ---------------- Misiones ---------------- */
function missionRow({ title, desc = '', progress, goal, reward, state, action = '', ic }) {
  const pct = Math.min(100, progress / goal * 100);
  return `<li class="mission ${state}">
    <span class="mission-ic">${icon(state === 'claimed' ? 'check' : ic)}</span>
    <div class="mission-text">
      <div class="mission-title">${title}</div>
      ${desc ? `<div class="small muted">${desc}</div>` : ''}
      <div class="mission-progress-row">
        <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${Math.min(progress, goal)}" aria-label="Progreso"><div style="width:${pct}%"></div></div>
        <span class="mission-count">${Math.min(progress, goal)}/${goal}</span>
      </div>
    </div>
    <div class="mission-reward">${pointsHTML(reward)}</div>
    <div class="mission-btns">${action}</div>
  </li>`;
}

function renderMissions(root) {
  State.ensureDaily();
  const daily = State.data.daily;
  const dailyHTML = daily.missions.map((m, i) => {
    const t = DAILY_TEMPLATES.find(x => x.id === m.id);
    const done = m.progress >= t.goal;
    const state = m.claimed ? 'claimed' : done ? 'done' : '';
    const action = m.claimed ? '<span class="chip ok">Cobrada</span>'
      : done ? `<button class="btn primary" data-claim="${i}">Cobrar</button>`
      : `<button class="btn icon-btn ghost" data-reroll="${i}" ${daily.rerolled ? 'disabled' : ''} title="${daily.rerolled ? 'Ya has cambiado una misión hoy' : 'Cambiar esta misión (1 vez al día)'}" aria-label="Cambiar misión">${icon('refresh')}</button>`;
    return missionRow({ title: t.text, progress: m.progress, goal: t.goal, reward: t.reward, state, action, ic: 'target' });
  }).join('');

  const achList = ACHIEVEMENTS.map(a => {
    const val = State.getStat(a.stat);
    const claimed = State.data.achievements[a.id];
    const done = val >= a.goal;
    return { a, val, claimed, done };
  }).sort((x, y) => (y.done && !y.claimed) - (x.done && !x.claimed) || (x.claimed ? 1 : 0) - (y.claimed ? 1 : 0));
  const achDone = achList.filter(x => x.claimed).length;
  const achHTML = achList.map(({ a, val, claimed, done }) => missionRow({
    title: a.text, desc: a.desc, progress: val, goal: a.goal, reward: a.reward, ic: 'medal',
    state: claimed ? 'claimed' : done ? 'done' : '',
    action: claimed ? '' : done ? `<button class="btn primary" data-ach="${a.id}">Cobrar</button>` : '',
  })).join('');

  root.innerHTML = `
    ${pageHead('missions', 'Misiones', 'Completa retos para ganar puntos y abrir más sobres.')}
    <div class="two-col">
      <div>
        <section class="panel">
          <div class="panel-head"><h3>Misiones diarias</h3><span class="chip">${icon('hourglass')} Se renuevan cada día</span></div>
          <p class="small muted">Puedes cambiar una misión al día con el botón ${icon('refresh')}.</p>
          <ul class="missions">${dailyHTML}</ul>
        </section>
        <section class="panel">
          <div class="panel-head"><h3>Logros</h3><span class="chip">${achDone}/${ACHIEVEMENTS.length} conseguidos</span></div>
          <ul class="missions">${achHTML}</ul>
        </section>
      </div>
      <aside class="panel side-info">
        <h3>Cómo conseguir puntos</h3>
        <table class="reward-table">
          <thead><tr><th>Dificultad</th><th>Victoria</th><th>Derrota</th></tr></thead>
          <tbody>${Object.values(REWARDS).map(r => `<tr><td>${r.name}</td><td>${pointsHTML(r.win)}</td><td>${pointsHTML(r.loss)}</td></tr>`).join('')}</tbody>
        </table>
        <ul class="tips">
          <li>${icon('target')} Completa misiones diarias y logros.</li>
          <li>${icon('refresh')} Recicla cartas duplicadas desde la Colección.</li>
        </ul>
      </aside>
    </div>`;
  $$('[data-claim]', root).forEach(b => b.onclick = () => {
    const pts = State.claimMission(+b.dataset.claim);
    if (pts) { toast(`+${pts} puntos · ¡Misión completada!`, 'gold'); Sfx.play('reward'); }
    renderMissions(root);
  });
  $$('[data-reroll]', root).forEach(b => b.onclick = () => { State.rerollMission(+b.dataset.reroll); renderMissions(root); toast('Misión cambiada.', 'good'); });
  $$('[data-ach]', root).forEach(b => b.onclick = () => {
    const pts = State.claimAchievement(b.dataset.ach);
    if (pts) { toast(`+${pts} puntos · ¡Logro desbloqueado!`, 'gold'); Sfx.play('reward'); }
    renderMissions(root);
  });
}

/* ---------------- Pantalla completa ---------------- */
const Fullscreen = {
  supported() {
    const d = document.documentElement;
    return !!(document.fullscreenEnabled || document.webkitFullscreenEnabled) && !!(d.requestFullscreen || d.webkitRequestFullscreen);
  },
  active() { return !!(document.fullscreenElement || document.webkitFullscreenElement); },
  toggle() {
    if (!Fullscreen.supported()) { toast('Tu navegador no permite pantalla completa.', 'warn'); return; }
    const d = document.documentElement;
    const req = Fullscreen.active()
      ? (document.exitFullscreen || document.webkitExitFullscreen).call(document)
      : (d.requestFullscreen || d.webkitRequestFullscreen).call(d, { navigationUI: 'hide' });
    if (req && req.catch) req.catch(() => toast('No se pudo cambiar a pantalla completa.', 'warn'));
  },
  update() {
    const b = $('#fullscreen-toggle');
    if (!b) return;
    const on = Fullscreen.active();
    b.innerHTML = icon(on ? 'minimize' : 'maximize');
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', on ? 'Salir de pantalla completa' : 'Pantalla completa');
    b.title = (on ? 'Salir de pantalla completa' : 'Pantalla completa') + ' (F)';
    document.body.classList.toggle('is-fullscreen', on);
  },
  init() {
    const b = $('#fullscreen-toggle');
    if (!b) return;
    if (!Fullscreen.supported()) { b.hidden = true; return; }
    b.onclick = () => Fullscreen.toggle();
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(ev => document.addEventListener(ev, Fullscreen.update));
    Fullscreen.update();
  },
};

document.addEventListener('DOMContentLoaded', () => App.init());
