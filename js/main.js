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
    App.show(State.data.started ? 'inicio' : 'inicio');
  },

  updateHeader() {
    $('#points').innerHTML = pointsHTML(State.data.points);
    const n = State.claimableCount();
    const badge = $('#mission-badge');
    badge.textContent = n;
    badge.style.display = n ? 'inline-block' : 'none';
  },

  show(view) {
    hidePreview();
    if (!State.data.started && view !== 'inicio') view = 'inicio';
    App.current = view;
    $$('#nav [data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === view));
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
    $('#nav').classList.toggle('hidden', !State.data.started);
    window.scrollTo(0, 0);
  },
};

/* ---------------- Inicio ---------------- */
function renderHome(root) {
  const d = State.data;
  if (!d.started) {
    root.innerHTML = `
      <section class="panel hero">
        <h1>⚡ Duelo de Entrenadores</h1>
        <p class="lead">Un juego de cartas estratégico con Pokémon: invoca criaturas con energía, evoluciónalas, lanza movimientos y reduce a 0 los PV de tu rival.</p>
        <h2>Elige tu mazo inicial</h2>
        <div class="starter-grid">
          ${Object.entries(STARTERS).map(([t, st]) => `
            <button class="starter" data-starter="${t}" style="--tc:${TYPES[t].color}">
              ${renderCard(st.mascot, { size: 'md' })}
              <div class="starter-name">${TYPES[t].icon} ${st.name}</div>
              <div class="small muted">Incluye a ${CARDS[st.mascot].name} y su línea evolutiva completa</div>
            </button>`).join('')}
        </div>
        <p class="muted small">Empiezas con 300 🪙 para abrir tus primeros sobres.</p>
      </section>
      ${rulesHTML()}`;
    $$('[data-starter]', root).forEach(b => b.onclick = () => {
      State.chooseStarter(b.dataset.starter);
      toast(`¡Has elegido el ${STARTERS[b.dataset.starter].name}! Tienes 300 🪙 para abrir sobres.`, 'good');
      App.show('inicio');
    });
    return;
  }
  const s = d.stats;
  const claim = State.claimableCount();
  root.innerHTML = `
    <section class="panel hero">
      <h1>⚡ Duelo de Entrenadores</h1>
      <div class="home-stats">
        <div class="stat"><div class="stat-n">${d.points}</div><div>Puntos 🪙</div></div>
        <div class="stat"><div class="stat-n">${s.wins}</div><div>Victorias</div></div>
        <div class="stat"><div class="stat-n">${s.losses}</div><div>Derrotas</div></div>
        <div class="stat"><div class="stat-n">${State.uniqueOwned()}/${collectibleCards().length}</div><div>Cartas distintas</div></div>
      </div>
      <div class="home-actions">
        <button class="big-btn play" data-go="jugar">⚔️ Jugar duelo</button>
        <button class="big-btn packs" data-go="sobres">🎁 Abrir sobres</button>
        <button class="big-btn deck" data-go="mazo">🃏 Editar mazo</button>
        <button class="big-btn missions" data-go="misiones">📜 Misiones ${claim ? `<span class="badge">${claim}</span>` : ''}</button>
      </div>
    </section>
    ${rulesHTML()}
    <section class="panel">
      <h3>Ajustes</h3>
      <button class="btn danger" data-reset>Borrar partida guardada</button>
    </section>`;
  $$('[data-go]', root).forEach(b => b.onclick = () => App.show(b.dataset.go));
  $('[data-reset]', root).onclick = () => confirmModal('Se borrarán tus puntos, colección, mazo y progreso. ¿Continuar?', () => {
    State.reset();
    GameUI.g = null; App.inGame = false;
    App.show('inicio');
  });
}

function rulesHTML() {
  return `
    <section class="panel rules">
      <details>
        <summary><h3>📖 Cómo se juega</h3></summary>
        <div class="rules-grid">
          <div>
            <h4>Objetivo</h4>
            <p>Cada entrenador empieza con <b>20 PV</b> y 7 cartas. Ganas si los PV del rival llegan a 0, o si tiene que robar con el mazo vacío.</p>
            <h4>Tu turno</h4>
            <ol>
              <li>Enderezas tus cartas y robas 1 carta.</li>
              <li><b>Fase principal:</b> juega 1 Energía por turno y cartas pagando su coste.</li>
              <li><b>Combate:</b> elige atacantes. El rival decide qué Pokémon bloquean.</li>
              <li>Fase principal 2 y terminar turno. El daño de los Pokémon se cura al final de cada turno.</li>
            </ol>
          </div>
          <div>
            <h4>Tipos de carta</h4>
            <p><b>Energía</b>: se gira para pagar costes. Los símbolos de tipo exigen energía de ese tipo; el número se paga con cualquiera.</p>
            <p><b>Pokémon</b>: tienen <b>⚔️ ATK</b> (daño que hacen) y <b>❤️ PS</b> (vida). Caen K.O. si reciben tanto daño como sus PS. No pueden atacar el turno que entran (salvo con Prisa).</p>
            <p><b>Pokémon de apoyo 🛡️</b>: no atacan, pero tienen una habilidad <b>♾️ pasiva</b> que funciona mientras estén en juego (curarte, mejorar a tus Pokémon, dar energía…). Sí pueden bloquear.</p>
            <p><b>Evoluciones</b> (Fase 1 y 2): se juegan encima de su preevolución. Curan su daño y pueden atacar si la preevolución ya podía.</p>
            <p><b>Movimientos (MT)</b> y <b>Entrenadores</b>: efectos de un solo uso.</p>
            <p><b>Pokémon EX</b>: muy poderosos, pero si caen su entrenador pierde 3 PV.</p>
          </div>
          <div>
            <h4>Debilidades</h4>
            <p>En combate, un Pokémon inflige <b>doble daño</b> a un tipo débil:</p>
            ${weaknessTable()}
            <h4>Habilidades</h4>
            ${Object.values(KEYWORDS).map(k => `<div class="small"><b>${k.icon} ${k.name}:</b> ${k.desc}</div>`).join('')}
          </div>
        </div>
      </details>
    </section>`;
}

/* ---------------- Misiones ---------------- */
function renderMissions(root) {
  State.ensureDaily();
  const daily = State.data.daily;
  const dailyHTML = daily.missions.map((m, i) => {
    const t = DAILY_TEMPLATES.find(x => x.id === m.id);
    const done = m.progress >= t.goal;
    return `<div class="mission ${m.claimed ? 'claimed' : done ? 'done' : ''}">
      <div class="mission-text"><b>${t.text}</b><div class="bar"><div style="width:${m.progress / t.goal * 100}%"></div></div><small>${m.progress}/${t.goal}</small></div>
      <div class="mission-reward">${pointsHTML(t.reward)}</div>
      <div class="mission-btns">
        ${m.claimed ? '<span class="ok-msg">✔ Cobrada</span>'
          : done ? `<button class="btn primary" data-claim="${i}">Cobrar</button>`
          : `<button class="btn small" data-reroll="${i}" ${daily.rerolled ? 'disabled' : ''} title="Cambiar esta misión (1 vez al día)">🔄</button>`}
      </div>
    </div>`;
  }).join('');

  const achHTML = ACHIEVEMENTS.map(a => {
    const val = State.getStat(a.stat);
    const claimed = State.data.achievements[a.id];
    const done = val >= a.goal;
    return `<div class="mission ach ${claimed ? 'claimed' : done ? 'done' : ''}">
      <div class="mission-text"><b>🏅 ${a.text}</b><div class="small muted">${a.desc}</div><div class="bar"><div style="width:${Math.min(1, val / a.goal) * 100}%"></div></div><small>${Math.min(val, a.goal)}/${a.goal}</small></div>
      <div class="mission-reward">${pointsHTML(a.reward)}</div>
      <div class="mission-btns">${claimed ? '<span class="ok-msg">✔</span>' : done ? `<button class="btn primary" data-ach="${a.id}">Cobrar</button>` : ''}</div>
    </div>`;
  }).join('');

  root.innerHTML = `
    <section class="panel">
      <h2>📜 Misiones diarias <small>se renuevan cada día</small></h2>
      <p class="small muted">Puedes cambiar una misión al día con 🔄.</p>
      <div class="missions">${dailyHTML}</div>
    </section>
    <section class="panel">
      <h2>🏅 Logros</h2>
      <div class="missions">${achHTML}</div>
    </section>
    <section class="panel">
      <h3>Cómo conseguir puntos</h3>
      <ul>
        ${Object.values(REWARDS).map(r => `<li>Ganar en <b>${r.name}</b>: ${pointsHTML(r.win)} (derrota: ${pointsHTML(r.loss)})</li>`).join('')}
        <li>Completar misiones diarias y logros.</li>
        <li>Reciclar cartas duplicadas desde la Colección.</li>
      </ul>
    </section>`;
  $$('[data-claim]', root).forEach(b => b.onclick = () => {
    const pts = State.claimMission(+b.dataset.claim);
    if (pts) toast(`+${pts} 🪙 ¡Misión completada!`, 'good');
    renderMissions(root);
  });
  $$('[data-reroll]', root).forEach(b => b.onclick = () => { State.rerollMission(+b.dataset.reroll); renderMissions(root); });
  $$('[data-ach]', root).forEach(b => b.onclick = () => {
    const pts = State.claimAchievement(b.dataset.ach);
    if (pts) toast(`+${pts} 🪙 ¡Logro desbloqueado!`, 'good');
    renderMissions(root);
  });
}

document.addEventListener('DOMContentLoaded', () => App.init());
