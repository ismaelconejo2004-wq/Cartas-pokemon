'use strict';
/* =========================================================
   Motor de reglas del duelo
   ========================================================= */

const START_LIFE = 20;
const HAND_LIMIT = 7;
const BENCH_SIZE = 6;     // casillas de preparación
const RETREAT_COST = 1;   // energía para cambiar de atacante
const SETUP_MAX = 3;      // Pokémon básicos que se colocan gratis en el turno 0
let UID_SEQ = 1;

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function makePlayer(name, deckIds, isAI) {
  return {
    name, isAI, life: START_LIFE,
    deck: shuffle(deckIds.map(id => ({ uid: UID_SEQ++, id }))),
    hand: [], board: [], energies: [], discard: [],
    activeUid: null,      // Pokémon en la casilla de ataque (el resto de board es el banquillo)
    lost: false,
  };
}

function createGame(humanDeck, aiDeck, difficulty, rivalName) {
  const g = {
    players: [makePlayer('Tú', humanDeck, false), makePlayer(rivalName, aiDeck, true)],
    active: null, first: null,
    turn: 0, phase: 'setup', energyPlayed: false, attacked: false, retreated: false, winner: null, difficulty, log: [], fx: [],
    emit: () => {},
  };
  for (let i = 0; i < 2; i++) openingHand(g.players[i]);
  log(g, '— Turno 0: preparación —', 'turn');
  return g;
}

/* ---------------- Turno 0: moneda y preparación ---------------- */
// Lanza la moneda: devuelve 'cara' o 'cruz'
function flipCoin() { return Math.random() < 0.5 ? 'cara' : 'cruz'; }

function isSetupBasic(card) { return card.kind === 'pokemon' && !card.evo; }
function setupCount(pl) { return pl.board.length; }

// En el turno 0 cada jugador coloca gratis hasta SETUP_MAX Pokémon básicos
function canSetupPlace(g, pIdx, inst) {
  return g.phase === 'setup' && isSetupBasic(cardOf(inst)) && setupCount(g.players[pIdx]) < SETUP_MAX;
}

function setupPlace(g, pIdx, handUid) {
  const pl = g.players[pIdx];
  const i = pl.hand.findIndex(c => c.uid === handUid);
  if (i < 0 || !canSetupPlace(g, pIdx, pl.hand[i])) return false;
  const inst = pl.hand.splice(i, 1)[0];
  const c = {
    uid: inst.uid, id: inst.id, owner: pIdx, under: [],
    tapped: false, sick: false, frozen: false,
    damage: 0, cAtk: 0, cDef: 0, tAtk: 0, tDef: 0, dead: false,
  };
  pl.board.push(c);
  if (!getActive(pl)) pl.activeUid = c.uid;
  fx(g, { t: 'enter', uid: c.uid });
  return true;
}

// Durante la preparación: devolver a la mano un Pokémon colocado
function setupReturn(g, pIdx, uid) {
  const pl = g.players[pIdx];
  if (g.phase !== 'setup') return false;
  const i = pl.board.findIndex(c => c.uid === uid);
  if (i < 0) return false;
  const c = pl.board.splice(i, 1)[0];
  pl.hand.push({ uid: c.uid, id: c.id });
  if (pl.activeUid === uid) pl.activeUid = pl.board.length ? pl.board[0].uid : null;
  return true;
}

// Durante la preparación: elegir qué Pokémon colocado ocupa la casilla de ataque
function setupSetActive(g, pIdx, uid) {
  const pl = g.players[pIdx];
  if (g.phase !== 'setup' || !pl.board.some(c => c.uid === uid)) return false;
  pl.activeUid = uid;
  return true;
}

// Termina el turno 0 y empieza la partida con quien ganó la moneda
function beginGame(g, first) {
  if (g.phase !== 'setup') return;
  g.players.forEach((pl, i) => {
    const names = pl.board.map(c => (c.uid === pl.activeUid ? '<b>' : '') + CARDS[c.id].name + (c.uid === pl.activeUid ? '</b>' : ''));
    log(g, `${i === 0 ? 'Colocas' : pl.name + ' coloca'}: ${names.length ? names.join(', ') : 'ningún Pokémon'}.`, 'play');
  });
  g.first = first;
  g.active = first;
  g.phase = 'main';
  log(g, `Empieza ${first === 0 ? 'tú' : g.players[1].name}. Quien empieza no roba ni ataca en su primer turno.`);
  startTurn(g);
}

// Mano inicial con "mulligan" automático gratuito si la energía es muy desequilibrada
function openingHand(pl) {
  for (let attempt = 0; attempt < 3; attempt++) {
    pl.deck.push(...pl.hand);
    pl.hand = [];
    shuffle(pl.deck);
    for (let i = 0; i < 7; i++) pl.hand.push(pl.deck.pop());
    const en = pl.hand.filter(c => CARDS[c.id].kind === 'energia').length;
    const basic = pl.hand.some(c => isSetupBasic(CARDS[c.id]));
    if (en >= 2 && en <= 4 && basic) return;
  }
  // garantiza al menos un Pokémon básico para el turno 0
  if (!pl.hand.some(c => isSetupBasic(CARDS[c.id]))) {
    const di = pl.deck.findIndex(c => isSetupBasic(CARDS[c.id]));
    if (di >= 0) {
      const hi = pl.hand.findIndex(c => CARDS[c.id].kind !== 'energia');
      const swap = pl.deck.splice(di, 1)[0];
      pl.deck.push(...pl.hand.splice(hi >= 0 ? hi : 0, 1, swap));
      shuffle(pl.deck);
    }
  }
}

function fx(g, ev) { if (g.fx) g.fx.push(ev); }

function log(g, msg, cls = '') {
  g.log.push({ msg, cls, turn: g.turn });
  if (g.log.length > 200) g.log.shift();
}

function opp(idx) { return 1 - idx; }
function cardOf(x) { return CARDS[x.id]; }
function hasKw(c, kw) { return CARDS[c.id].kw && CARDS[c.id].kw.includes(kw); }

function findCreature(g, uid) {
  for (let p = 0; p < 2; p++) {
    const c = g.players[p].board.find(x => x.uid === uid);
    if (c) return c;
  }
  return null;
}

// Bonificaciones de las auras pasivas (propias o contra el rival)
function lordBonus(g, c, stat) {
  let b = 0;
  const myType = CARDS[c.id].type;
  for (let p = 0; p < 2; p++) {
    for (const o of g.players[p].board) {
      if (o.uid === c.uid) continue;
      const pas = CARDS[o.id].passive;
      const a = pas && pas.aura;
      if (!a) continue;
      const applies = a.side === 'enemy' ? p !== c.owner : p === c.owner;
      if (applies && (!a.type || a.type === myType)) b += a[stat] || 0;
    }
  }
  return b;
}
function isSupport(c) { return !!CARDS[c.id].support; }
function getAtk(g, c) {
  if (isSupport(c)) return 0;
  return Math.max(0, CARDS[c.id].atk + c.cAtk + c.tAtk + lordBonus(g, c, 'atk'));
}
function getDef(g, c) { return CARDS[c.id].def + c.cDef + c.tDef + lordBonus(g, c, 'def'); }
function hpLeft(g, c) { return getDef(g, c) - c.damage; }

function isWeak(attackerCard, defenderCard) {
  return (STRONG[attackerCard.type] || []).includes(defenderCard.type);
}
function combatDamage(g, src, tgt) {
  const base = getAtk(g, src);
  return isWeak(CARDS[src.id], CARDS[tgt.id]) ? base * 2 : base;
}

/* ---------------- Energía ---------------- */
// Fuentes de energía disponibles: cartas de Energía y Pokémon de apoyo con pasiva de energía
function energySources(pl) {
  const src = pl.energies.filter(e => !e.tapped).map(e => ({ type: e.type, ref: e }));
  for (const c of pl.board) {
    const p = CARDS[c.id].passive;
    if (p && p.energy && !c.tapped && !c.sick) src.push({ type: p.energy, ref: c, creature: true });
  }
  return src;
}

function canPay(pl, cost) {
  const src = energySources(pl);
  let flexible = src.filter(s => s.type === 'any').length;
  let colored = 0;
  for (const t in cost) {
    if (t === 'generic') continue;
    const have = src.filter(s => s.type === t).length;
    if (have < cost[t]) {
      flexible -= cost[t] - have;
      if (flexible < 0) return false;
    }
    colored += cost[t];
  }
  return src.length >= colored + (cost.generic || 0);
}

function pay(pl, cost) {
  const src = energySources(pl);
  const used = new Set();
  const take = s => { used.add(s); s.ref.tapped = true; };
  for (const t in cost) {
    if (t === 'generic') continue;
    let n = cost[t];
    for (const s of src) if (n > 0 && !used.has(s) && s.type === t) { take(s); n--; }
    for (const s of src) if (n > 0 && !used.has(s) && s.type === 'any') { take(s); n--; }
  }
  let n = cost.generic || 0;
  const rest = src.filter(s => !used.has(s));
  const counts = {};
  rest.forEach(s => { counts[s.type] = (counts[s.type] || 0) + 1; });
  // primero cartas de Energía (del tipo más abundante); los Pokémon y la energía comodín, al final
  rest.sort((x, y) => (x.creature - y.creature) || ((x.type === 'any') - (y.type === 'any')) || (counts[y.type] - counts[x.type]));
  for (const s of rest) if (n > 0) { take(s); n--; }
}

function energySummary(pl) {
  const s = {};
  for (const e of pl.energies) {
    s[e.type] = s[e.type] || { total: 0, free: 0 };
    s[e.type].total++;
    if (!e.tapped) s[e.type].free++;
  }
  s.creatures = { total: 0, free: 0 };
  for (const c of pl.board) {
    const p = CARDS[c.id].passive;
    if (p && p.energy) {
      s.creatures.total++;
      if (!c.tapped && !c.sick) s.creatures.free++;
    }
  }
  return s;
}

/* ---------------- Objetivos ---------------- */
function mainEffects(card) {
  if (card.kind === 'pokemon') return card.enter || [];
  return card.effects || [];
}
function targetEffect(card) {
  return mainEffects(card).find(e => e.target) || null;
}

function validTargets(g, pIdx, effect) {
  if (!effect || !effect.target) return [];
  const me = g.players[pIdx], foe = g.players[opp(pIdx)];
  const res = [];
  const okCreature = c => effect.do !== 'destroy' || !effect.maxDef || getDef(g, c) <= effect.maxDef;
  switch (effect.target) {
    case 'enemyAny':
      foe.board.forEach(c => res.push({ type: 'creature', uid: c.uid }));
      res.push({ type: 'player', idx: opp(pIdx) });
      break;
    case 'enemyCreature':
      foe.board.filter(okCreature).forEach(c => res.push({ type: 'creature', uid: c.uid }));
      break;
    case 'ownCreature':
      me.board.forEach(c => res.push({ type: 'creature', uid: c.uid }));
      break;
    case 'anyCreature':
      [...foe.board, ...me.board].forEach(c => res.push({ type: 'creature', uid: c.uid }));
      break;
  }
  return res;
}

function sameTarget(a, b) {
  return a && b && a.type === b.type && (a.type === 'player' ? a.idx === b.idx : a.uid === b.uid);
}

/* ---------------- Lanzar cartas ---------------- */
function evoBases(g, pIdx, card) {
  if (!card.evo) return [];
  return g.players[pIdx].board.filter(c => c.id === card.evo);
}

function isMyMain(g, pIdx) {
  return g.winner === null && g.active === pIdx && g.phase === 'main';
}

function canCast(g, pIdx, inst) {
  if (!isMyMain(g, pIdx)) return false;
  const pl = g.players[pIdx];
  const card = cardOf(inst);
  if (card.kind === 'energia') return !g.energyPlayed;
  if (!canPay(pl, card.cost)) return false;
  if (card.kind === 'pokemon') {
    if (card.evo) return evoBases(g, pIdx, card).length > 0;
    return !benchFull(pl);
  }
  const te = targetEffect(card);
  if (te && validTargets(g, pIdx, te).length === 0) return false;
  return true;
}

// choice = { evoBase: uid, target: {type, uid|idx} }
function castCard(g, pIdx, handUid, choice = {}) {
  const pl = g.players[pIdx];
  const i = pl.hand.findIndex(c => c.uid === handUid);
  if (i < 0) return false;
  const inst = pl.hand[i];
  if (!canCast(g, pIdx, inst)) return false;
  const card = cardOf(inst);
  const who = pIdx === 0 ? 'Juegas' : `${pl.name} juega`;

  if (card.kind === 'energia') {
    pl.hand.splice(i, 1);
    pl.energies.push({ uid: inst.uid, id: inst.id, type: card.type, tapped: false });
    g.energyPlayed = true;
    fx(g, { t: 'energy', p: pIdx });
    log(g, `${who} ${card.name}.`, 'energy');
    return true;
  }

  pay(pl, card.cost);
  pl.hand.splice(i, 1);

  if (card.kind === 'pokemon') {
    let creature;
    if (card.evo) {
      const bases = evoBases(g, pIdx, card);
      creature = bases.find(b => b.uid === choice.evoBase) || bases[0];
      const prev = CARDS[creature.id].name;
      creature.under.push(creature.id);
      creature.id = card.id;
      creature.damage = 0;
      creature.frozen = false;
      fx(g, { t: 'evolve', uid: creature.uid });
      log(g, `${pIdx === 0 ? 'Tu' : 'El'} ${prev} evoluciona a <b>${card.name}</b>!`, 'evolve');
      if (pIdx === 0) g.emit('evolve', { stage: card.stage, type: card.type });
    } else {
      creature = {
        uid: inst.uid, id: inst.id, owner: pIdx, under: [],
        tapped: false, sick: !card.kw.includes('prisa'), frozen: false,
        damage: 0, cAtk: 0, cDef: 0, tAtk: 0, tDef: 0, dead: false,
      };
      pl.board.push(creature);
      const toActive = !getActive(pl);
      if (toActive) pl.activeUid = creature.uid;
      fx(g, { t: 'enter', uid: creature.uid });
      log(g, `${who} <b>${card.name}</b> ${toActive ? 'en la casilla de ataque' : 'en el banquillo'}.`, 'play');
    }
    if (pIdx === 0) g.emit('playPokemon', { type: card.type });
    if (card.enter) resolveEffects(g, pIdx, card.enter, choice.target, card);
  } else {
    pl.discard.push(inst.id);
    log(g, `${who} <b>${card.name}</b>.`, 'spell');
    if (pIdx === 0) g.emit('castSpell', { type: card.type });
    resolveEffects(g, pIdx, card.effects, choice.target, card);
  }
  checkState(g);
  return true;
}

/* ---------------- Efectos ---------------- */
function targetName(g, t) {
  if (!t) return '';
  if (t.type === 'player') return t.idx === 0 ? 'ti' : g.players[1].name;
  const c = findCreature(g, t.uid);
  return c ? CARDS[c.id].name : '';
}

function damagePlayer(g, idx, n, srcIdx) {
  if (n <= 0) return;
  g.players[idx].life -= n;
  fx(g, { t: 'pdmg', idx, n });
  if (idx === 1 && srcIdx === 0) g.emit('damagePlayer', {}, n);
}

function damageCreature(g, c, n) {
  if (n <= 0 || !c) return;
  c.damage += n;
  fx(g, { t: 'dmg', uid: c.uid, n });
}

function gainLife(g, idx, n) {
  if (n > 0) { g.players[idx].life += n; fx(g, { t: 'heal', idx, n }); }
}

function drawCards(g, idx, n) {
  const pl = g.players[idx];
  for (let i = 0; i < n; i++) {
    if (!pl.deck.length) { pl.lost = true; log(g, `${idx === 0 ? 'No te quedan' : pl.name + ' no tiene'} cartas en el mazo.`, 'bad'); return; }
    pl.hand.push(pl.deck.pop());
  }
}

function resolveEffects(g, pIdx, effects, target, srcCard) {
  const me = g.players[pIdx], foe = g.players[opp(pIdx)];
  let firstTargetUsed = false;
  for (const e of effects) {
    let t = null;
    if (e.target) {
      if (firstTargetUsed) continue; // solo un efecto con objetivo por carta
      firstTargetUsed = true;
      t = target;
      if (!t) continue;
      const valid = validTargets(g, pIdx, e);
      if (!valid.some(v => sameTarget(v, t))) continue;
    }
    const tc = t && t.type === 'creature' ? findCreature(g, t.uid) : null;
    switch (e.do) {
      case 'damage':
      case 'drain':
        if (t.type === 'player') damagePlayer(g, t.idx, e.n, pIdx);
        else damageCreature(g, tc, e.n);
        log(g, `${srcCard.name} inflige ${e.n} de daño a ${targetName(g, t)}.`, 'dmg');
        if (e.do === 'drain') gainLife(g, pIdx, e.n);
        break;
      case 'destroy':
        tc.dead = true;
        log(g, `${srcCard.name} derrota a ${CARDS[tc.id].name}.`, 'dmg');
        break;
      case 'freeze':
        tc.tapped = true; tc.frozen = true;
        fx(g, { t: 'freeze', uid: tc.uid });
        log(g, `${CARDS[tc.id].name} queda congelado ❄️.`);
        break;
      case 'tap':
        tc.tapped = true;
        fx(g, { t: 'sleep', uid: tc.uid });
        log(g, `${CARDS[tc.id].name} se duerme 💤.`);
        break;
      case 'bounce': bounce(g, tc); break;
      case 'buff':
        tc.tAtk += e.atk; tc.tDef += e.def;
        fx(g, { t: 'buff', uid: tc.uid });
        log(g, `${CARDS[tc.id].name} obtiene +${e.atk}/+${e.def} este turno.`);
        break;
      case 'counters':
        tc.cAtk += e.atk; tc.cDef += e.def;
        fx(g, { t: 'buff', uid: tc.uid });
        log(g, `${CARDS[tc.id].name} obtiene +${e.atk}/+${e.def} permanente.`);
        break;
      case 'draw': drawCards(g, pIdx, e.n); break;
      case 'gain': gainLife(g, pIdx, e.n); log(g, `${pIdx === 0 ? 'Ganas' : me.name + ' gana'} ${e.n} PV.`, 'heal'); break;
      case 'discardOpp':
        for (let i = 0; i < e.n && foe.hand.length; i++) {
          const k = Math.floor(Math.random() * foe.hand.length);
          const [c] = foe.hand.splice(k, 1);
          foe.discard.push(c.id);
          log(g, `${opp(pIdx) === 0 ? 'Descartas' : foe.name + ' descarta'} ${CARDS[c.id].name}.`);
        }
        break;
      case 'tutor': {
        const options = me.deck.filter(c => CARDS[c.id].kind === 'pokemon' && (!e.basic || !CARDS[c.id].evo));
        if (options.length) {
          const pick = options[Math.floor(Math.random() * options.length)];
          me.deck.splice(me.deck.indexOf(pick), 1);
          me.hand.push(pick);
          shuffle(me.deck);
          log(g, `${pIdx === 0 ? 'Buscas' : me.name + ' busca'} ${pIdx === 0 ? CARDS[pick.id].name : 'un Pokémon'} en el mazo.`);
        }
        break;
      }
      case 'revive': {
        const options = me.discard.filter(id => CARDS[id].kind === 'pokemon');
        if (options.length) {
          const id = options[Math.floor(Math.random() * options.length)];
          me.discard.splice(me.discard.indexOf(id), 1);
          me.hand.push({ uid: UID_SEQ++, id });
          log(g, `${CARDS[id].name} vuelve a la mano desde los descartes.`);
        }
        break;
      }
      case 'damageEnemies':
        foe.board.forEach(c => damageCreature(g, c, e.n));
        log(g, `${srcCard.name} inflige ${e.n} de daño a cada Pokémon rival.`, 'dmg');
        break;
      case 'damageGround':
        [...foe.board, ...me.board].forEach(c => { if (!hasKw(c, 'volar')) damageCreature(g, c, e.n); });
        log(g, `${srcCard.name} sacude el terreno: ${e.n} de daño a cada Pokémon sin Volar.`, 'dmg');
        break;
      case 'damageEnemyPlayer':
        damagePlayer(g, opp(pIdx), e.n, pIdx);
        log(g, `${srcCard.name} inflige ${e.n} de daño a ${opp(pIdx) === 0 ? 'ti' : foe.name}.`, 'dmg');
        break;
      case 'tapEnemies':
        foe.board.forEach(c => { c.tapped = true; fx(g, { t: 'sleep', uid: c.uid }); });
        log(g, 'Todos los Pokémon rivales se duermen 💤.');
        break;
      case 'tapRandomEnemy': {
        const awake = shuffle(foe.board.filter(c => !c.tapped)).slice(0, e.n);
        awake.forEach(c => { c.tapped = true; fx(g, { t: 'sleep', uid: c.uid }); });
        if (awake.length) log(g, `${awake.map(c => CARDS[c.id].name).join(' y ')} se duerme${awake.length > 1 ? 'n' : ''} 💤.`);
        break;
      }
      case 'buffAll':
        me.board.forEach(c => { c.tAtk += e.atk; c.tDef += e.def; fx(g, { t: 'buff', uid: c.uid }); });
        log(g, `Los Pokémon de ${pIdx === 0 ? 'tu equipo' : me.name} obtienen +${e.atk}/+${e.def}.`);
        break;
      case 'countersAll':
        me.board.forEach(c => { c.cAtk += e.atk; c.cDef += e.def; fx(g, { t: 'buff', uid: c.uid }); });
        log(g, `Los Pokémon de ${pIdx === 0 ? 'tu equipo' : me.name} obtienen +${e.atk}/+${e.def} permanente.`);
        break;
    }
  }
}

function removeFromBoard(pl, c) {
  pl.board.splice(pl.board.indexOf(c), 1);
  if (pl.activeUid === c.uid) pl.activeUid = null;
}

function bounce(g, c) {
  const pl = g.players[c.owner];
  removeFromBoard(pl, c);
  fx(g, { t: 'bounce', uid: c.uid });
  pl.hand.push({ uid: UID_SEQ++, id: c.id });
  c.under.forEach(id => pl.discard.push(id));
  log(g, `${CARDS[c.id].name} vuelve a la mano.`);
}

/* ---------------- Comprobaciones de estado ---------------- */
function checkState(g) {
  let changed = true;
  while (changed) {
    changed = false;
    for (let p = 0; p < 2; p++) {
      const pl = g.players[p];
      for (const c of [...pl.board]) {
        if (c.dead || c.damage >= getDef(g, c)) {
          changed = true;
          die(g, c);
        }
      }
    }
  }
  if (g.winner !== null) return;
  const lost = g.players.map(pl => pl.life <= 0 || pl.lost);
  if (lost[0] || lost[1]) {
    g.winner = lost[0] && lost[1] ? 1 : (lost[0] ? 1 : 0);
    g.phase = 'over';
    log(g, g.winner === 0 ? '¡Has ganado el duelo!' : 'Has perdido el duelo.', 'big');
  }
}

function die(g, c) {
  const pl = g.players[c.owner];
  if (!pl.board.includes(c)) return;
  removeFromBoard(pl, c);
  fx(g, { t: 'ko', uid: c.uid });
  const card = CARDS[c.id];
  c.under.forEach(id => pl.discard.push(id));
  pl.discard.push(c.id);
  log(g, `${card.name} ${c.owner === 0 ? '(tuyo) ' : ''}ha sido derrotado.`, 'ko');
  if (c.owner === 1) g.emit('koEnemy', {});
  if (card.ex) {
    pl.life -= 3;
    log(g, `Regla EX: ${c.owner === 0 ? 'pierdes' : pl.name + ' pierde'} 3 PV.`, 'dmg');
  }
  if (card.death) resolveEffects(g, c.owner, card.death, null, card);
}

/* ---------------- Turnos ---------------- */
function startTurn(g) {
  const pl = g.players[g.active];
  g.turn++;
  g.energyPlayed = false;
  g.attacked = false;
  g.retreated = false;
  g.phase = 'main';
  pl.energies.forEach(e => { e.tapped = false; });
  pl.board.forEach(c => {
    if (c.frozen) { c.frozen = false; c.tapped = true; } else c.tapped = false;
    c.sick = false;
  });
  log(g, `— Turno ${g.turn}: ${g.active === 0 ? 'tu turno' : pl.name} —`, 'turn');
  fx(g, { t: 'turn', idx: g.active });
  if (g.turn > 1) drawCards(g, g.active, 1);
  runPassives(g, 'startTurn');
  checkState(g);
}

function runPassives(g, when) {
  const pl = g.players[g.active];
  for (const c of [...pl.board]) {
    const card = CARDS[c.id];
    const p = card.passive;
    if (!p || !p[when] || !pl.board.includes(c) || g.winner !== null) continue;
    fx(g, { t: 'passive', uid: c.uid });
    log(g, `♾️ ${card.name} usa ${p.name}.`, 'passive');
    resolveEffects(g, g.active, p[when], null, card);
    checkState(g);
  }
}

function endTurn(g) {
  if (g.winner !== null) return;
  const pl = g.players[g.active];
  runPassives(g, 'endTurn');
  if (g.winner !== null) return;
  // el daño se mantiene entre turnos; solo caducan las mejoras temporales
  for (const p of g.players) p.board.forEach(c => { c.tAtk = 0; c.tDef = 0; });
  while (pl.hand.length > HAND_LIMIT) {
    // descarta la carta más cara
    pl.hand.sort((a, b) => costTotal(CARDS[a.id].cost) - costTotal(CARDS[b.id].cost));
    const c = pl.hand.pop();
    pl.discard.push(c.id);
    log(g, `${g.active === 0 ? 'Descartas' : pl.name + ' descarta'} ${CARDS[c.id].name} (límite de mano).`);
  }
  g.active = opp(g.active);
  startTurn(g);
}

/* ---------------- Casillas: atacante y banquillo ---------------- */
// Cada entrenador tiene 1 casilla de ataque y 6 de banquillo (preparación).
function getActive(pl) { return pl.board.find(c => c.uid === pl.activeUid) || null; }
function benchOf(pl) { return pl.board.filter(c => c.uid !== pl.activeUid); }
function benchFull(pl) { return benchOf(pl).length >= BENCH_SIZE && getActive(pl) !== null; }

// Sube un Pokémon del banquillo a la casilla de ataque vacía (gratis)
function canPromote(g, pIdx) {
  const pl = g.players[pIdx];
  return isMyMain(g, pIdx) && !getActive(pl) && pl.board.length > 0;
}
function promote(g, pIdx, uid) {
  const pl = g.players[pIdx];
  if (!canPromote(g, pIdx)) return false;
  const c = pl.board.find(x => x.uid === uid);
  if (!c) return false;
  pl.activeUid = c.uid;
  fx(g, { t: 'promote', uid: c.uid });
  log(g, `${pIdx === 0 ? 'Subes' : pl.name + ' sube'} a <b>${CARDS[c.id].name}</b> a la casilla de ataque.`, 'play');
  return true;
}

// Cambia el atacante por uno del banquillo: 1 energía, una vez por turno
function canRetreat(g, pIdx) {
  const pl = g.players[pIdx];
  const a = getActive(pl);
  return isMyMain(g, pIdx) && !!a && !a.frozen && !g.retreated && benchOf(pl).length > 0 && canPay(pl, { generic: RETREAT_COST });
}
function retreat(g, pIdx, uid) {
  const pl = g.players[pIdx];
  if (!canRetreat(g, pIdx)) return false;
  const c = benchOf(pl).find(x => x.uid === uid);
  if (!c) return false;
  const old = getActive(pl);
  pay(pl, { generic: RETREAT_COST });
  pl.activeUid = c.uid;
  g.retreated = true;
  fx(g, { t: 'promote', uid: c.uid });
  log(g, `${pIdx === 0 ? 'Retiras' : pl.name + ' retira'} a ${CARDS[old.id].name} y ${pIdx === 0 ? 'subes' : 'sube'} a <b>${CARDS[c.id].name}</b>.`, 'play');
  return true;
}

/* ---------------- Combate ---------------- */
function canAttack(g, c) {
  return !isSupport(c) && !c.tapped && !c.sick && getAtk(g, c) > 0;
}
// ¿Puede el defensor devolver el golpe? (dormido/congelado no; contra Volar hace falta Volar o Alcance)
function canCounter(g, def, att) {
  if (def.tapped || getAtk(g, def) <= 0) return false;
  if (hasKw(att, 'volar') && !hasKw(def, 'volar') && !hasKw(def, 'alcance')) return false;
  return true;
}
// Quien empieza la partida no puede atacar en su primer turno (turno 1)
function firstTurnLock(g) { return g.turn === 1; }
function canAttackNow(g, pIdx) {
  const a = getActive(g.players[pIdx]);
  return isMyMain(g, pIdx) && !firstTurnLock(g) && !g.attacked && !!a && canAttack(g, a);
}

// Quién golpea primero: Primer golpe (atacando o defendiendo) y Vigilancia (solo defendiendo)
function strikeOrder(att, def) {
  const aFirst = hasKw(att, 'primerGolpe');
  const dFirst = hasKw(def, 'primerGolpe') || hasKw(def, 'vigilancia');
  if (aFirst && !dFirst) return 'att';
  if (dFirst && !aFirst) return 'def';
  return 'both';
}

// El atacante del jugador activo ataca. Devuelve un resumen para la interfaz.
function attack(g) {
  const atkIdx = g.active, defIdx = opp(atkIdx);
  if (!canAttackNow(g, atkIdx)) return null;
  const me = g.players[atkIdx], foe = g.players[defIdx];
  const a = getActive(me), d = getActive(foe);
  g.attacked = true;
  const atkName = CARDS[a.id].name;
  const foeName = defIdx === 0 ? 'ti' : foe.name;
  const base = getAtk(g, a);
  const result = { attacker: a.uid, defender: d ? d.uid : null, ko: false, attDied: false, direct: false };

  // Sin Pokémon atacante rival: golpe directo al entrenador
  if (!d) {
    log(g, `${atkName} ataca directamente a ${foeName}: no tiene Pokémon atacante.`, 'attack');
    damagePlayer(g, defIdx, base, atkIdx);
    log(g, `${atkName} inflige ${base} a ${foeName}.`, 'dmg');
    if (hasKw(a, 'drenaje')) gainLife(g, atkIdx, base);
    result.direct = true;
    checkState(g);
    return result;
  }

  log(g, `${atkName} ataca a ${CARDS[d.id].name}.`, 'attack');
  const counter = canCounter(g, d, a);
  const order = strikeOrder(a, d);
  const hpBefore = hpLeft(g, d);
  let dealt = 0;
  const hit = (src, tgt) => {
    const n = combatDamage(g, src, tgt);
    if (n <= 0) return 0;
    damageCreature(g, tgt, n);
    if (hasKw(src, 'veneno')) tgt.dead = true;
    log(g, `${CARDS[src.id].name} inflige ${n} a ${CARDS[tgt.id].name}${isWeak(CARDS[src.id], CARDS[tgt.id]) ? ' (¡debilidad ×2!)' : ''}.`, 'dmg');
    if (hasKw(src, 'drenaje')) gainLife(g, src.owner, n);
    return n;
  };
  const dies = c => c.dead || c.damage >= getDef(g, c);

  if (order === 'att') {
    dealt = hit(a, d);
    if (counter && !dies(d)) hit(d, a);
  } else if (order === 'def') {
    if (counter) hit(d, a);
    if (!dies(a)) dealt = hit(a, d);
  } else {
    dealt = hit(a, d);
    if (counter) hit(d, a);
  }
  if (!counter && getAtk(g, d) > 0 && !d.tapped && !dies(d)) log(g, `${CARDS[d.id].name} no puede devolver el golpe a un Pokémon con Volar.`);

  result.ko = dies(d);
  result.attDied = dies(a);
  // Regla principal: si cae el atacante rival, el nuestro golpea también al entrenador
  if (result.ko) {
    const excess = hasKw(a, 'arrollar') ? Math.max(0, dealt - Math.max(0, hpBefore)) : 0;
    const n = base + excess;
    if (n > 0) {
      damagePlayer(g, defIdx, n, atkIdx);
      log(g, `¡${CARDS[d.id].name} cae! ${atkName} inflige ${n} a ${foeName}${excess ? ' (arrollar)' : ''}.`, 'big');
    }
  }
  checkState(g);
  return result;
}

// Predicción del enfrentamiento entre dos Pokémon atacantes (IA e interfaz)
function simulateFight(g, a, b) {
  const aDmg = combatDamage(g, a, b);
  const bDmg = canCounter(g, b, a) ? combatDamage(g, b, a) : 0;
  const aKills = aDmg > 0 && (aDmg >= hpLeft(g, b) || hasKw(a, 'veneno'));
  const bKills = bDmg > 0 && (bDmg >= hpLeft(g, a) || hasKw(b, 'veneno'));
  const order = strikeOrder(a, b);
  if (order === 'att') return { blkDies: aKills, attDies: !aKills && bKills };
  if (order === 'def') return { attDies: bKills, blkDies: !bKills && aKills };
  return { attDies: bKills, blkDies: aKills };
}
