'use strict';
/* =========================================================
   Pantalla de juego: preparación y tablero
   ========================================================= */

const GameUI = {
  g: null,
  sel: null,            // modo de selección actual
  attackers: new Set(),
  blocks: {},           // atacante -> bloqueador (fase de bloqueo humana)
  pickBlocker: null,
  busy: false,
  blockResolver: null,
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
    g, sel: null, attackers: new Set(), blocks: {}, pickBlocker: null, busy: false,
    blockResolver: null, difficulty, rival: { ...rival, types: aiDeck.types }, finished: false, seenHand: new Set(),
  });
  App.inGame = true;
  App.show('jugar');
  const go = () => { if (g.active === 1) runAITurn(); };
  if (!State.data.seenGuide) {
    State.data.seenGuide = true;
    State.save();
    showGuide(go);
  } else go();
}

/* ---------------- Render del tablero ---------------- */
function statusOf(g, c, blockerOf) {
  if (blockerOf[c.uid]) return null; // lo indica la etiqueta de bloqueo
  if (c.frozen) return ['❄ Congelado', 'frozen'];
  if (g.combat && g.combat.attackers.some(a => a.uid === c.uid)) return [icon('swords') + ' Atacando', 'attacking'];
  if (c.tapped) return ['Agotado', 'tired'];
  if (c.sick && c.owner === g.active && !isSupport(c)) return [icon('hourglass') + ' Recién llegado', 'new'];
  return null;
}

function renderGame(root) {
  const G = GameUI, g = G.g;
  if (!g) return renderPlaySetup(root);
  const me = g.players[0], foe = g.players[1];
  const myTurn = g.active === 0 && g.winner === null;
  const mode = G.sel && G.sel.mode;

  const targetSet = new Set();
  const playerTargets = new Set();
  if (mode === 'target') G.sel.targets.forEach(t => t.type === 'creature' ? targetSet.add(t.uid) : playerTargets.add(t.idx));
  if (mode === 'evoBase') G.sel.bases.forEach(b => targetSet.add(b.uid));

  // Emparejamientos de combate (atacante -> bloqueador) y su resultado previsto
  const combatAtk = new Map();
  if (g.combat) g.combat.attackers.forEach(a => combatAtk.set(a.uid, a));
  const pairs = {}; // attackerUid -> blockerUid
  if (mode === 'block') Object.assign(pairs, G.blocks);
  else if (g.combat) g.combat.attackers.forEach(a => { if (a.blocker) pairs[a.uid] = a.blocker; });
  const blockerOf = {};
  const outcome = {}; // uid -> {dies, weak}
  for (const au in pairs) {
    const a = findCreature(g, +au), b = findCreature(g, pairs[au]);
    if (!a || !b) continue;
    blockerOf[b.uid] = a.uid;
    const r = simulateFight(g, a, b);
    outcome[a.uid] = { dies: r.attDies, weak: isWeak(CARDS[b.id], CARDS[a.id]) && getAtk(g, b) > 0 };
    outcome[b.uid] = { dies: r.blkDies, weak: isWeak(CARDS[a.id], CARDS[b.id]) };
  }

  const creatureHTML = c => {
    const cls = ['creature'];
    if (c.tapped) cls.push('tapped');
    if (c.frozen) cls.push('frozen');
    if (isSupport(c)) cls.push('is-support');
    if (targetSet.has(c.uid)) cls.push('targetable');
    if (mode === 'attack' && c.owner === 0 && canAttack(g, c)) cls.push('can-act');
    if (mode === 'attack' && G.attackers.has(c.uid)) cls.push('selected');
    if (combatAtk.has(c.uid)) cls.push('attacking');
    if (blockerOf[c.uid]) cls.push('blocking');
    if (mode === 'block') {
      if (c.owner === 0 && !c.tapped && !blockerOf[c.uid]) cls.push('can-act');
      if (G.pickBlocker === c.uid) cls.push('selected');
      if (c.owner === 1 && combatAtk.has(c.uid) && G.pickBlocker) {
        const b = findCreature(g, G.pickBlocker);
        if (b && canBlock(g, b, c)) cls.push('targetable');
      }
    }
    const atk = getAtk(g, c), def = getDef(g, c);
    const st = statusOf(g, c, blockerOf);
    let tags = st ? `<div class="status-line ${st[1]}">${st[0]}</div>` : '';
    if (blockerOf[c.uid]) {
      const a = findCreature(g, blockerOf[c.uid]);
      tags = `<div class="status-line block">${icon('shield')} Bloquea a ${a ? CARDS[a.id].name : ''}</div>`;
    }
    const o = outcome[c.uid];
    const pred = o ? `<div class="predict ${o.dies ? 'dies' : 'lives'}">${o.weak ? '<span class="weak">×2</span>' : ''}${o.dies ? icon('skull') + ' Caerá' : icon('check') + ' Resiste'}</div>` : '';
    const evo = c.under.length ? `<div class="evo-stack" title="Evolucionado desde ${c.under.map(i => CARDS[i].name).join(' → ')}">${c.under.map(() => '◆').join('')}</div>` : '';
    const interactive = cls.includes('targetable') || cls.includes('can-act') || cls.includes('selected');
    return `<div class="${cls.join(' ')}" data-creature="${c.uid}" ${interactive ? `role="button" tabindex="0" aria-label="${CARDS[c.id].name}, ${atk} ATK, ${def - c.damage} PS"` : ''}>
      ${renderCard(c.id, { size: 'sm', atk, def, hp: def - c.damage })}
      ${pred}${evo}${tags}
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
    return `<div class="player-panel ${idx === 0 ? 'me' : 'foe'} ${idx === g.active ? 'active' : ''} ${isTarget ? 'targetable' : ''}" data-player="${idx}" ${isTarget ? `role="button" tabindex="0" aria-label="Elegir como objetivo a ${idx === 0 ? 'ti' : pl.name}"` : ''}>
      <div class="avatar ${idx === 0 ? 'me' : ''}">${avatar}</div>
      <div class="pinfo">
        <div class="pname">${idx === 0 ? 'Tú' : pl.name} ${types}${turn}</div>
        <div class="life-row" title="Puntos de vida">
          <span class="life ${pl.life <= 5 ? 'low' : ''}">${icon('heart')}<b>${pl.life}</b></span>
          <div class="life-bar" role="progressbar" aria-label="Vida" aria-valuemin="0" aria-valuemax="${START_LIFE}" aria-valuenow="${pl.life}"><div style="width:${pct}%"></div></div>
          <div class="pmeta">
            <span title="Cartas en el mazo">${icon('deck')} ${pl.deck.length}</span>
            <span title="Cartas en la mano">${icon('hand')} ${pl.hand.length}</span>
            <span title="Cartas descartadas">${icon('trash')} ${pl.discard.length}</span>
          </div>
        </div>
      </div>
      <div class="energies">${energyHTML(pl)}</div>
    </div>`;
  };

  const n = me.hand.length;
  const handHTML = me.hand.map((inst, i) => {
    const playable = myTurn && !G.busy && !mode && g.phase === 'main' && canCast(g, 0, inst);
    const pending = G.sel && G.sel.inst && G.sel.inst.uid === inst.uid;
    const off = i - (n - 1) / 2;
    const fresh = !G.seenHand.has(inst.uid);
    G.seenHand.add(inst.uid);
    const why = myTurn && !G.busy && !mode && g.phase === 'main' && !playable ? `<div class="why">${whyShort(g, inst)}</div>` : '';
    return `<div class="hand-card ${playable ? 'playable' : ''} ${pending ? 'pending' : ''} ${fresh ? 'fresh' : ''}" data-hand="${inst.uid}" role="button" tabindex="0" aria-label="${CARDS[inst.id].name}${playable ? ', se puede jugar' : ''}" style="--rot:${(off * 3).toFixed(1)}deg;--lift:${(Math.abs(off) * Math.abs(off) * 2.2).toFixed(1)}px;--i:${i}">${renderCard(inst.id, { size: 'md' })}${why}</div>`;
  }).join('');

  const foeHand = foe.hand.map(() => renderCard(null, { hidden: true, size: 'xs' })).join('');

  // Barra central: pasos del turno, indicación y botones
  let phase = '', prompt = '', buttons = '', steps = '';
  if (g.winner !== null) {
    phase = g.winner === 0 ? icon('trophy') + ' ¡Victoria!' : icon('skull') + ' Derrota';
  } else if (g.active === 1) {
    phase = `Turno de ${foe.name}`;
    if (mode === 'block') {
      prompt = G.pickBlocker
        ? '<b>2.</b> Ahora haz clic en el <b>atacante</b> (borde naranja) que quieres frenar.'
        : '<b>¡Te atacan!</b> <b>1.</b> Haz clic en un Pokémon tuyo (borde azul) para bloquear. Si no bloqueas, el daño va a tus PV.';
      const incoming = g.combat.attackers.filter(a => !G.blocks[a.uid]).reduce((s, a) => s + getAtk(g, findCreature(g, a.uid)), 0);
      buttons = `<span class="incoming ${incoming >= me.life ? 'lethal' : ''}">Recibirás <b>${incoming}</b> de daño</span><button class="btn primary" data-act="confirm-blocks" data-main>${icon('check')} Confirmar bloqueos <kbd>Espacio</kbd></button>`;
    } else prompt = '<span class="thinking">El rival está pensando</span>';
  } else {
    const hasEnergyInHand = me.hand.some(c => CARDS[c.id].kind === 'energia');
    const anyAttack = !g.attacked && me.board.some(c => canAttack(g, c));
    const step = (ic, label, state) => `<span class="step ${state}">${icon(state === 'done' ? 'check' : ic)} ${label}</span>`;
    steps = `<div class="steps" aria-label="Pasos del turno">
      ${step('zap', 'Energía', g.energyPlayed ? 'done' : hasEnergyInHand ? 'now' : 'skip')}
      ${step('deck', 'Jugar cartas', g.attacked ? 'done' : 'now')}
      ${step('swords', 'Atacar', g.attacked ? 'done' : anyAttack ? 'now' : 'skip')}
      ${step('skip', 'Fin', 'next')}
    </div>`;
    phase = 'Tu turno';
    if (mode === 'target') {
      prompt = `${icon('target')} Elige objetivo para <b>${CARDS[G.sel.inst.id].name}</b> (brillan en amarillo): ${describeEffect(G.sel.effect)}`;
      buttons = '<button class="btn ghost" data-act="cancel">Cancelar <kbd>Esc</kbd></button>';
    } else if (mode === 'evoBase') {
      prompt = `⤴ ¿Qué Pokémon evoluciona a <b>${CARDS[G.sel.inst.id].name}</b>?`;
      buttons = '<button class="btn ghost" data-act="cancel">Cancelar <kbd>Esc</kbd></button>';
    } else if (mode === 'attack') {
      prompt = 'Haz clic en tus Pokémon (borde azul) para elegir quién ataca. El rival decidirá si bloquea.';
      buttons = `<button class="btn ghost" data-act="cancel">Cancelar <kbd>Esc</kbd></button><button class="btn" data-act="all-attack">Todos</button><button class="btn danger" data-act="confirm-attack" data-main ${G.attackers.size ? '' : 'disabled'}>${icon('swords')} Atacar con ${G.attackers.size} <kbd>Espacio</kbd></button>`;
    } else if (g.combat) {
      prompt = `${icon('swords')} ¡Combate!`;
    } else if (!G.busy) {
      if (!g.energyPlayed && hasEnergyInHand) prompt = 'Empieza jugando <b>1 Energía</b>. Las cartas que puedes jugar brillan en <span class="green">verde</span>.';
      else if (me.hand.some(c => canCast(g, 0, c))) prompt = 'Juega las cartas que brillan en <span class="green">verde</span>' + (anyAttack ? ' y luego pulsa <b>Atacar</b>.' : '.');
      else if (anyAttack) prompt = 'Pulsa <b>Atacar</b> para lanzar a tus Pokémon contra el rival.';
      else prompt = 'No puedes hacer nada más: pulsa <b>Terminar turno</b>.';
      const idle = !me.hand.some(c => canCast(g, 0, c));
      buttons = `${anyAttack ? `<button class="btn danger" data-act="attack" ${idle ? 'data-main' : ''}>${icon('swords')} Atacar${idle ? ' <kbd>Espacio</kbd>' : ''}</button>` : ''}<button class="btn primary ${!anyAttack && idle ? 'glow' : ''}" data-act="end-turn" ${anyAttack && idle ? '' : 'data-main'}>Terminar turno ${anyAttack && idle ? icon('skip') : '<kbd>Espacio</kbd>'}</button>`;
    }
  }

  const logHTML = g.log.slice(-60).map(l => `<div class="log-line ${l.cls}">${l.msg}</div>`).join('');

  root.innerHTML = `
  <div class="game ${mode ? 'mode-' + mode : ''}">
    <div class="table">
      <div class="opp-hand" title="Cartas en la mano del rival">${foeHand}</div>
      ${playerPanel(foe, 1)}
      <div class="board foe-board" aria-label="Pokémon rivales"><div class="board-label">Rival</div>${foe.board.map(creatureHTML).join('') || '<div class="empty-board">El rival no tiene Pokémon en juego</div>'}</div>
      <div class="center-bar">
        <div class="phase">${phase}</div>
        ${steps}
        <div class="prompt">${prompt}</div>
        <div class="actions">${buttons}</div>
      </div>
      <div class="board my-board" aria-label="Tus Pokémon"><div class="board-label">Tú</div>${me.board.map(creatureHTML).join('') || '<div class="empty-board">Juega Pokémon desde tu mano para defenderte y atacar</div>'}</div>
      ${playerPanel(me, 0)}
      <div class="hand" aria-label="Tu mano">${handHTML}</div>
    </div>
    <aside class="side">
      <div class="side-head">
        <span>Registro</span>
        <span class="side-btns"><button class="btn small ghost" data-act="help" title="Ayuda (?)">${icon('help')} Ayuda</button><button class="btn small ghost" data-act="surrender">${icon('flag')} Rendirse</button></span>
      </div>
      <div class="log" id="game-log" role="log" aria-label="Registro de la partida">${logHTML}</div>
      <details class="help-box"><summary>Debilidades (daño ×2)</summary>${weaknessTable()}</details>
    </aside>
  </div>`;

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
  $$('[data-creature]', root).forEach(el => rects.set(+el.dataset.creature, { rect: el.getBoundingClientRect(), html: el.querySelector('.card').outerHTML }));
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
      case 'enter': restart(elOf(ev.uid), 'fx-enter'); break;
      case 'evolve': restart(elOf(ev.uid), 'fx-evolve'); float(ev.uid, '¡Evoluciona!', 'evo'); break;
      case 'dmg': restart(elOf(ev.uid), 'fx-hit'); float(ev.uid, '-' + ev.n, 'dmg'); break;
      case 'pdmg': restart($(`[data-player="${ev.idx}"]`), 'fx-hit'); float('p' + ev.idx, '-' + ev.n + ' PV', 'dmg'); break;
      case 'heal': restart($(`[data-player="${ev.idx}"]`), 'fx-heal'); float('p' + ev.idx, '+' + ev.n + ' PV', 'heal'); break;
      case 'freeze': restart(elOf(ev.uid), 'fx-freeze'); float(ev.uid, '❄️', 'info'); break;
      case 'sleep': float(ev.uid, '💤', 'info'); break;
      case 'buff': restart(elOf(ev.uid), 'fx-buff'); break;
      case 'passive': restart(elOf(ev.uid), 'fx-passive'); float(ev.uid, '♾️', 'info'); break;
      case 'turn': showTurnBanner(ev.idx); break;
      case 'ko':
      case 'bounce': {
        const old = oldRects.get(ev.uid);
        if (!old || elOf(ev.uid)) break;
        const ghost = document.createElement('div');
        ghost.className = 'ko-ghost ' + (ev.t === 'ko' ? 'ko' : 'bounce');
        ghost.innerHTML = old.html + (ev.t === 'ko' ? '<div class="ko-stamp">K.O.</div>' : '');
        Object.assign(ghost.style, { left: old.rect.left + 'px', top: old.rect.top + 'px', width: old.rect.width + 'px', height: old.rect.height + 'px' });
        document.body.appendChild(ghost);
        setTimeout(() => ghost.remove(), 1100);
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
  document.body.appendChild(d);
  await sleep(ms);
  d.classList.add('out');
  await sleep(250);
  d.remove();
}

// Los atacantes se lanzan hacia delante antes de resolver el combate
async function lungeAttackers() {
  const g = GameUI.g;
  if (!g.combat) return;
  g.combat.attackers.forEach(a => {
    const el = $(`[data-creature="${a.uid}"]`);
    if (el) { el.classList.remove('fx-lunge'); void el.offsetWidth; el.classList.add('fx-lunge'); }
  });
  await sleep(420);
}

/* ---------------- Interacción ---------------- */
function onHandClick(uid) {
  const G = GameUI, g = G.g;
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
  return 'Sin objetivos';
}

function whyCantCast(g, inst) {
  const card = CARDS[inst.id];
  if (g.phase !== 'main') return 'Ahora no puedes jugar cartas.';
  if (card.kind === 'energia') return 'Ya has jugado una energía este turno.';
  if (card.evo && !evoBases(g, 0, card).length) return `Necesitas a ${CARDS[card.evo].name} en juego para evolucionar.`;
  if (!canPay(g.players[0], card.cost)) return 'No tienes energía suficiente.';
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
  if (!G.sel) return;
  const mode = G.sel.mode;
  if (mode === 'target') {
    const t = G.sel.targets.find(x => x.type === 'creature' && x.uid === uid);
    if (t) doCast(G.sel.inst, { evoBase: G.sel.evoBase, target: t });
  } else if (mode === 'evoBase') {
    if (G.sel.bases.some(b => b.uid === uid)) proceedTarget(G.sel.inst, uid);
  } else if (mode === 'attack') {
    const c = findCreature(g, uid);
    if (c && c.owner === 0 && canAttack(g, c)) {
      G.attackers.has(uid) ? G.attackers.delete(uid) : G.attackers.add(uid);
      rerender();
    }
  } else if (mode === 'block') {
    const c = findCreature(g, uid);
    if (!c) return;
    if (c.owner === 0) {
      // ¿ya estaba asignado? lo quitamos
      for (const a in G.blocks) if (G.blocks[a] === uid) { delete G.blocks[a]; G.pickBlocker = null; return rerender(); }
      if (!c.tapped) G.pickBlocker = G.pickBlocker === uid ? null : uid;
      rerender();
    } else if (G.pickBlocker && g.combat.attackers.some(a => a.uid === uid)) {
      const b = findCreature(g, G.pickBlocker);
      if (!canBlock(g, b, c)) { toast('Ese Pokémon no puede bloquear a un atacante con Volar.', 'warn'); return; }
      G.blocks[uid] = G.pickBlocker;
      G.pickBlocker = null;
      rerender();
    }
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
      G.sel = null; G.attackers.clear(); rerender(); break;
    case 'attack':
      G.sel = { mode: 'attack' }; G.attackers.clear(); rerender(); break;
    case 'all-attack':
      g.players[0].board.filter(c => canAttack(g, c)).forEach(c => G.attackers.add(c.uid)); rerender(); break;
    case 'confirm-attack': {
      if (!G.attackers.size) { G.sel = null; return rerender(); }
      const uids = [...G.attackers];
      G.sel = null; G.attackers.clear();
      if (!declareAttack(g, uids)) return rerender();
      G.busy = true;
      setBlocks(g, aiChooseBlocks(g, 1));
      rerender();
      await sleep(1500);
      await lungeAttackers();
      resolveCombat(g);
      G.busy = false;
      afterAction();
      break;
    }
    case 'end-turn':
      if (G.busy) return;
      endTurn(g);
      afterAction();
      if (g.winner === null) runAITurn();
      break;
    case 'confirm-blocks':
      if (G.blockResolver) { const r = G.blockResolver; G.blockResolver = null; r(); }
      break;
    case 'help':
      showGuide();
      break;
    case 'surrender':
      if (g.winner !== null) return;
      confirmModal('La partida contará como derrota, aunque recibirás los puntos de consolación.', () => {
        g.winner = 1; g.phase = 'over';
        log(g, 'Te has rendido.', 'big');
        if (G.blockResolver) { const r = G.blockResolver; G.blockResolver = null; r(); }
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
  G.busy = true;
  rerender();
  await sleep(800);
  if (g !== G.g || g.winner !== null) return;

  await aiMainPhase(g);
  if (g !== G.g || g.winner !== null) return finishIfOver();

  const attackers = aiChooseAttackers(g, 1);
  if (attackers.length && declareAttack(g, attackers)) {
    const me = g.players[0];
    const canAnyBlock = g.combat.attackers.some(a => {
      const ac = findCreature(g, a.uid);
      return me.board.some(b => canBlock(g, b, ac));
    });
    if (canAnyBlock) {
      G.sel = { mode: 'block' }; G.blocks = {}; G.pickBlocker = null;
      rerender();
      await new Promise(res => { G.blockResolver = res; });
      if (g !== G.g || g.winner !== null) return finishIfOver();
      setBlocks(g, G.blocks);
      G.sel = null; G.blocks = {}; G.pickBlocker = null;
    }
    rerender();
    await sleep(1300);
    await lungeAttackers();
    resolveCombat(g);
    rerender();
    if (g.winner !== null) return finishIfOver();
    await sleep(700);
    await aiMainPhase(g);
    if (g.winner !== null) return finishIfOver();
  }
  await sleep(400);
  endTurn(g);
  G.busy = false;
  afterAction();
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
          <p>Baja los <b>20 PV</b> del rival a 0 atacándole con tus Pokémon.</p>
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
          <p>Pulsa <b>Atacar</b> y elige tus Pokémon. Un Pokémon recién jugado espera un turno para atacar.</p>
        </div>
      </div>
      <h3>Cómo leer una carta Pokémon</h3>
      <div class="legend">
        <div><span class="lg-badge atk">✦ 3 <small>ATK</small></span> <b>ATK</b>: daño que hace al atacar o bloquear.</div>
        <div><span class="lg-badge hp">♥ 5 <small>PS</small></span> <b>PS</b>: vida. Si recibe ese daño, cae K.O. Se cura al acabar cada turno.</div>
        <div><span class="lg-badge sup"><small>APOYO</small></span> <b>Apoyo</b>: no ataca, pero tiene una habilidad <b>♾️ pasiva</b> siempre activa y puede bloquear.</div>
        <div><b>▶ Al jugarlo</b>: efecto que ocurre una vez, al entrar en juego.</div>
        <div><b>⤴ Evolución</b>: se juega encima de su preevolución; la cura y la hace más fuerte.</div>
        <div><b>💤 Agotado</b>: ya atacó o está dormido; no puede bloquear. <b>❄️ Congelado</b>: tampoco en su próximo turno.</div>
      </div>
      <h3>Bloqueos</h3>
      <p class="small">Cuando te atacan, elige uno de tus Pokémon y luego el atacante que frena. Verás si cada uno <b>Resiste</b> o <b>Caerá</b>, y <b>×2</b> si hay debilidad de tipo.</p>
      <p class="small muted">Atajos: <kbd>Espacio</kbd> acción principal · <kbd>Esc</kbd> cancelar · <kbd>?</kbd> esta ayuda · <kbd>Tab</kbd> recorre tus cartas.</p>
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
    if (GameUI.sel && GameUI.sel.mode !== 'block') { e.preventDefault(); onAction('cancel'); }
  } else if (e.key === ' ') {
    const main = $('[data-main]:not(:disabled)');
    if (main) { e.preventDefault(); main.click(); }
  } else if (e.key === '?') {
    showGuide();
  }
});
