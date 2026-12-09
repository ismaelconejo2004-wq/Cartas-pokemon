'use strict';
/* =========================================================
   Pantalla de juego: preparación y tablero
   ========================================================= */

const GameUI = {
  g: null,
  sel: null,            // modo de selección actual
  busy: false,
  coin: null,           // { call, result, first }
  seenHand: new Set(),
  difficulty: 'normal',
  rival: null,
  finished: false,
};

/* ---------------- Preparación ---------------- */
function renderPlaySetup(root) {
  const problems = State.deckProblems();
  const info = {
    facil: ['Rival con cartas comunes y jugadas despistadas.', 1],
    normal: ['Rival equilibrado con algunas cartas raras.', 2],
    dificil: ['Muchas raras y una estrategia cuidadosa.', 3],
  };
  const diffs = Object.entries(REWARDS).map(([k, r]) => `
    <button class="diff-card ${k}" data-diff="${k}" ${problems.length ? 'disabled' : ''}>
      <span class="diff-level" aria-label="Nivel ${info[k][1]} de 3">${'<i class="on"></i>'.repeat(info[k][1])}${'<i></i>'.repeat(3 - info[k][1])}</span>
      <span class="diff-name">${r.name}</span>
      <span class="diff-desc">${info[k][0]}</span>
      <span class="diff-reward"><span>Victoria ${pointsHTML(r.win)}</span><span class="muted">Derrota ${pointsHTML(r.loss)}</span></span>
      <span class="diff-cta">Empezar ${icon('arrowRight')}</span>
    </button>`).join('');
  root.innerHTML = `
    ${pageHead('swords', 'Jugar un duelo', 'Elige la dificultad del rival. Cuanto más difícil, más puntos; y cada partida cuenta para tus misiones.')}
    ${problems.length ? `<div class="warn">${icon('x')}<div><b>Tu mazo no es válido</b><ul>${problems.map(p => `<li>${p}</li>`).join('')}</ul><button class="btn primary" data-go="mazo">${icon('deck')} Ir al editor de mazo</button></div></div>` : ''}
    <div class="diff-grid">${diffs}</div>
    <p class="muted small center">${icon('deck')} Tu mazo: ${State.deckCount()} cartas · Atajos durante la partida: <kbd>Espacio</kbd> acción principal · <kbd>Esc</kbd> cancelar · <kbd>?</kbd> ayuda</p>`;
  $$('[data-diff]', root).forEach(b => b.onclick = () => startGame(b.dataset.diff));
  const go = $('[data-go]', root);
  if (go) go.onclick = () => App.show(go.dataset.go);
}

function startGame(difficulty) {
  const rival = RIVALS[Math.floor(Math.random() * RIVALS.length)];
  const aiDeck = generateAIDeck(difficulty);
  const g = createGame(State.deckList(), aiDeck.list, difficulty, rival.name);
  g.emit = (name, payload, amount = 1) => State.track(name, payload, amount, true);
  Object.assign(GameUI, {
    g, sel: null, busy: false, coin: null, difficulty, rival: { ...rival, types: aiDeck.types }, finished: false, seenHand: new Set(),
  });
  App.inGame = true;
  App.show('jugar');
  const go = () => coinToss();
  if (!State.data.seenGuide) {
    State.data.seenGuide = true;
    State.save();
    showGuide(go);
  } else go();
}

/* ---------------- Turno 0: moneda y preparación ---------------- */
const COIN_FACES = {
  cara: '<div class="coin-face cara"><span class="pokeball" aria-hidden="true"></span><b>CARA</b></div>',
  cruz: `<div class="coin-face cruz"><svg class="ic" aria-hidden="true"><use href="#i-logo"/></svg><b>CRUZ</b></div>`,
};

function coinToss() {
  const G = GameUI, g = G.g;
  const m = showModal(`
    <div class="coin-toss">
      <h2>${icon('coin')} ¿Quién empieza?</h2>
      <p class="muted">Elige <b>cara</b> o <b>cruz</b>. Si aciertas, empiezas tú.</p>
      <div class="coin-stage"><div class="coin-wrap"><div class="toss-coin">${COIN_FACES.cara}${COIN_FACES.cruz}</div></div><div class="coin-shadow"></div></div>
      <p class="coin-result" aria-live="polite"></p>
      <div class="row-btns coin-calls">
        <button class="btn primary" data-call="cara">Cara</button>
        <button class="btn primary" data-call="cruz">Cruz</button>
      </div>
      <div class="row-btns hidden coin-next"><button class="btn primary" data-next>Colocar mis Pokémon ${icon('arrowRight')}</button></div>
    </div>`, { dismissable: false });
  const coin = $('.toss-coin', m), wrap = $('.coin-wrap', m), out = $('.coin-result', m);
  $$('[data-call]', m).forEach(b => b.onclick = () => {
    const call = b.dataset.call, result = flipCoin();
    const first = call === result ? 0 : 1;
    G.coin = { call, result, first };
    $('.coin-calls', m).classList.add('hidden');
    out.textContent = `Has elegido ${call}…`;
    Sfx.play('coinSpin');
    // gira varias vueltas y cae en la cara que ha salido
    const turns = 6 + Math.floor(Math.random() * 3);
    coin.style.setProperty('--end', `${turns * 360 + (result === 'cruz' ? 180 : 0)}deg`);
    wrap.classList.add('tossing');
    coin.classList.add('spinning');
    setTimeout(() => {
      Sfx.play('coinLand');
      out.innerHTML = `¡Ha salido <b>${result}</b>! ${first === 0 ? '<span class="green">Empiezas tú.</span>' : `Empieza <b>${g.players[1].name}</b>.`}`;
      out.classList.add('show');
      $('.coin-next', m).classList.remove('hidden');
      $('[data-next]', m).focus();
    }, REDUCED_MOTION.matches ? 150 : 1700);
  });
  $('[data-next]', m).onclick = () => { closeModal(); rerender(); };
  $('[data-call]', m).focus();
}

// Pulsar "¡Listo!": la IA coloca sus Pokémon, se revelan y empieza el turno 1
async function finishSetup() {
  const G = GameUI, g = G.g;
  if (g.phase !== 'setup' || G.busy) return;
  G.busy = true;
  G.sel = null;
  aiSetup(g, 1);
  rerender();
  Sfx.play('card');
  await sleep(900);
  if (g !== G.g) return;
  beginGame(g, G.coin ? G.coin.first : 0);
  G.busy = false;
  afterAction();
  if (g.active === 1) runAITurn();
}

/* ---------------- Render del tablero ---------------- */
function statusOf(g, c) {
  const pl = g.players[c.owner];
  const isActive = pl.activeUid === c.uid;
  if (c.frozen) return ['❄ Congelado', 'frozen'];
  if (c.asleep || c.tapped) return ['💤 Dormido', 'tired'];
  if (isActive && c.owner === g.active && g.attacked) return ['Ya atacó', 'tired'];
  if (c.sick && c.owner === g.active && !isSupport(c)) return [icon('hourglass') + ' Recién llegado', 'new'];
  return null;
}

function renderGame(root) {
  const G = GameUI, g = G.g;
  if (!g) return renderPlaySetup(root);
  const me = g.players[0], foe = g.players[1];
  const setup = g.phase === 'setup';
  const myTurn = (g.active === 0 || setup) && g.winner === null;
  const mode = G.sel && G.sel.mode;
  const myActive = getActive(me), foeActive = getActive(foe);
  const promoting = myTurn && !G.busy && !mode && canPromote(g, 0);

  const targetSet = new Set();
  const playerTargets = new Set();
  if (mode === 'target') G.sel.targets.forEach(t => t.type === 'creature' ? targetSet.add(t.uid) : playerTargets.add(t.idx));
  if (mode === 'evoBase') G.sel.bases.forEach(b => targetSet.add(b.uid));
  const pickable = new Set(); // Pokémon del banquillo que se pueden subir a la casilla de ataque
  if (promoting || mode === 'retreat') benchOf(me).forEach(c => pickable.add(c.uid));
  if (setup && !G.busy) me.board.forEach(c => pickable.add(c.uid));

  // Predicción del enfrentamiento si puedes atacar ahora
  const outcome = {};
  const canHit = myTurn && !G.busy && !mode && canAttackNow(g, 0);
  if (canHit && foeActive) {
    const r = simulateFight(g, myActive, foeActive);
    outcome[foeActive.uid] = { dies: r.blkDies, dmg: r.dmg, weak: isWeak(CARDS[myActive.id], CARDS[foeActive.id]), bonus: r.overflow };
  }

  const creatureHTML = (c, isActive) => {
    const cls = ['creature', isActive ? 'is-active' : 'is-bench'];
    const sprite = Sprites3D.html(c, me.board.includes(c));
    if (sprite) cls.push('has-3d');
    if (c.tapped || c.asleep) cls.push('tapped');
    if (c.frozen) cls.push('frozen');
    if (isSupport(c)) cls.push('is-support');
    if (targetSet.has(c.uid)) cls.push('targetable');
    if (pickable.has(c.uid)) cls.push('can-act');
    const atk = getAtk(g, c), def = getDef(g, c);
    const st = statusOf(g, c);
    const tags = st ? `<div class="status-line ${st[1]}">${st[0]}</div>` : '';
    const o = outcome[c.uid];
    const pred = o ? `<div class="predict ${o.dies ? 'dies' : 'lives'}">${o.weak ? '<span class="weak">×2</span>' : ''}${o.dies ? icon('skull') + ' Caerá' : `−${o.dmg} PS · Resiste`}${o.dies ? (o.bonus ? ` · −${o.bonus} PV al rival` : ' · sin daño sobrante') : ''}</div>` : '';
    const evo = c.under.length ? `<div class="evo-stack" title="Evolucionado desde ${c.under.map(i => CARDS[i].name).join(' → ')}">${c.under.map(() => '◆').join('')}</div>` : '';
    const interactive = targetSet.has(c.uid) || pickable.has(c.uid);
    return `<div class="${cls.join(' ')}" data-creature="${c.uid}" ${interactive ? `role="button" tabindex="0" aria-label="${CARDS[c.id].name}, ${atk} ATK, ${def - c.damage} PS"` : ''}>
      ${renderCard(c.id, { size: 'sm', atk, def, hp: def - c.damage })}
      ${sprite}${pred}${evo}${tags}
    </div>`;
  };

  // Formación: 1 casilla de ataque + 2 filas de 3 de banquillo. La del rival, en espejo.
  const formation = (pl, idx) => {
    const active = getActive(pl);
    const bench = benchOf(pl);
    const slots = [];
    for (let i = 0; i < BENCH_SIZE; i++) {
      const c = bench[i];
      slots.push(`<div class="slot bench-slot ${c ? '' : 'empty'}">${c ? creatureHTML(c, false) : ''}</div>`);
    }
    const emptyHint = setup
      ? (idx === 0 ? 'Tu primer Pokémon irá aquí' : 'El rival se está preparando…')
      : idx === 0
        ? (promoting ? 'Elige un Pokémon del banquillo' : 'Vacía: el rival te golpea directamente')
        : 'Vacía: ¡ataca directamente!';
    const activeSlot = `<div class="slot active-slot ${active ? '' : 'empty'} ${idx === 0 && promoting ? 'awaiting' : ''}">
      <span class="slot-label">${icon('swords')} Atacante</span>
      ${active ? creatureHTML(active, true) : `<span class="slot-empty-text">${emptyHint}</span>`}
    </div>`;
    const benchRows = `<div class="bench-grid" aria-label="Banquillo">${slots.join('')}</div>`;
    return `<div class="formation ${idx === 0 ? 'me' : 'foe'}" aria-label="${idx === 0 ? 'Tus Pokémon' : 'Pokémon rivales'}">
      ${idx === 0 ? activeSlot + benchRows : benchRows + activeSlot}
    </div>`;
  };

  const energyHTML = pl => {
    const s = energySummary(pl);
    const chips = COLOR_TYPES.filter(t => s[t]).map(t =>
      `<span class="energy-chip" style="--tc:${TYPES[t].color}" title="Energía ${TYPES[t].name}: ${s[t].free} disponibles de ${s[t].total}">${typeIcon(t)}<b>${s[t].free}</b><span class="pips">${'<i class="on"></i>'.repeat(s[t].free)}${'<i></i>'.repeat(s[t].total - s[t].free)}</span></span>`).join('');
    const extra = s.creatures.total ? `<span class="energy-chip extra" title="Pokémon de apoyo que sirven como energía">${icon('sparkles')}<b>${s.creatures.free}</b><span class="pips">${'<i class="on"></i>'.repeat(s.creatures.free)}${'<i></i>'.repeat(s.creatures.total - s.creatures.free)}</span></span>` : '';
    return chips + extra || '<span class="muted small">Sin energía en juego</span>';
  };

  const playerPanel = (pl, idx) => {
    const isTarget = playerTargets.has(idx);
    const avatar = idx === 0 ? icon('user') : G.rival.avatar;
    const types = idx === 1 ? `<span class="rival-types">${G.rival.types.map(t => typeIcon(t)).join('')}</span>` : '';
    const pct = Math.max(0, Math.min(100, pl.life / START_LIFE * 100));
    const turn = idx === g.active && g.winner === null ? `<span class="turn-dot">${idx === 0 ? 'Tu turno' : 'Su turno'}</span>` : '';
    const foeHand = idx === 1 ? `<div class="opp-hand" title="Cartas en la mano del rival">${pl.hand.map(() => renderCard(null, { hidden: true, size: 'xs' })).join('')}</div>` : '';
    return `<div class="player-panel ${idx === 0 ? 'me' : 'foe'} ${idx === g.active ? 'active' : ''} ${isTarget ? 'targetable' : ''}" data-player="${idx}" ${isTarget ? `role="button" tabindex="0" aria-label="Elegir como objetivo a ${idx === 0 ? 'ti' : pl.name}"` : ''}>
      <div class="pp-head">
        <div class="avatar ${idx === 0 ? 'me' : ''}">${avatar}</div>
        <div class="pinfo">
          <div class="pname">${idx === 0 ? 'Tú' : pl.name} ${types}</div>
          ${turn}
        </div>
      </div>
      <div class="life-row" title="Puntos de vida">
        <span class="life ${pl.life <= 5 ? 'low' : ''}">${icon('heart')}<b>${pl.life}</b></span>
        <div class="life-bar" role="progressbar" aria-label="Vida" aria-valuemin="0" aria-valuemax="${START_LIFE}" aria-valuenow="${pl.life}"><div style="width:${pct}%"></div></div>
      </div>
      <div class="pmeta">
        <span title="Cartas en el mazo">${icon('deck')} ${pl.deck.length}</span>
        <span title="Cartas en la mano">${icon('hand')} ${pl.hand.length}</span>
        <span title="Cartas descartadas">${icon('trash')} ${pl.discard.length}</span>
      </div>
      <div class="energies">${energyHTML(pl)}</div>
      ${foeHand}
    </div>`;
  };

  const n = me.hand.length;
  let freshCount = 0;
  const handHTML = me.hand.map((inst, i) => {
    const playable = setup ? !G.busy && canSetupPlace(g, 0, inst) : myTurn && !G.busy && !mode && g.phase === 'main' && canCast(g, 0, inst);
    const pending = G.sel && G.sel.inst && G.sel.inst.uid === inst.uid;
    const off = i - (n - 1) / 2;
    const fresh = !G.seenHand.has(inst.uid);
    if (fresh) freshCount++;
    G.seenHand.add(inst.uid);
    const why = setup
      ? (!playable && !G.busy ? `<div class="why">${isSetupBasic(CARDS[inst.id]) ? `Máximo ${SETUP_MAX}` : CARDS[inst.id].kind === 'pokemon' ? 'Solo básicos' : 'Tras el turno 0'}</div>` : '')
      : myTurn && !G.busy && !mode && g.phase === 'main' && !playable ? `<div class="why">${whyShort(g, inst)}</div>` : '';
    return `<div class="hand-card ${playable ? 'playable' : ''} ${pending ? 'pending' : ''} ${fresh ? 'fresh' : ''}" data-hand="${inst.uid}" role="button" tabindex="0" aria-label="${CARDS[inst.id].name}${playable ? ', se puede jugar' : ''}" style="--rot:${(off * 3).toFixed(1)}deg;--lift:${(Math.abs(off) * Math.abs(off) * 2.2).toFixed(1)}px;--i:${i}">${renderCard(inst.id, { size: 'md' })}${why}</div>`;
  }).join('');

  // Panel de acción: pasos del turno, indicación y botones
  let phase = '', prompt = '', buttons = '', steps = '';
  if (g.winner !== null) {
    phase = g.winner === 0 ? icon('trophy') + ' ¡Victoria!' : icon('skull') + ' Derrota';
  } else if (setup) {
    phase = 'Turno 0 · Preparación';
    const coinTxt = G.coin ? `<span class="chip">${icon('coin')} ${G.coin.first === 0 ? 'Empiezas tú' : 'Empieza ' + foe.name}</span>` : '';
    const placed = me.board.length;
    const anyBasic = me.hand.some(c => isSetupBasic(CARDS[c.id]));
    steps = `<div class="steps">${coinTxt}<span class="chip">${placed}/${SETUP_MAX} colocados</span></div>`;
    if (G.busy) prompt = '<span class="thinking">El rival coloca sus Pokémon</span>';
    else {
      prompt = placed
        ? `Coloca hasta <b>${SETUP_MAX} Pokémon básicos gratis</b>. Clic en uno del banquillo para hacerlo <b>atacante</b>; clic en el atacante para devolverlo a la mano.`
        : anyBasic ? `Elige tu <b>Pokémon atacante</b>: haz clic en un Pokémon básico de tu mano (brillan en <span class="green">verde</span>). Gratis en el turno 0.` : 'No tienes Pokémon básicos en la mano: empezarás sin Pokémon.';
      const ready = placed || !anyBasic;
      buttons = `<button class="btn primary ${ready ? 'glow' : ''}" data-act="ready" ${ready ? 'data-main' : 'disabled'}>${icon('check')} ¡Listo! ${ready ? '<kbd>Espacio</kbd>' : ''}</button>`;
    }
  } else if (g.active === 1) {
    phase = `Turno de ${foe.name}`;
    prompt = '<span class="thinking">El rival está pensando</span>';
  } else {
    const hasEnergyInHand = me.hand.some(c => CARDS[c.id].kind === 'energia');
    const anyCast = me.hand.some(c => canCast(g, 0, c));
    const step = (ic, label, state) => `<span class="step ${state}">${icon(state === 'done' ? 'check' : ic)} ${label}</span>`;
    steps = `<div class="steps" aria-label="Pasos del turno">
      ${step('zap', 'Energía', g.energyPlayed ? 'done' : hasEnergyInHand ? 'now' : 'skip')}
      ${step('deck', 'Cartas', anyCast ? 'now' : 'skip')}
      ${step('swords', 'Atacar', g.attacked ? 'done' : canAttackNow(g, 0) ? 'now' : 'skip')}
      ${step('skip', 'Fin', 'next')}
    </div>`;
    phase = 'Tu turno';
    if (mode === 'target') {
      prompt = `${icon('target')} Elige objetivo para <b>${CARDS[G.sel.inst.id].name}</b> (brillan en amarillo): ${describeEffect(G.sel.effect)}`;
      buttons = '<button class="btn ghost" data-act="cancel">Cancelar <kbd>Esc</kbd></button>';
    } else if (mode === 'evoBase') {
      prompt = `⤴ ¿Qué Pokémon evoluciona a <b>${CARDS[G.sel.inst.id].name}</b>?`;
      buttons = '<button class="btn ghost" data-act="cancel">Cancelar <kbd>Esc</kbd></button>';
    } else if (mode === 'retreat') {
      prompt = `${icon('refresh')} Elige el Pokémon del banquillo que sustituirá a <b>${CARDS[myActive.id].name}</b> (cuesta ${RETREAT_COST} energía).`;
      buttons = '<button class="btn ghost" data-act="cancel">Cancelar <kbd>Esc</kbd></button>';
    } else if (!G.busy) {
      if (promoting) prompt = `${icon('swords')} Tu casilla de ataque está vacía: <b>haz clic en un Pokémon de tu banquillo</b> para que sea tu atacante.`;
      else if (!g.energyPlayed && hasEnergyInHand) prompt = 'Empieza jugando <b>1 Energía</b>. Las cartas que puedes jugar brillan en <span class="green">verde</span>.';
      else if (!myActive && !me.board.length) prompt = 'Juega un Pokémon: irá directo a tu casilla de ataque.';
      else if (anyCast) prompt = 'Juega las cartas que brillan en <span class="green">verde</span>. Los Pokémon nuevos van al banquillo.';
      else if (firstTurnLock(g) && myActive) prompt = 'Primer turno: quien empieza <b>no puede atacar</b>. Prepara tu banquillo y pulsa <b>Terminar turno</b>.';
      else if (canAttackNow(g, 0)) prompt = foeActive ? `Ataca a <b>${CARDS[foeActive.id].name}</b>: no te devuelve el golpe y, si cae, el daño sobrante va a la vida del rival.` : '¡El rival no tiene atacante! Tu ataque le dará directamente.';
      else prompt = 'No puedes hacer nada más: pulsa <b>Terminar turno</b>.';
      const idle = !anyCast && !promoting;
      const atk = canAttackNow(g, 0);
      const retreatBtn = canRetreat(g, 0) ? `<button class="btn ghost small" data-act="retreat" title="Cambia tu atacante por uno del banquillo">${icon('refresh')} Cambiar (${RETREAT_COST} ${icon('zap')})</button>` : '';
      buttons = `${retreatBtn}${atk ? `<button class="btn danger" data-act="attack" ${idle ? 'data-main' : ''}>${icon('swords')} Atacar${idle ? ' <kbd>Espacio</kbd>' : ''}</button>` : ''}<button class="btn primary ${!atk && idle ? 'glow' : ''}" data-act="end-turn" ${atk && idle ? '' : 'data-main'}>Terminar turno ${atk && idle ? icon('skip') : '<kbd>Espacio</kbd>'}</button>`;
    }
  }

  const logHTML = g.log.slice(-60).map(l => `<div class="log-line ${l.cls}">${l.msg}</div>`).join('');

  root.innerHTML = `
  <div class="game ${mode ? 'mode-' + mode : ''}">
    <div class="g-foe">${playerPanel(foe, 1)}</div>
    <div class="g-board ${Sprites3D.on ? 'is-25d' : ''}">
      <div class="field3d">
        ${formation(foe, 1)}
        <div class="vs-line" aria-hidden="true"><span>VS</span></div>
        ${formation(me, 0)}
      </div>
    </div>
    <div class="g-action action-panel">
      <div class="phase">${phase}</div>
      ${steps}
      <div class="prompt">${prompt}</div>
      <div class="actions">${buttons}</div>
    </div>
    <div class="g-me">${playerPanel(me, 0)}</div>
    <div class="g-hand hand" aria-label="Tu mano">${handHTML}</div>
    <aside class="g-log side">
      <div class="side-head">
        <span>Registro</span>
        <span class="side-btns"><button class="btn small ghost" data-act="help" title="Ayuda (?)">${icon('help')} Ayuda</button><button class="btn small ghost" data-act="surrender">${icon('flag')} Rendirse</button></span>
      </div>
      <div class="log" id="game-log" role="log" aria-label="Registro de la partida">${logHTML}</div>
      <details class="help-box"><summary>Debilidades (daño ×2)</summary>${weaknessTable()}</details>
    </aside>
  </div>`;

  // sonido de robar carta (no en la mano inicial)
  if (freshCount && G.seenHand.size > freshCount) Sfx.play('draw');
  const logEl = $('#game-log', root);
  if (logEl) logEl.scrollTop = logEl.scrollHeight;
  bindGameEvents(root);
}

function weaknessTable() {
  return '<div class="weak-table">' + COLOR_TYPES.concat('incoloro').filter(t => STRONG[t].length).map(t =>
    `<div>${typeIcon(t)} <span>${TYPES[t].name}</span> ${icon('arrowRight', 'muted')} ${STRONG[t].map(x => typeIcon(x)).join('')}</div>`).join('') + '</div>';
}

function bindGameEvents(root) {
  $$('[data-hand]', root).forEach(el => el.onclick = () => onHandClick(+el.dataset.hand));
  $$('[data-creature]', root).forEach(el => el.onclick = () => onCreatureClick(+el.dataset.creature));
  $$('[data-player]', root).forEach(el => el.onclick = () => onPlayerClick(+el.dataset.player));
  $$('[data-act]', root).forEach(el => el.onclick = () => onAction(el.dataset.act));
}

function rerender() {
  if (!GameUI.g) return;
  if (App.current !== 'jugar') { GameUI.g.fx.length = 0; return; }
  const root = $('#view');
  // guarda la posición de cada carta para animar las que desaparecen
  const rects = new Map();
  $$('[data-creature]', root).forEach(el => rects.set(+el.dataset.creature, { rect: el.getBoundingClientRect(), html: el.querySelector('.card').outerHTML, sprite: el.querySelector('.poke3d-wrap') ? el.querySelector('.poke3d-wrap').outerHTML : '', fs: parseFloat(getComputedStyle(el).getPropertyValue('--fs')), k: getComputedStyle(el).getPropertyValue('--k').trim() }));
  $$('[data-player]', root).forEach(el => rects.set('p' + el.dataset.player, { rect: el.getBoundingClientRect() }));
  // conserva el foco del teclado entre renderizados
  const f = document.activeElement;
  const key = f && ['hand', 'creature', 'player', 'act'].map(k => f.dataset && f.dataset[k] !== undefined ? `[data-${k}="${f.dataset[k]}"]` : '').find(Boolean);
  renderGame(root);
  playFx(rects);
  if (key && usingKeyboard) {
    // si el elemento ya no existe (carta jugada), el foco vuelve a la mano, nunca a un botón de acción
    const el = $(key, root) || $('.hand-card', root);
    if (el) el.focus({ preventScroll: true });
  }
}

/* ---------------- Sprites 3D sobre las cartas ---------------- */
const Sprites3D = (() => {
  const KEY = 'pkm-sprites3d';
  let on = localStorage.getItem(KEY) !== 'off';
  function updateButton() {
    const b = document.getElementById('sprites-toggle');
    if (!b) return;
    b.innerHTML = icon('cube');
    b.classList.toggle('off', !on);
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', on ? 'Ocultar sprites 3D' : 'Mostrar sprites 3D');
  }
  function toggle() {
    on = !on;
    localStorage.setItem(KEY, on ? 'on' : 'off');
    updateButton();
    if (typeof toast === 'function') toast(on ? 'Sprites 3D activados' : 'Sprites 3D desactivados');
    if (GameUI.g && App.current === 'jugar') rerender();
  }
  // Tus Pokémon se ven de espaldas y los del rival de frente, como en los juegos
  function html(c, mine) {
    const card = CARDS[c.id], dex = DEX[c.id];
    if (!on || !dex) return '';
    return `<div class="poke3d-wrap" aria-hidden="true"><span class="poke3d-shadow"></span><img class="poke3d" src="${sprite3dUrl(dex, card.shiny, mine)}" alt="" draggable="false" onerror="this.closest('.creature') && this.closest('.creature').classList.remove('has-3d'); this.parentNode.remove()"></div>`;
  }
  return { html, toggle, updateButton, get on() { return on; } };
})();

/* ---------------- Animaciones ---------------- */
function playFx(oldRects) {
  const g = GameUI.g;
  if (!g || !g.fx) return;
  const events = g.fx.splice(0);
  const stack = {};
  const elOf = uid => $(`[data-creature="${uid}"]`);
  const rectOf = key => {
    const el = typeof key === 'number' ? elOf(key) : $(`[data-player="${key.slice(1)}"]`);
    if (el) return el.getBoundingClientRect();
    const old = oldRects.get(key);
    return old ? old.rect : null;
  };
  const restart = (el, cls) => { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
  const float = (key, text, kind) => {
    const r = rectOf(key);
    if (!r) return;
    stack[key] = (stack[key] || 0) + 1;
    const d = document.createElement('div');
    d.className = 'float-num ' + kind;
    d.textContent = text;
    d.style.left = (r.left + r.width / 2) + 'px';
    d.style.top = (r.top + r.height * 0.4 - stack[key] * 22) + 'px';
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 1300);
  };
  for (const ev of events) {
    switch (ev.t) {
      case 'enter': restart(elOf(ev.uid), 'fx-enter'); Sfx.play('card'); break;
      case 'promote': restart(elOf(ev.uid), 'fx-enter'); Sfx.play('promote'); break;
      case 'energy': Sfx.play('energy'); break;
      case 'evolve': Sfx.play('evolve'); restart(elOf(ev.uid), 'fx-evolve'); float(ev.uid, '¡Evoluciona!', 'evo'); break;
      case 'dmg': Sfx.play('hit'); restart(elOf(ev.uid), 'fx-hit'); float(ev.uid, '-' + ev.n, 'dmg'); break;
      case 'pdmg': Sfx.play('pdmg'); restart($(`[data-player="${ev.idx}"]`), 'fx-hit'); float('p' + ev.idx, '-' + ev.n + ' PV', 'dmg'); break;
      case 'heal': Sfx.play('heal'); restart($(`[data-player="${ev.idx}"]`), 'fx-heal'); float('p' + ev.idx, '+' + ev.n + ' PV', 'heal'); break;
      case 'freeze': Sfx.play('freeze'); restart(elOf(ev.uid), 'fx-freeze'); float(ev.uid, '❄️', 'info'); break;
      case 'sleep': Sfx.play('sleep'); float(ev.uid, '💤', 'info'); break;
      case 'buff': Sfx.play('buff'); restart(elOf(ev.uid), 'fx-buff'); break;
      case 'passive': Sfx.play('passive'); restart(elOf(ev.uid), 'fx-passive'); float(ev.uid, '♾️', 'info'); break;
      case 'turn': showTurnBanner(ev.idx); Sfx.play(ev.idx === 0 ? 'turn' : 'foeTurn'); break;
      case 'ko':
      case 'bounce': {
        Sfx.play(ev.t === 'ko' ? 'ko' : 'promote');
        const old = oldRects.get(ev.uid);
        if (!old || elOf(ev.uid)) break;
        const ghost = document.createElement('div');
        ghost.className = 'ko-ghost ' + (ev.t === 'ko' ? 'ko' : 'bounce') + (old.sprite ? ' has-3d' : '');
        ghost.innerHTML = old.html + (old.sprite || '') + (ev.t === 'ko' ? '<div class="ko-stamp">K.O.</div>' : '');
        Object.assign(ghost.style, { left: old.rect.left + 'px', top: old.rect.top + 'px', width: old.rect.width + 'px', height: old.rect.height + 'px' });
        if (old.fs) ghost.style.setProperty('--fs', old.fs + 'px');
        if (old.k) ghost.style.setProperty('--k', old.k);
        document.body.appendChild(ghost);
        setTimeout(() => ghost.remove(), old.sprite && ev.t === 'ko' ? 1500 : 1100);
        break;
      }
    }
  }
}

function showTurnBanner(idx) {
  const old = $('.turn-banner');
  if (old) old.remove();
  const b = document.createElement('div');
  b.className = 'turn-banner ' + (idx === 0 ? 'mine' : 'foe');
  b.innerHTML = idx === 0 ? '¡Tu turno!' : `${GameUI.rival ? GameUI.rival.avatar : ''} Turno del rival`;
  document.body.appendChild(b);
  setTimeout(() => b.remove(), 1500);
}

// Muestra en grande la carta que se acaba de jugar
async function showCastCard(id, label, ms = 1100) {
  const old = $('#cast-show');
  if (old) old.remove();
  const d = document.createElement('div');
  d.id = 'cast-show';
  d.innerHTML = `<div class="cast-label">${label}</div>${renderCard(id, { size: 'lg' })}`;
  Sfx.play(CARDS[id].kind === 'pokemon' ? 'deal' : 'spell');
  document.body.appendChild(d);
  await sleep(ms);
  d.classList.add('out');
  await sleep(250);
  d.remove();
}

// El atacante se lanza contra el rival antes de resolver el combate
async function lungeActive(pIdx) {
  const a = getActive(GameUI.g.players[pIdx]);
  const el = a && $(`[data-creature="${a.uid}"]`);
  if (el) { el.classList.remove('fx-lunge'); void el.offsetWidth; el.classList.add('fx-lunge'); }
  Sfx.play('attack');
  await sleep(420);
}

/* ---------------- Interacción ---------------- */
function onHandClick(uid) {
  const G = GameUI, g = G.g;
  if (g.phase === 'setup') {
    if (G.busy) return;
    const inst = g.players[0].hand.find(c => c.uid === uid);
    if (!inst) return;
    if (!canSetupPlace(g, 0, inst)) { toast(isSetupBasic(CARDS[inst.id]) ? `En el turno 0 puedes colocar hasta ${SETUP_MAX} Pokémon.` : 'En el turno 0 solo se colocan Pokémon básicos.', 'warn'); return; }
    hidePreview();
    setupPlace(g, 0, uid);
    return rerender();
  }
  if (G.busy || g.winner !== null || g.active !== 0) return;
  if (G.sel) { if (G.sel.inst && G.sel.inst.uid === uid) { G.sel = null; rerender(); } return; }
  const inst = g.players[0].hand.find(c => c.uid === uid);
  if (!inst) return;
  const card = CARDS[inst.id];
  if (!canCast(g, 0, inst)) {
    toast(whyCantCast(g, inst), 'warn');
    return;
  }
  hidePreview();
  if (card.kind === 'energia') return doCast(inst, {});
  if (card.evo) {
    const bases = evoBases(g, 0, card);
    if (bases.length > 1) {
      G.sel = { mode: 'evoBase', inst, bases };
      return rerender();
    }
    return proceedTarget(inst, bases[0].uid);
  }
  proceedTarget(inst, undefined);
}

function whyShort(g, inst) {
  const card = CARDS[inst.id];
  if (card.kind === 'energia') return '1 energía por turno';
  if (card.evo && !evoBases(g, 0, card).length) return `Necesita ${CARDS[card.evo].name}`;
  if (!canPay(g.players[0], card.cost)) return 'Falta energía';
  if (card.kind === 'pokemon' && !card.evo && benchFull(g.players[0])) return 'Banquillo lleno';
  return 'Sin objetivos';
}

function whyCantCast(g, inst) {
  const card = CARDS[inst.id];
  if (g.phase !== 'main') return 'Ahora no puedes jugar cartas.';
  if (card.kind === 'energia') return 'Ya has jugado una energía este turno.';
  if (card.evo && !evoBases(g, 0, card).length) return `Necesitas a ${CARDS[card.evo].name} en juego para evolucionar.`;
  if (!canPay(g.players[0], card.cost)) return 'No tienes energía suficiente.';
  if (card.kind === 'pokemon' && !card.evo && benchFull(g.players[0])) return `Tu banquillo está lleno (${BENCH_SIZE} Pokémon).`;
  return 'No hay objetivos válidos para esta carta.';
}

function proceedTarget(inst, evoBase) {
  const G = GameUI, g = G.g;
  const card = CARDS[inst.id];
  const te = targetEffect(card);
  if (te) {
    const targets = validTargets(g, 0, te);
    if (targets.length) {
      G.sel = { mode: 'target', inst, evoBase, effect: te, targets };
      return rerender();
    }
  }
  doCast(inst, { evoBase });
}

async function doCast(inst, choice) {
  const G = GameUI;
  const card = CARDS[inst.id];
  G.sel = null;
  if (card.kind === 'movimiento' || card.kind === 'entrenador') {
    G.busy = true;
    rerender();
    await showCastCard(inst.id, 'Usas', 700);
    G.busy = false;
  }
  castCard(G.g, 0, inst.uid, choice);
  afterAction();
}

function onCreatureClick(uid) {
  const G = GameUI, g = G.g;
  if (g.phase === 'setup') {
    if (G.busy) return;
    const me = g.players[0];
    if (!me.board.some(c => c.uid === uid)) return;
    if (me.activeUid === uid) { setupReturn(g, 0, uid); Sfx.play('draw'); }
    else { setupSetActive(g, 0, uid); Sfx.play('promote'); g.fx.push({ t: 'buff', uid }); }
    hidePreview();
    return rerender();
  }
  if (G.busy || g.winner !== null || g.active !== 0) return;
  const mode = G.sel && G.sel.mode;
  if (mode === 'target') {
    const t = G.sel.targets.find(x => x.type === 'creature' && x.uid === uid);
    if (t) doCast(G.sel.inst, { evoBase: G.sel.evoBase, target: t });
  } else if (mode === 'evoBase') {
    if (G.sel.bases.some(b => b.uid === uid)) proceedTarget(G.sel.inst, uid);
  } else if (mode === 'retreat') {
    if (retreat(g, 0, uid)) { G.sel = null; afterAction(); }
  } else if (!mode && canPromote(g, 0)) {
    if (promote(g, 0, uid)) afterAction();
  }
}

function onPlayerClick(idx) {
  const G = GameUI;
  if (!G.sel || G.sel.mode !== 'target') return;
  const t = G.sel.targets.find(x => x.type === 'player' && x.idx === idx);
  if (t) doCast(G.sel.inst, { evoBase: G.sel.evoBase, target: t });
}

async function onAction(act) {
  const G = GameUI, g = G.g;
  switch (act) {
    case 'cancel':
      G.sel = null; rerender(); break;
    case 'ready':
      finishSetup();
      break;
    case 'retreat':
      if (canRetreat(g, 0)) { G.sel = { mode: 'retreat' }; rerender(); }
      break;
    case 'attack': {
      if (G.busy || !canAttackNow(g, 0)) return;
      G.busy = true;
      rerender();
      await lungeActive(0);
      attack(g);
      G.busy = false;
      afterAction();
      break;
    }
    case 'end-turn':
      if (G.busy) return;
      G.sel = null;
      endTurn(g);
      afterAction();
      if (g.winner === null) runAITurn();
      break;
    case 'help':
      showGuide();
      break;
    case 'surrender':
      if (g.winner !== null) return;
      confirmModal('La partida contará como derrota, aunque recibirás los puntos de consolación.', () => {
        g.winner = 1; g.phase = 'over';
        log(g, 'Te has rendido.', 'big');
        afterAction();
      }, { title: '¿Rendirse?', yes: 'Rendirme', danger: true });
      break;
  }
}

function afterAction() {
  rerender();
  const g = GameUI.g;
  if (g && g.winner !== null && !GameUI.finished) finishGame();
}

/* ---------------- Turno de la IA ---------------- */
async function runAITurn() {
  const G = GameUI, g = G.g;
  const alive = () => g === G.g && g.winner === null;
  G.busy = true;
  rerender();
  await sleep(800);
  if (!alive()) return finishIfOver();

  await aiFillActive(g);
  await aiMainPhase(g);
  if (!alive()) return finishIfOver();
  await aiFillActive(g);

  const r = aiChooseRetreat(g, 1);
  if (r && retreat(g, 1, r)) { rerender(); await sleep(800); }

  if (aiShouldAttack(g, 1)) {
    await lungeActive(1);
    attack(g);
    rerender();
    if (!alive()) return finishIfOver();
    await sleep(900);
    await aiFillActive(g);
    await aiMainPhase(g);
    if (!alive()) return finishIfOver();
  }
  await sleep(400);
  endTurn(g);
  G.busy = false;
  afterAction();
}

// La IA sube un Pokémon a su casilla de ataque si está vacía
async function aiFillActive(g) {
  if (!canPromote(g, 1)) return;
  const uid = aiChoosePromotion(g, 1);
  if (uid && promote(g, 1, uid)) { rerender(); await sleep(700); }
}

async function aiMainPhase(g) {
  let guard = 0;
  let action;
  while ((action = aiNextAction(g, 1)) && guard++ < 25) {
    const inst = g.players[1].hand.find(c => c.uid === action.uid);
    if (inst && CARDS[inst.id].kind !== 'energia') {
      // resalta el objetivo mientras se muestra la carta
      const t = action.choice && action.choice.target;
      const tEl = t && (t.type === 'player' ? $(`[data-player="${t.idx}"]`) : $(`[data-creature="${t.uid}"]`));
      if (tEl) tEl.classList.add('fx-targeted');
      await showCastCard(inst.id, `${g.players[1].name} juega`, 1200);
    }
    if (!castCard(g, 1, action.uid, action.choice)) break;
    rerender();
    await sleep(850);
    if (g.winner !== null) return;
  }
}

function finishIfOver() {
  GameUI.busy = false;
  afterAction();
}

/* ---------------- Fin de partida ---------------- */
function finishGame() {
  const G = GameUI, g = G.g;
  G.finished = true;
  G.busy = false;
  const won = g.winner === 0;
  const r = REWARDS[G.difficulty];
  const pts = won ? r.win : r.loss;
  State.track('game', { difficulty: G.difficulty }, 1, true);
  if (won) State.track('win', { difficulty: G.difficulty, flawless: g.players[0].life >= START_LIFE }, 1, true);
  else State.track('loss', {}, 1, true);
  State.addPoints(pts); // también guarda
  Sfx.play(won ? 'win' : 'lose');

  const missions = State.data.daily.missions.map(m => {
    const t = DAILY_TEMPLATES.find(x => x.id === m.id);
    const done = m.progress >= t.goal;
    return `<li class="${done ? 'done' : ''}">${icon(done ? 'check' : 'target')}<span>${t.text}</span><b>${Math.min(m.progress, t.goal)}/${t.goal}</b></li>`;
  }).join('');
  const m = showModal(`
    <div class="result ${won ? 'win' : 'lose'}">
      <div class="result-icon">${icon(won ? 'trophy' : 'skull')}</div>
      <h2>${won ? '¡Victoria!' : 'Derrota'}</h2>
      <p>${won ? `Has vencido a ${g.players[1].name}.` : `${g.players[1].name} te ha ganado. ¡A por la revancha!`}</p>
      <div class="reward">+${pointsHTML(pts)}</div>
      <div class="mission-progress"><b>Misiones diarias</b><ul>${missions}</ul></div>
      <div class="row-btns">
        <button class="btn ghost" data-r="menu">Volver</button>
        <button class="btn" data-r="missions">${icon('missions')} Misiones${State.claimableCount() ? ` <span class="badge">${State.claimableCount()}</span>` : ''}</button>
        <button class="btn primary" data-r="again">${icon('refresh')} Revancha</button>
      </div>
    </div>`, { dismissable: false });
  $('[data-r=menu]', m).onclick = () => { closeModal(); leaveGame('jugar'); };
  $('[data-r=missions]', m).onclick = () => { closeModal(); leaveGame('misiones'); };
  $('[data-r=again]', m).onclick = () => { closeModal(); startGame(G.difficulty); };
}

function leaveGame(to) {
  GameUI.g = null;
  App.inGame = false;
  App.show(to);
}

/* ---------------- Guía visual ---------------- */
function showGuide(onClose) {
  const m = showModal(`
    <div class="guide">
      <h2>Cómo se juega</h2>
      <div class="guide-grid">
        <div class="guide-card">
          <div class="g-icon">${icon('target')}</div>
          <b>Objetivo</b>
          <p>Baja los <b>${START_LIFE} PV</b> del rival a 0 atacándole con tus Pokémon.</p>
        </div>
        <div class="guide-card">
          <div class="g-icon">${icon('zap')}</div>
          <b>0. Moneda y preparación</b>
          <p>Una <b>moneda</b> decide quién empieza. En el <b>turno 0</b> los dos colocáis gratis hasta ${SETUP_MAX} Pokémon básicos. Quien empieza no puede atacar en su primer turno.</p>
        </div>
        <div class="guide-card">
          <div class="g-icon">${icon('zap')}</div>
          <b>1. Energía</b>
          <p>Juega <b>1 Energía por turno</b>. Las energías pagan el coste que aparece arriba a la derecha de cada carta.</p>
        </div>
        <div class="guide-card">
          <div class="g-icon">${icon('deck')}</div>
          <b>2. Juega cartas</b>
          <p>Haz clic en las cartas que <span class="green">brillan en verde</span>. Si no se puede, la carta te dice por qué.</p>
        </div>
        <div class="guide-card">
          <div class="g-icon">${icon('swords')}</div>
          <b>3. Ataca</b>
          <p>Tu Pokémon de la <b>casilla de ataque</b> golpea al atacante rival, que no devuelve el golpe. Si lo derrota, el <b>daño sobrante</b> va a la vida del rival.</p>
        </div>
      </div>
      <h3>Cómo leer una carta Pokémon</h3>
      <div class="legend">
        <div><span class="lg-badge atk">✦ 3 <small>ATK</small></span> <b>ATK</b>: daño que hace al atacar.</div>
        <div><span class="lg-badge hp">♥ 5 <small>PS</small></span> <b>PS</b>: vida. Si acumula ese daño, cae K.O. El daño <b>no se cura</b> solo.</div>
        <div><span class="lg-badge sup"><small>APOYO</small></span> <b>Apoyo</b>: no ataca, pero tiene una habilidad <b>♾️ pasiva</b> siempre activa, también desde el banquillo.</div>
        <div><b>▶ Al jugarlo</b>: efecto que ocurre una vez, al entrar en juego.</div>
        <div><b>⤴ Evolución</b>: se juega encima de su preevolución; la cura y la hace más fuerte.</div>
        <div><b>💤 Dormido</b>: no ataca en su próximo turno. <b>❄️ Congelado</b>: tampoco puede cambiarse.</div>
      </div>
      <h3>El tablero</h3>
      <p class="small">Tienes <b>7 casillas</b>: arriba, la <b>casilla de ataque</b>; debajo, <b>6 de banquillo</b> (2 filas de 3) donde esperan tus Pokémon. Si tu casilla de ataque queda vacía, elige gratis un Pokémon del banquillo para ocuparla. Una vez por turno puedes <b>cambiar</b> de atacante pagando ${RETREAT_COST} energía.</p>
      <p class="small">Para dañar al rival primero hay que <b>derribar su atacante</b>. Atacar no te hace daño: un Pokémon solo recibe daño cuando le atacan. Si el atacante rival cae, solo el <b>daño sobrante</b> (lo que excede sus PS) va a la vida del rival. Si el rival no tiene atacante, le golpeas directamente con todo tu ATK. Antes de atacar verás si <b>Resiste</b> o <b>Caerá</b>, el daño sobrante y <b>×2</b> si hay debilidad.</p>
      <p class="small muted">Atajos: <kbd>Espacio</kbd> acción principal · <kbd>Esc</kbd> cancelar · <kbd>?</kbd> esta ayuda · <kbd>M</kbd> sonido · <kbd>F</kbd> pantalla completa · <kbd>Tab</kbd> recorre tus cartas.</p>
      <div class="row-btns"><button class="btn primary" data-close>¡A jugar!</button></div>
    </div>`, { cls: 'wide', dismissable: false });
  $('[data-close]', m).onclick = () => { closeModal(); if (onClose) onClose(); };
}

/* ---------------- Atajos de teclado ---------------- */
// Solo se conserva el foco entre renderizados si se está jugando con teclado;
// con ratón, el foco queda libre y Espacio dispara siempre la acción principal.
let usingKeyboard = false;
document.addEventListener('pointerdown', () => { usingKeyboard = false; }, true);
document.addEventListener('keydown', e => { if (e.key === 'Tab') usingKeyboard = true; }, true);

document.addEventListener('keydown', e => {
  // e.defaultPrevented: la tecla ya la usó otro manejador (p. ej. Esc al cerrar un modal)
  if (e.defaultPrevented || App.current !== 'jugar' || !GameUI.g || $('#modal')) return;
  // solo con el foco fuera de controles: así Espacio/Enter no se roban a botones, desplegables, etc.
  if (e.target.matches && e.target.matches('input, select, textarea, summary, a, button, [role="button"], [tabindex]')) return;
  if (e.key === 'Escape') {
    if (GameUI.sel && true) { e.preventDefault(); onAction('cancel'); }
  } else if (e.key === ' ') {
    const main = $('[data-main]:not(:disabled)');
    if (main) { e.preventDefault(); main.click(); }
  } else if (e.key === '?') {
    showGuide();
  }
});
