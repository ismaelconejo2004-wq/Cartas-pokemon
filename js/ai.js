'use strict';
/* =========================================================
   Inteligencia artificial del rival
   ========================================================= */

const RIVALS = [
  { name: 'Joven Tomás', avatar: '🧢' },
  { name: 'Cazabichos Leo', avatar: '🦗' },
  { name: 'Montañera Clara', avatar: '⛰️' },
  { name: 'Científico Raúl', avatar: '🥼' },
  { name: 'Nadadora Irene', avatar: '🏊' },
  { name: 'Karateka Bruno', avatar: '🥋' },
  { name: 'Médium Sara', avatar: '🔮' },
  { name: 'Recluta Rocket', avatar: '🚀' },
  { name: 'Domadragón Elsa', avatar: '🐉' },
  { name: 'Campista Dani', avatar: '⛺' },
];

const AI_RARITY_WEIGHTS = {
  facil:   { C: 10, U: 4, R: 1, RH: 0.3, UR: 0, SR: 0 },
  normal:  { C: 8, U: 6, R: 3, RH: 1.5, UR: 0.5, SR: 0.1 },
  dificil: { C: 5, U: 6, R: 5, RH: 3, UR: 1.5, SR: 0.5 },
};

function weightedPick(items, weightFn) {
  const total = items.reduce((s, x) => s + weightFn(x), 0);
  if (total <= 0) return null;
  let r = Math.random() * total;
  for (const x of items) {
    r -= weightFn(x);
    if (r <= 0) return x;
  }
  return items[items.length - 1];
}

// Genera un mazo de 40 cartas de 1-2 tipos
function generateAIDeck(difficulty) {
  const types = shuffle([...COLOR_TYPES]).slice(0, 2);
  const weights = AI_RARITY_WEIGHTS[difficulty];
  const pool = collectibleCards().filter(c => types.includes(c.type) || c.type === 'incoloro');
  const deck = {};
  let count = 0;
  const add = (id, n) => {
    const can = Math.min(n, MAX_COPIES - (deck[id] || 0));
    if (can > 0) { deck[id] = (deck[id] || 0) + can; count += can; }
    return can;
  };
  const addWithLine = (card, n) => {
    // asegura la línea evolutiva
    let base = card;
    const chain = [card];
    while (base.evo) { base = CARDS[base.evo]; chain.unshift(base); }
    chain.forEach((c, i) => add(c.id, i === 0 ? n + 1 : n));
  };

  let guard = 0;
  while (count < 24 && guard++ < 300) {
    const card = weightedPick(pool, c => {
      let w = weights[c.rarity] || 0;
      if (c.type === 'incoloro') w *= 0.5;
      if (c.kind !== 'pokemon') w *= 0.6;
      return w;
    });
    if (!card) break;
    if (card.kind === 'pokemon' && card.evo) addWithLine(card, 1 + Math.floor(Math.random() * 2));
    else add(card.id, 1 + Math.floor(Math.random() * 2));
  }
  // ajusta a exactamente 24 cartas no-energía
  const ids = Object.keys(deck);
  while (count > 24) {
    const removable = ids.filter(id => deck[id] > 1 || !collectibleCards().some(c => c.evo === id && deck[c.id]));
    const id = removable[Math.floor(Math.random() * removable.length)] || ids[0];
    deck[id]--; count--;
    if (!deck[id]) delete deck[id];
  }
  const list = [];
  for (const id in deck) for (let i = 0; i < deck[id]; i++) list.push(id);
  // energía según demanda de color
  const demand = {};
  types.forEach(t => { demand[t] = 1; });
  list.forEach(id => {
    const c = CARDS[id].cost;
    for (const t in c) if (t !== 'generic' && demand[t] !== undefined) demand[t] += c[t];
  });
  const totalDemand = Object.values(demand).reduce((a, b) => a + b, 0);
  let assigned = 0;
  types.forEach((t, i) => {
    const n = i === types.length - 1 ? 16 - assigned : Math.round(16 * demand[t] / totalDemand);
    for (let k = 0; k < n; k++) list.push('energia-' + t);
    assigned += n;
  });
  return { list, types };
}

/* ---------------- Valoraciones ---------------- */
function passiveValue(g, pIdx, card) {
  const p = card.passive;
  if (!p) return 0;
  const me = g.players[pIdx];
  let v = 0;
  if (p.aura) {
    const n = p.aura.side === 'enemy' ? g.players[opp(pIdx)].board.length : me.board.length;
    v += Math.max(1, n) * (Math.abs(p.aura.atk) * 1.5 + p.aura.def * 1.2);
  }
  for (const e of [...(p.startTurn || []), ...(p.endTurn || [])]) {
    if (e.do === 'gain') v += e.n * (me.life < 12 ? 2.5 : 1.5);
    else if (e.do === 'damageEnemyPlayer') v += e.n * 3;
    else if (e.do === 'damageEnemies') v += e.n * 2;
    else if (e.do === 'draw') v += e.n * 5;
    else if (e.do === 'tapRandomEnemy') v += e.n * 2.5;
  }
  if (p.energy) v += me.energies.length < 6 ? 5 : 2;
  return v;
}

function creatureValue(g, c) {
  const card = CARDS[c.id];
  return getAtk(g, c) * 1.2 + getDef(g, c) + card.kw.length * 1.2 + (card.ex ? 3 : 0) + costTotal(card.cost) * 0.5 +
    passiveValue(g, c.owner, card) * 0.5;
}

function bestTargetFor(g, pIdx, effect) {
  const targets = validTargets(g, pIdx, effect);
  const foe = g.players[opp(pIdx)];
  let best = null, bestVal = 0;
  for (const t of targets) {
    let v = 0;
    const c = t.type === 'creature' ? findCreature(g, t.uid) : null;
    const enemy = c && c.owner !== pIdx;
    switch (effect.do) {
      case 'damage':
      case 'drain':
        if (t.type === 'player') v = effect.n >= foe.life ? 1000 : effect.n * 1.1;
        else if (enemy) v = effect.n >= hpLeft(g, c) ? creatureValue(g, c) + 2 : 0.5;
        if (effect.do === 'drain') v += effect.n * 0.5;
        break;
      case 'destroy': if (enemy) v = creatureValue(g, c) + 2; break;
      case 'freeze': if (enemy) v = c.tapped ? getAtk(g, c) * 0.6 : getAtk(g, c) * 1.3 + 1; break;
      case 'tap': if (enemy && !c.tapped) v = getAtk(g, c) * 0.8 + 0.5; break;
      case 'bounce': if (enemy) v = creatureValue(g, c) * 0.8 + (c.under.length ? 3 : 0); break;
      case 'buff':
        if (!enemy && c) v = (canAttack(g, c) ? effect.atk * 1.5 : 0) + (effect.def ? 0.5 : 0);
        break;
      case 'counters': if (!enemy && c) v = (effect.atk + effect.def) * 1.5 + getAtk(g, c) * 0.1; break;
    }
    if (v > bestVal) { bestVal = v; best = t; }
  }
  return { target: best, value: bestVal };
}

function untargetedValue(g, pIdx, e) {
  const me = g.players[pIdx], foe = g.players[opp(pIdx)];
  switch (e.do) {
    case 'draw': return e.n * (me.hand.length < 4 ? 3 : 2);
    case 'gain': return me.life < 10 ? e.n * 1.2 : e.n * 0.4;
    case 'discardOpp': return foe.hand.length ? e.n * 2.5 : 0;
    case 'tutor': return me.deck.some(c => CARDS[c.id].kind === 'pokemon') ? 4 : 0;
    case 'revive': return me.discard.some(id => CARDS[id].kind === 'pokemon') ? 5 : 0;
    case 'damageEnemies':
      return foe.board.reduce((s, c) => s + (e.n >= hpLeft(g, c) ? creatureValue(g, c) : 0.5), 0);
    case 'damageGround': {
      const enemy = foe.board.filter(c => !hasKw(c, 'volar')).reduce((s, c) => s + (e.n >= hpLeft(g, c) ? creatureValue(g, c) : 0.3), 0);
      const own = me.board.filter(c => !hasKw(c, 'volar')).reduce((s, c) => s + (e.n >= hpLeft(g, c) ? creatureValue(g, c) : 0), 0);
      return enemy - own;
    }
    case 'damageEnemyPlayer': return e.n >= foe.life ? 1000 : e.n;
    case 'tapEnemies': return foe.board.filter(c => !c.tapped).reduce((s, c) => s + getAtk(g, c) * 0.6, 0);
    case 'buffAll': return me.board.filter(c => canAttack(g, c)).length * e.atk * 1.2;
    case 'countersAll': return me.board.length * (e.atk + e.def) * 1.3;
  }
  return 0;
}

function evaluateCast(g, pIdx, inst) {
  const card = CARDS[inst.id];
  const choice = {};
  let value = 0;
  const effects = mainEffects(card);
  const te = targetEffect(card);
  if (te) {
    const bt = bestTargetFor(g, pIdx, te);
    choice.target = bt.target;
    value += bt.value;
  }
  for (const e of effects) if (!e.target) value += untargetedValue(g, pIdx, e);

  if (card.kind === 'pokemon') {
    value += 6 + card.atk * 1.2 + card.def + card.kw.length * 1.5 + costTotal(card.cost) + passiveValue(g, pIdx, card);
    if (card.evo) {
      const bases = evoBases(g, pIdx, card);
      // evoluciona preferentemente al que puede atacar o está más dañado
      bases.sort((a, b) => (b.sick ? 0 : 2) + b.damage - ((a.sick ? 0 : 2) + a.damage));
      choice.evoBase = bases[0].uid;
      value += 8;
    }
  } else if (value < 1.5) {
    return { value: 0, choice };
  }
  return { value, choice };
}

function chooseEnergy(g, pIdx) {
  const pl = g.players[pIdx];
  const energies = pl.hand.filter(c => CARDS[c.id].kind === 'energia');
  if (!energies.length) return null;
  const have = {};
  pl.energies.forEach(e => { have[e.type] = (have[e.type] || 0) + 1; });
  const need = {};
  pl.hand.forEach(c => {
    const cost = CARDS[c.id].cost;
    for (const t in cost) if (t !== 'generic') need[t] = Math.max(need[t] || 0, cost[t]);
  });
  energies.sort((a, b) => {
    const ta = CARDS[a.id].type, tb = CARDS[b.id].type;
    return ((need[tb] || 0) - (have[tb] || 0)) - ((need[ta] || 0) - (have[ta] || 0));
  });
  return energies[0];
}

// Devuelve la siguiente acción de la fase principal o null
function aiNextAction(g, pIdx) {
  if (!isMyMain(g, pIdx)) return null;
  const pl = g.players[pIdx];
  if (!g.energyPlayed) {
    const en = chooseEnergy(g, pIdx);
    if (en) return { uid: en.uid, choice: {} };
  }
  const options = [];
  for (const inst of pl.hand) {
    const card = CARDS[inst.id];
    if (card.kind === 'energia' || !canCast(g, pIdx, inst)) continue;
    const ev = evaluateCast(g, pIdx, inst);
    if (ev.value > 0) options.push({ uid: inst.uid, choice: ev.choice, value: ev.value });
  }
  if (!options.length) return null;
  options.sort((a, b) => b.value - a.value);
  if (g.difficulty === 'facil' && options.length > 1 && Math.random() < 0.35) {
    return options[Math.floor(Math.random() * options.length)];
  }
  return options[0];
}

function aiChooseAttackers(g, pIdx) {
  const me = g.players[pIdx], foe = g.players[opp(pIdx)];
  const ready = me.board.filter(c => canAttack(g, c));
  if (!ready.length) return [];
  const blockers = foe.board.filter(c => !c.tapped);
  const totalAtk = ready.reduce((s, c) => s + getAtk(g, c), 0);

  // Ataque total si es probablemente letal
  const evasive = ready.filter(c => !blockers.some(b => canBlock(g, b, c)));
  const evasiveDmg = evasive.reduce((s, c) => s + getAtk(g, c), 0);
  if (evasiveDmg >= foe.life) return evasive.map(c => c.uid);
  if (g.difficulty !== 'facil' && totalAtk >= foe.life && ready.length > blockers.length + 1) return ready.map(c => c.uid);

  let attackers = [];
  for (const c of ready) {
    const possible = blockers.filter(b => canBlock(g, b, c));
    if (!possible.length) { attackers.push(c); continue; }
    const bad = possible.some(b => { const r = simulateFight(g, c, b); return r.attDies && !r.blkDies; });
    const badTrade = possible.some(b => {
      const r = simulateFight(g, c, b);
      return r.attDies && r.blkDies && creatureValue(g, b) < creatureValue(g, c) - 1;
    });
    if (!bad && !badTrade) attackers.push(c);
    else if (g.difficulty === 'facil' && Math.random() < 0.3) attackers.push(c);
  }

  // Defensa: en normal/difícil deja bloqueadores si el rival amenaza con matar
  if (g.difficulty !== 'facil') {
    const threat = foe.board.reduce((s, c) => s + getAtk(g, c), 0);
    if (threat >= me.life - 2) {
      attackers.sort((a, b) => getAtk(g, b) - getAtk(g, a));
      const keep = Math.min(attackers.length, foe.board.length);
      const keepers = attackers.filter(c => !hasKw(c, 'vigilancia')).slice(-keep);
      attackers = attackers.filter(c => !keepers.includes(c) || evasiveDmg + getAtk(g, c) >= foe.life);
    }
  }
  return attackers.map(c => c.uid);
}

function aiChooseBlocks(g, defIdx) {
  const me = g.players[defIdx];
  const attackers = g.combat.attackers.map(a => findCreature(g, a.uid)).filter(Boolean);
  attackers.sort((a, b) => getAtk(g, b) - getAtk(g, a));
  const available = me.board.filter(c => !c.tapped);
  const blocks = {};
  const used = new Set();
  const free = () => available.filter(b => !used.has(b.uid));

  for (const a of attackers) {
    const cands = free().filter(b => canBlock(g, b, a));
    if (!cands.length) continue;
    if (g.difficulty === 'facil' && Math.random() < 0.3) continue;
    const results = cands.map(b => ({ b, r: simulateFight(g, a, b) }));
    const kill = results.filter(x => x.r.attDies && !x.r.blkDies).sort((x, y) => creatureValue(g, x.b) - creatureValue(g, y.b));
    const wall = results.filter(x => !x.r.blkDies).sort((x, y) => creatureValue(g, x.b) - creatureValue(g, y.b));
    const trade = results.filter(x => x.r.attDies && x.r.blkDies && creatureValue(g, x.b) <= creatureValue(g, a) + 1);
    const pick = (kill[0] || wall[0] || trade[0] || null);
    if (pick) { blocks[a.uid] = pick.b.uid; used.add(pick.b.uid); }
  }

  // Bloqueos de emergencia si el daño entrante es letal
  const incoming = () => attackers.filter(a => !blocks[a.uid]).reduce((s, a) => s + getAtk(g, a), 0);
  if (incoming() >= me.life) {
    const unblocked = attackers.filter(a => !blocks[a.uid]).sort((a, b) => getAtk(g, b) - getAtk(g, a));
    for (const a of unblocked) {
      if (incoming() < me.life) break;
      const cands = free().filter(b => canBlock(g, b, a)).sort((x, y) => creatureValue(g, x) - creatureValue(g, y));
      if (cands.length) { blocks[a.uid] = cands[0].uid; used.add(cands[0].uid); }
    }
  }
  return blocks;
}
