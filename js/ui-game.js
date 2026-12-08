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
  difficulty: 'normal',
  rival: null,
  finished: false,
};

/* ---------------- Preparación ---------------- */
function renderPlaySetup(root) {
  const problems = State.deckProblems();
  const diffs = Object.entries(REWARDS).map(([k, r]) => `
    <button class="diff-card ${k}" data-diff="${k}" ${problems.length ? 'disabled' : ''}>
      <div class="diff-name">${r.name}</div>
      <div class="diff-desc">${k === 'facil' ? 'Rival con cartas comunes y jugadas despistadas.' : k === 'normal' ? 'Rival equilibrado con algunas raras.' : 'Rival con muchas raras y estrategia cuidadosa.'}</div>
      <div class="diff-reward">Victoria: ${pointsHTML(r.win)}<br><small>Derrota: ${pointsHTML(r.loss)}</small></div>
    </button>`).join('');
  root.innerHTML = `
    <section class="panel">
      <h2>⚔️ Jugar un duelo</h2>
      <p>Elige la dificultad del rival. Ganar da más puntos cuanto más difícil sea, y cada partida cuenta para tus misiones.</p>
      ${problems.length ? `<div class="warn">Tu mazo no es válido:<ul>${problems.map(p => `<li>${p}</li>`).join('')}</ul><button class="btn primary" data-go="mazo">Ir al editor de mazo</button></div>` : ''}
      <div class="diff-grid">${diffs}</div>
      <p class="muted">Tu mazo actual: ${State.deckCount()} cartas.</p>
    </section>`;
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
    blockResolver: null, difficulty, rival: { ...rival, types: aiDeck.types }, finished: false,
  });
  App.inGame = true;
  App.show('jugar');
  if (g.active === 1) runAITurn();
}

/* ---------------- Render del tablero ---------------- */
function renderGame(root) {
  const G = GameUI, g = G.g;
  if (!g) return renderPlaySetup(root);
  const me = g.players[0], foe = g.players[1];
  const myTurn = g.active === 0 && !g.winner;
  const mode = G.sel && G.sel.mode;

  const targetSet = new Set();
  let playerTargets = new Set();
  if (mode === 'target') {
    G.sel.targets.forEach(t => t.type === 'creature' ? targetSet.add(t.uid) : playerTargets.add(t.idx));
  }
  if (mode === 'evoBase') G.sel.bases.forEach(b => targetSet.add(b.uid));

  const combatAtk = new Map();
  if (g.combat) g.combat.attackers.forEach(a => combatAtk.set(a.uid, a));
  const humanBlocks = mode === 'block' ? G.blocks : null;
  const blockerOf = {};
  if (humanBlocks) for (const a in humanBlocks) blockerOf[humanBlocks[a]] = +a;
  else if (g.combat) g.combat.attackers.forEach(a => { if (a.blocker) blockerOf[a.blocker] = a.uid; });

  const creatureHTML = c => {
    const cls = ['creature'];
    if (c.tapped) cls.push('tapped');
    if (targetSet.has(c.uid)) cls.push('targetable');
    if (mode === 'attack' && c.owner === 0 && canAttack(g, c)) cls.push('can-act');
    if (G.attackers.has(c.uid) && mode === 'attack') cls.push('selected');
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
    const badges = [];
    if (c.sick && c.owner === g.active) badges.push('<span class="st" title="Acaba de entrar: no puede atacar este turno">💤</span>');
    if (c.frozen) badges.push('<span class="st" title="Congelado">❄️</span>');
    if (combatAtk.has(c.uid)) badges.push('<span class="st" title="Atacando">⚔️</span>');
    if (blockerOf[c.uid]) {
      const a = findCreature(g, blockerOf[c.uid]);
      badges.push(`<span class="st" title="Bloquea a ${a ? CARDS[a.id].name : ''}">🛡️</span>`);
    }
    const dmg = c.damage > 0 ? `<div class="dmg-badge">-${c.damage}</div>` : '';
    const evo = c.under.length ? `<div class="evo-stack" title="Evolucionado desde ${c.under.map(i => CARDS[i].name).join(' → ')}">${'▮'.repeat(c.under.length)}</div>` : '';
    let blockInfo = '';
    if (blockerOf[c.uid]) {
      const a = findCreature(g, blockerOf[c.uid]);
      if (a) blockInfo = `<div class="block-tag">🛡️ ${CARDS[a.id].name}</div>`;
    }
    return `<div class="${cls.join(' ')}" data-creature="${c.uid}">
      ${renderCard(c.id, { size: 'sm', atk, def })}
      <div class="badges">${badges.join('')}</div>${dmg}${evo}${blockInfo}
    </div>`;
  };

  const energyHTML = pl => {
    const s = energySummary(pl);
    const chips = COLOR_TYPES.filter(t => s[t]).map(t =>
      `<span class="energy-chip" style="--tc:${TYPES[t].color}" title="Energía ${TYPES[t].name}: ${s[t].free} libres de ${s[t].total}">${TYPES[t].icon} <b>${s[t].free}</b>/${s[t].total}</span>`).join('');
    return chips || '<span class="muted small">Sin energía</span>';
  };

  const playerPanel = (pl, idx) => {
    const isTarget = playerTargets.has(idx);
    const avatar = idx === 0 ? '🧑' : G.rival.avatar;
    const types = idx === 1 ? G.rival.types.map(t => TYPES[t].icon).join('') : '';
    return `<div class="player-panel ${idx === g.active ? 'active' : ''} ${isTarget ? 'targetable' : ''}" data-player="${idx}">
      <div class="avatar">${avatar}</div>
      <div class="pinfo">
        <div class="pname">${idx === 0 ? 'Tú' : pl.name} ${types}</div>
        <div class="life ${pl.life <= 5 ? 'low' : ''}">❤️ ${pl.life}</div>
        <div class="pmeta">🂠 Mazo ${pl.deck.length} · ✋ ${pl.hand.length} · 🗑️ ${pl.discard.length}</div>
      </div>
      <div class="energies">${energyHTML(pl)}</div>
    </div>`;
  };

  const handHTML = me.hand.map(inst => {
    const playable = myTurn && !G.busy && !mode && canCast(g, 0, inst);
    const pending = G.sel && G.sel.inst && G.sel.inst.uid === inst.uid;
    return `<div class="hand-card ${playable ? 'playable' : ''} ${pending ? 'pending' : ''}" data-hand="${inst.uid}">${renderCard(inst.id, { size: 'md' })}</div>`;
  }).join('');

  const foeHand = foe.hand.map(() => renderCard(null, { hidden: true, size: 'xs' })).join('');

  // Barra central: fase, aviso y botones
  let phase = '', prompt = '', buttons = '';
  if (g.winner !== null) {
    phase = g.winner === 0 ? '🏆 ¡Victoria!' : '💀 Derrota';
  } else if (g.active === 1) {
    phase = `Turno de ${foe.name}`;
    if (mode === 'block') {
      prompt = G.pickBlocker
        ? 'Ahora haz clic en el atacante que quieres bloquear.'
        : '¡Te atacan! Elige un Pokémon tuyo enderezado y luego el atacante a bloquear.';
      const incoming = g.combat.attackers.filter(a => !G.blocks[a.uid]).reduce((s, a) => s + getAtk(g, findCreature(g, a.uid)), 0);
      buttons = `<span class="muted small">Daño sin bloquear: <b>${incoming}</b></span><button class="btn primary" data-act="confirm-blocks">Confirmar bloqueos</button>`;
    } else prompt = '<span class="thinking">El rival está pensando…</span>';
  } else {
    phase = `Tu turno · ${g.attacked ? 'Fase principal 2' : 'Fase principal'}`;
    if (mode === 'target') {
      prompt = `Elige objetivo para <b>${CARDS[G.sel.inst.id].name}</b>: ${describeEffect(G.sel.effect)}`;
      buttons = '<button class="btn" data-act="cancel">Cancelar</button>';
    } else if (mode === 'evoBase') {
      prompt = `¿Qué Pokémon evoluciona a <b>${CARDS[G.sel.inst.id].name}</b>?`;
      buttons = '<button class="btn" data-act="cancel">Cancelar</button>';
    } else if (mode === 'attack') {
      prompt = 'Elige los Pokémon que atacarán (clic para marcar/desmarcar).';
      buttons = `<button class="btn" data-act="cancel">Cancelar</button><button class="btn" data-act="all-attack">Todos</button><button class="btn danger" data-act="confirm-attack">⚔️ Atacar (${G.attackers.size})</button>`;
    } else if (g.combat) {
      prompt = 'Resolviendo combate…';
    } else if (!G.busy) {
      const anyAttack = !g.attacked && me.board.some(c => canAttack(g, c));
      prompt = !g.energyPlayed && me.hand.some(c => CARDS[c.id].kind === 'energia')
        ? 'Puedes jugar 1 energía por turno. Las cartas jugables brillan.'
        : 'Juega cartas de tu mano, ataca o termina el turno.';
      buttons = `${anyAttack ? '<button class="btn danger" data-act="attack">⚔️ Combate</button>' : ''}<button class="btn primary" data-act="end-turn">Terminar turno ⏭</button>`;
    }
  }

  const logHTML = g.log.slice(-60).map(l => `<div class="log-line ${l.cls}">${l.msg}</div>`).join('');

  root.innerHTML = `
  <div class="game ${mode ? 'mode-' + mode : ''}">
    <div class="table">
      <div class="opp-hand">${foeHand}</div>
      ${playerPanel(foe, 1)}
      <div class="board foe-board">${foe.board.map(creatureHTML).join('') || '<div class="empty-board">Sin Pokémon en juego</div>'}</div>
      <div class="center-bar">
        <div class="phase">${phase}</div>
        <div class="prompt">${prompt}</div>
        <div class="actions">${buttons}</div>
      </div>
      <div class="board my-board">${me.board.map(creatureHTML).join('') || '<div class="empty-board">Juega Pokémon desde tu mano</div>'}</div>
      ${playerPanel(me, 0)}
      <div class="hand">${handHTML}</div>
    </div>
    <aside class="side">
      <div class="side-head">
        <span>Registro</span>
        <button class="btn small" data-act="surrender">🏳️ Rendirse</button>
      </div>
      <div class="log" id="game-log">${logHTML}</div>
      <details class="help-box"><summary>Debilidades (daño ×2)</summary>${weaknessTable()}</details>
    </aside>
  </div>`;

  const logEl = $('#game-log', root);
  if (logEl) logEl.scrollTop = logEl.scrollHeight;
  bindGameEvents(root);
}

function weaknessTable() {
  return '<div class="weak-table">' + COLOR_TYPES.concat('incoloro').filter(t => STRONG[t].length).map(t =>
    `<div>${TYPES[t].icon} ${TYPES[t].name} → ${STRONG[t].map(x => TYPES[x].icon).join(' ')}</div>`).join('') + '</div>';
}

function bindGameEvents(root) {
  $$('[data-hand]', root).forEach(el => el.onclick = () => onHandClick(+el.dataset.hand));
  $$('[data-creature]', root).forEach(el => el.onclick = () => onCreatureClick(+el.dataset.creature));
  $$('[data-player]', root).forEach(el => el.onclick = () => onPlayerClick(+el.dataset.player));
  $$('[data-act]', root).forEach(el => el.onclick = () => onAction(el.dataset.act));
}

function rerender() {
  if (App.current === 'jugar') renderGame($('#view'));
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

function doCast(inst, choice) {
  const G = GameUI;
  castCard(G.g, 0, inst.uid, choice);
  G.sel = null;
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
      await sleep(1300);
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
    case 'surrender':
      if (g.winner !== null) return;
      confirmModal('¿Seguro que quieres rendirte? Contará como derrota.', () => {
        g.winner = 1; g.phase = 'over';
        log(g, 'Te has rendido.', 'big');
        if (G.blockResolver) { const r = G.blockResolver; G.blockResolver = null; r(); }
        afterAction();
      });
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
    await sleep(1200);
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
    return `<li class="${m.progress >= t.goal ? 'done' : ''}">${t.text}: <b>${m.progress}/${t.goal}</b>${m.claimed ? ' ✔' : ''}</li>`;
  }).join('');
  const m = showModal(`
    <div class="result ${won ? 'win' : 'lose'}">
      <div class="result-icon">${won ? '🏆' : '💀'}</div>
      <h2>${won ? '¡Victoria!' : 'Derrota'}</h2>
      <p>${won ? `Has vencido a ${g.players[1].name}.` : `${g.players[1].name} te ha ganado. ¡A por la revancha!`}</p>
      <div class="reward">+${pts} 🪙</div>
      <div class="mission-progress"><b>Misiones diarias</b><ul>${missions}</ul></div>
      <div class="row-btns">
        <button class="btn" data-r="menu">Volver</button>
        <button class="btn" data-r="missions">Misiones${State.claimableCount() ? ` (${State.claimableCount()})` : ''}</button>
        <button class="btn primary" data-r="again">Jugar otra vez</button>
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
