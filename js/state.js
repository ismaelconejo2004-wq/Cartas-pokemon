'use strict';
/* =========================================================
   Estado persistente: puntos, colección, mazo, misiones
   ========================================================= */

const SAVE_KEY = 'duelo-entrenadores-save-v1';
const MAX_COPIES = 3;
const MIN_DECK = 40;

const REWARDS = {
  facil:   { win: 60,  loss: 15, name: 'Fácil' },
  normal:  { win: 100, loss: 20, name: 'Normal' },
  dificil: { win: 160, loss: 25, name: 'Difícil' },
};

// Plantillas de misiones diarias
const DAILY_TEMPLATES = [
  { id: 'win1', text: 'Gana 1 partida', event: 'win', goal: 1, reward: 60 },
  { id: 'win2', text: 'Gana 2 partidas', event: 'win', goal: 2, reward: 120 },
  { id: 'games3', text: 'Juega 3 partidas', event: 'game', goal: 3, reward: 50 },
  { id: 'play8', text: 'Juega 8 Pokémon', event: 'playPokemon', goal: 8, reward: 40 },
  { id: 'evolve3', text: 'Evoluciona 3 Pokémon', event: 'evolve', goal: 3, reward: 50 },
  { id: 'dmg20', text: 'Inflige 20 de daño al entrenador rival', event: 'damagePlayer', goal: 20, reward: 50 },
  { id: 'ko6', text: 'Derrota 6 Pokémon rivales', event: 'koEnemy', goal: 6, reward: 50 },
  { id: 'spell4', text: 'Usa 4 cartas de Movimiento o Entrenador', event: 'castSpell', goal: 4, reward: 40 },
  { id: 'pack1', text: 'Abre 1 sobre', event: 'openPack', goal: 1, reward: 30 },
  { id: 'hard1', text: 'Gana una partida en dificultad Difícil', event: 'win', filter: { difficulty: 'dificil' }, goal: 1, reward: 120 },
  ...COLOR_TYPES.map(t => ({
    id: 'type_' + t, text: `Juega 5 Pokémon de tipo ${TYPES[t].name}`, event: 'playPokemon', filter: { type: t }, goal: 5, reward: 50,
  })),
];

const ACHIEVEMENTS = [
  { id: 'first_win', text: 'Primera victoria', desc: 'Gana tu primera partida.', stat: 'wins', goal: 1, reward: 100 },
  { id: 'wins10', text: 'Entrenador experto', desc: 'Gana 10 partidas.', stat: 'wins', goal: 10, reward: 300 },
  { id: 'wins50', text: 'Maestro de duelos', desc: 'Gana 50 partidas.', stat: 'wins', goal: 50, reward: 1000 },
  { id: 'hard1', text: 'Sin miedo', desc: 'Gana una partida en Difícil.', stat: 'winsHard', goal: 1, reward: 200 },
  { id: 'flawless', text: 'Victoria perfecta', desc: 'Gana una partida sin perder ningún PV.', stat: 'flawless', goal: 1, reward: 200 },
  { id: 'stage2', text: 'Evolución completa', desc: 'Evoluciona un Pokémon a Fase 2.', stat: 'stage2', goal: 1, reward: 100 },
  { id: 'evo25', text: 'Experto en evolución', desc: 'Evoluciona 25 Pokémon.', stat: 'evolutions', goal: 25, reward: 250 },
  { id: 'ko50', text: 'Imparable', desc: 'Derrota 50 Pokémon rivales.', stat: 'kos', goal: 50, reward: 250 },
  { id: 'packs10', text: 'Coleccionista', desc: 'Abre 10 sobres.', stat: 'packs', goal: 10, reward: 200 },
  { id: 'unique50', text: 'Pokédex en marcha', desc: 'Consigue 50 cartas distintas.', stat: 'unique', goal: 50, reward: 300 },
  { id: 'unique100', text: 'Pokédex avanzada', desc: 'Consigue 100 cartas distintas.', stat: 'unique', goal: 100, reward: 600 },
  { id: 'secret1', text: '¡Brillante!', desc: 'Consigue una carta Rara Secreta.', stat: 'secrets', goal: 1, reward: 250 },
];

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// PRNG con semilla (para que las misiones del día sean estables)
function seededRandom(seedStr) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) {
    h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return function () {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

const State = {
  data: null,
  listeners: [],

  fresh() {
    return {
      version: 1,
      started: false,
      starter: null,
      points: 0,
      collection: {},
      deck: { cards: {}, energy: {} },
      stats: { wins: 0, losses: 0, games: 0, winsHard: 0, flawless: 0, stage2: 0, evolutions: 0, kos: 0, packs: 0, secrets: 0 },
      daily: { date: null, rerolled: false, missions: [] },
      achievements: {},
    };
  },

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      this.data = raw ? Object.assign(this.fresh(), JSON.parse(raw)) : this.fresh();
    } catch (e) {
      this.data = this.fresh();
    }
    this.ensureDaily();
  },

  save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e) { /* sin almacenamiento */ }
    this.listeners.forEach(fn => fn());
  },

  onChange(fn) { this.listeners.push(fn); },

  reset() {
    this.data = this.fresh();
    this.ensureDaily();
    this.save();
  },

  chooseStarter(type) {
    const st = STARTERS[type];
    const d = this.data;
    d.started = true;
    d.starter = type;
    d.points = 300;
    d.collection = {};
    for (const id in st.cards) d.collection[id] = st.cards[id];
    d.deck = { cards: Object.assign({}, st.cards), energy: Object.assign({}, st.energy) };
    this.save();
  },

  /* ---------- Puntos ---------- */
  addPoints(n) { this.data.points += n; this.save(); },
  spend(n) {
    if (this.data.points < n) return false;
    this.data.points -= n;
    this.save();
    return true;
  },

  /* ---------- Colección ---------- */
  owned(id) { return this.data.collection[id] || 0; },
  addCards(ids) {
    for (const id of ids) {
      this.data.collection[id] = (this.data.collection[id] || 0) + 1;
      if (CARDS[id].rarity === 'SR') this.data.stats.secrets++;
    }
    this.save();
  },
  uniqueOwned() { return Object.keys(this.data.collection).filter(id => this.data.collection[id] > 0).length; },

  duplicatesValue() {
    let pts = 0, cards = 0;
    for (const id in this.data.collection) {
      const keep = Math.max(MAX_COPIES, this.data.deck.cards[id] || 0);
      const extra = this.data.collection[id] - keep;
      if (extra > 0) { pts += extra * RARITIES[CARDS[id].rarity].recycle; cards += extra; }
    }
    return { pts, cards };
  },
  recycleDuplicates() {
    const { pts } = this.duplicatesValue();
    for (const id in this.data.collection) {
      const keep = Math.max(MAX_COPIES, this.data.deck.cards[id] || 0);
      if (this.data.collection[id] > keep) this.data.collection[id] = keep;
    }
    this.data.points += pts;
    this.save();
    return pts;
  },

  /* ---------- Mazo ---------- */
  deckCount() {
    let n = 0;
    for (const id in this.data.deck.cards) n += this.data.deck.cards[id];
    for (const t in this.data.deck.energy) n += this.data.deck.energy[t];
    return n;
  },
  deckList() {
    const list = [];
    for (const id in this.data.deck.cards) for (let i = 0; i < this.data.deck.cards[id]; i++) list.push(id);
    for (const t in this.data.deck.energy) for (let i = 0; i < this.data.deck.energy[t]; i++) list.push('energia-' + t);
    return list;
  },
  deckProblems() {
    const p = [];
    const n = this.deckCount();
    if (n < MIN_DECK) p.push(`El mazo necesita al menos ${MIN_DECK} cartas (tiene ${n}).`);
    for (const id in this.data.deck.cards) {
      const c = this.data.deck.cards[id];
      if (c > MAX_COPIES) p.push(`Máximo ${MAX_COPIES} copias de ${CARDS[id].name}.`);
      if (c > this.owned(id)) p.push(`No tienes suficientes copias de ${CARDS[id].name}.`);
    }
    return p;
  },

  /* ---------- Misiones ---------- */
  ensureDaily() {
    const d = this.data;
    const today = todayStr();
    if (d.daily.date === today && d.daily.missions.length) return;
    d.daily = { date: today, rerolled: false, missions: this.pickMissions(today, []) };
    if (this.data.started) this.save();
  },
  pickMissions(seed, exclude, count = 3) {
    const rnd = seededRandom(seed);
    const pool = DAILY_TEMPLATES.filter(t => !exclude.includes(t.id));
    const chosen = [];
    while (chosen.length < count && pool.length) {
      const i = Math.floor(rnd() * pool.length);
      chosen.push({ id: pool[i].id, progress: 0, claimed: false });
      pool.splice(i, 1);
    }
    return chosen;
  },
  rerollMission(idx) {
    const d = this.data.daily;
    if (d.rerolled || d.missions[idx].claimed) return;
    const exclude = d.missions.map(m => m.id);
    d.missions[idx] = this.pickMissions(d.date + '-reroll-' + Math.random(), exclude, 1)[0];
    d.rerolled = true;
    this.save();
  },
  claimMission(idx) {
    const m = this.data.daily.missions[idx];
    const t = DAILY_TEMPLATES.find(x => x.id === m.id);
    if (m.claimed || m.progress < t.goal) return 0;
    m.claimed = true;
    this.data.points += t.reward;
    this.save();
    return t.reward;
  },
  getStat(stat) {
    if (stat === 'unique') return this.uniqueOwned();
    return this.data.stats[stat] || 0;
  },
  claimAchievement(id) {
    const a = ACHIEVEMENTS.find(x => x.id === id);
    if (this.data.achievements[id] || this.getStat(a.stat) < a.goal) return 0;
    this.data.achievements[id] = true;
    this.data.points += a.reward;
    this.save();
    return a.reward;
  },
  claimableCount() {
    let n = 0;
    for (const m of this.data.daily.missions) {
      const t = DAILY_TEMPLATES.find(x => x.id === m.id);
      if (!m.claimed && m.progress >= t.goal) n++;
    }
    for (const a of ACHIEVEMENTS) if (!this.data.achievements[a.id] && this.getStat(a.stat) >= a.goal) n++;
    return n;
  },

  // Registra un evento de juego: avanza misiones diarias y estadísticas.
  track(event, payload = {}, amount = 1, silent = false) {
    this.ensureDaily();
    const s = this.data.stats;
    switch (event) {
      case 'win':
        s.wins++;
        if (payload.difficulty === 'dificil') s.winsHard++;
        if (payload.flawless) s.flawless++;
        break;
      case 'loss': s.losses++; break;
      case 'game': s.games++; break;
      case 'evolve':
        s.evolutions++;
        if (payload.stage >= 2) s.stage2++;
        break;
      case 'koEnemy': s.kos += amount; break;
      case 'openPack': s.packs++; break;
    }
    for (const m of this.data.daily.missions) {
      const t = DAILY_TEMPLATES.find(x => x.id === m.id);
      if (!t || m.claimed || t.event !== event) continue;
      if (t.filter && Object.keys(t.filter).some(k => payload[k] !== t.filter[k])) continue;
      m.progress = Math.min(t.goal, m.progress + amount);
    }
    if (!silent) this.save();
  },
};
