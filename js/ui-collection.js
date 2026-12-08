'use strict';
/* =========================================================
   Colección y editor de mazo
   ========================================================= */

const CollFilters = { set: '', type: '', rarity: '', owned: 'all', q: '' };
const DeckFilters = { type: '', kind: '', q: '' };

function filterCards(list, f) {
  const q = (f.q || '').toLowerCase().trim();
  return list.filter(c =>
    (!f.set || c.set === f.set) &&
    (!f.type || c.type === f.type) &&
    (!f.rarity || c.rarity === f.rarity) &&
    (!f.kind || (f.kind === 'support' ? c.support : c.kind === f.kind)) &&
    (!q || c.name.toLowerCase().includes(q)));
}

/* ---------------- Colección ---------------- */
function renderCollection(root) {
  const all = collectibleCards();
  const ownedCount = State.uniqueOwned();
  const perSet = ['kanto', 'johto'].map(s => {
    const total = all.filter(c => c.set === s).length;
    const have = all.filter(c => c.set === s && State.owned(c.id) > 0).length;
    return `<div class="set-progress"><span>${SETS[s].name}</span><div class="bar"><div style="width:${(have / total * 100).toFixed(1)}%"></div></div><span>${have}/${total}</span></div>`;
  }).join('');
  const dup = State.duplicatesValue();

  root.innerHTML = `
    <section class="panel">
      <div class="panel-head">
        <h2>📚 Colección <small>${ownedCount}/${all.length} cartas distintas</small></h2>
        <button class="btn" data-recycle ${dup.cards ? '' : 'disabled'} title="Convierte en puntos las copias que superen ${MAX_COPIES} (y las que no uses en tu mazo)">♻️ Reciclar ${dup.cards} duplicados (+${dup.pts} 🪙)</button>
      </div>
      ${perSet}
      <div class="filters">
        <input type="search" placeholder="Buscar…" value="${CollFilters.q}" data-f="q">
        <select data-f="set"><option value="">Todos los sets</option>${['kanto', 'johto'].map(s => `<option value="${s}">${SETS[s].name}</option>`).join('')}</select>
        <select data-f="type">${typeOptions()}</select>
        <select data-f="rarity">${rarityOptions()}</select>
        <select data-f="owned"><option value="all">Todas</option><option value="owned">Solo las que tengo</option><option value="missing">Las que me faltan</option></select>
      </div>
      <div class="card-grid" id="coll-grid"></div>
    </section>`;
  $$('[data-f]', root).forEach(el => {
    el.value = CollFilters[el.dataset.f];
    el.oninput = () => { CollFilters[el.dataset.f] = el.value; fillCollectionGrid(); };
  });
  $('[data-recycle]', root).onclick = () => {
    confirmModal(`¿Reciclar ${dup.cards} cartas duplicadas por ${dup.pts} puntos? Se conservan ${MAX_COPIES} copias de cada carta (o las que uses en tu mazo).`, () => {
      const pts = State.recycleDuplicates();
      toast(`+${pts} 🪙 por reciclar duplicados`, 'good');
      App.show('coleccion');
    });
  };
  fillCollectionGrid();
}

function fillCollectionGrid() {
  const grid = $('#coll-grid');
  if (!grid) return;
  let list = filterCards(collectibleCards(), CollFilters);
  if (CollFilters.owned === 'owned') list = list.filter(c => State.owned(c.id) > 0);
  if (CollFilters.owned === 'missing') list = list.filter(c => !State.owned(c.id));
  list = list.slice().sort((a, b) => a.set.localeCompare(b.set) * -1 || a.number - b.number);
  grid.innerHTML = list.map(c => {
    const n = State.owned(c.id);
    return `<div class="coll-item ${n ? '' : 'missing'}">
      ${renderCard(c.id, { size: 'md', locked: !n })}
      <div class="coll-count">${n ? '×' + n : `${RARITIES[c.rarity].symbol} ${RARITIES[c.rarity].name}`}</div>
    </div>`;
  }).join('') || '<p class="muted">No hay cartas con esos filtros.</p>';
}

/* ---------------- Editor de mazo ---------------- */
function renderDeck(root) {
  root.innerHTML = `
    <section class="deck-editor">
      <div class="panel deck-pool">
        <h2>🃏 Editor de mazo</h2>
        <p class="small muted">Haz clic en una carta para añadirla (máx. ${MAX_COPIES} copias). Las energías básicas son ilimitadas.</p>
        <div class="filters">
          <input type="search" placeholder="Buscar…" data-f="q">
          <select data-f="type">${typeOptions()}</select>
          <select data-f="kind"><option value="">Todas las clases</option><option value="pokemon">Pokémon</option><option value="support">Pokémon de apoyo</option><option value="movimiento">Movimientos</option><option value="entrenador">Entrenadores</option></select>
        </div>
        <div class="card-grid" id="pool-grid"></div>
      </div>
      <div class="panel deck-list" id="deck-list"></div>
    </section>`;
  $$('[data-f]', root).forEach(el => {
    el.value = DeckFilters[el.dataset.f];
    el.oninput = () => { DeckFilters[el.dataset.f] = el.value; fillPool(); };
  });
  fillPool();
  fillDeckList();
}

function fillPool() {
  const grid = $('#pool-grid');
  if (!grid) return;
  const deck = State.data.deck.cards;
  const list = sortCards(filterCards(collectibleCards().filter(c => State.owned(c.id) > 0), DeckFilters));
  grid.innerHTML = list.map(c => {
    const inDeck = deck[c.id] || 0;
    const max = Math.min(MAX_COPIES, State.owned(c.id));
    return `<div class="pool-item ${inDeck >= max ? 'maxed' : ''}" data-add="${c.id}">
      ${renderCard(c.id, { size: 'md' })}
      <div class="coll-count">${inDeck}/${max} en mazo</div>
    </div>`;
  }).join('') || '<p class="muted">No tienes cartas con esos filtros. ¡Abre sobres!</p>';
  $$('[data-add]', grid).forEach(el => el.onclick = () => {
    const id = el.dataset.add;
    const deck = State.data.deck.cards;
    const max = Math.min(MAX_COPIES, State.owned(id));
    if ((deck[id] || 0) >= max) { toast(`Ya tienes ${max} copias de ${CARDS[id].name} en el mazo.`, 'warn'); return; }
    deck[id] = (deck[id] || 0) + 1;
    State.save();
    fillPool(); fillDeckList();
  });
}

function fillDeckList() {
  const box = $('#deck-list');
  if (!box) return;
  const deck = State.data.deck;
  const total = State.deckCount();
  const ids = sortCards(Object.keys(deck.cards).filter(id => deck.cards[id] > 0).map(id => CARDS[id]));
  const nPoke = ids.filter(c => c.kind === 'pokemon').reduce((s, c) => s + deck.cards[c.id], 0);
  const nSpell = ids.filter(c => c.kind !== 'pokemon').reduce((s, c) => s + deck.cards[c.id], 0);
  const nEnergy = Object.values(deck.energy).reduce((a, b) => a + b, 0);

  // curva de costes
  const curve = [0, 0, 0, 0, 0, 0, 0];
  ids.forEach(c => { curve[Math.min(6, costTotal(c.cost))] += deck.cards[c.id]; });
  const maxCurve = Math.max(1, ...curve);

  const problems = State.deckProblems();
  box.innerHTML = `
    <h3>Tu mazo <span class="deck-total ${total >= MIN_DECK ? 'ok' : 'bad'}">${total}/${MIN_DECK}</span></h3>
    <div class="deck-summary">Pokémon: <b>${nPoke}</b> · MT/Entrenador: <b>${nSpell}</b> · Energía: <b>${nEnergy}</b></div>
    <div class="curve">${curve.map((n, i) => `<div class="curve-col"><div class="curve-bar" style="height:${n / maxCurve * 100}%"></div><span>${i === 6 ? '6+' : i}</span></div>`).join('')}</div>
    ${problems.length ? `<div class="warn small">${problems.join('<br>')}</div>` : '<div class="ok-msg small">✔ Mazo listo para jugar</div>'}
    <div class="deck-rows">
      ${ids.map(c => `<div class="deck-row type-${c.type}" data-remove="${c.id}" title="Clic para quitar una copia">
        <span class="row-cost">${costPips(c)}</span>
        <span class="row-name" data-preview="${c.id}">${c.name}</span>
        <span class="row-rar">${RARITIES[c.rarity].symbol}</span>
        <span class="row-n">×${deck.cards[c.id]}</span>
      </div>`).join('') || '<p class="muted small">Añade cartas desde la izquierda.</p>'}
    </div>
    <h4>Energía básica</h4>
    <div class="energy-steppers">
      ${COLOR_TYPES.map(t => `<div class="stepper" style="--tc:${TYPES[t].color}">
        <button class="btn tiny" data-en="${t}" data-d="-1">−</button>
        <span title="${TYPES[t].name}">${TYPES[t].icon} ${deck.energy[t] || 0}</span>
        <button class="btn tiny" data-en="${t}" data-d="1">+</button>
      </div>`).join('')}
    </div>
    <div class="row-btns">
      <button class="btn" data-auto>⚡ Autoajustar energía</button>
      <button class="btn" data-clear>Vaciar</button>
    </div>`;

  $$('[data-remove]', box).forEach(el => el.onclick = () => {
    const id = el.dataset.remove;
    deck.cards[id]--;
    if (deck.cards[id] <= 0) delete deck.cards[id];
    State.save();
    fillPool(); fillDeckList();
  });
  $$('[data-en]', box).forEach(el => el.onclick = () => {
    const t = el.dataset.en;
    deck.energy[t] = Math.max(0, (deck.energy[t] || 0) + (+el.dataset.d));
    if (!deck.energy[t]) delete deck.energy[t];
    State.save();
    fillDeckList();
  });
  $('[data-auto]', box).onclick = () => { autoEnergy(); fillDeckList(); };
  $('[data-clear]', box).onclick = () => confirmModal('¿Vaciar el mazo por completo?', () => {
    State.data.deck = { cards: {}, energy: {} };
    State.save();
    fillPool(); fillDeckList();
  });
}

function autoEnergy() {
  const deck = State.data.deck;
  let nonEnergy = 0;
  const demand = {};
  for (const id in deck.cards) {
    const n = deck.cards[id];
    nonEnergy += n;
    const cost = CARDS[id].cost;
    for (const t in cost) if (t !== 'generic') demand[t] = (demand[t] || 0) + cost[t] * n;
  }
  const totalEnergy = Math.max(MIN_DECK - nonEnergy, Math.round(nonEnergy * 0.6), 0);
  const types = Object.keys(demand);
  if (!types.length) types.push(State.data.starter || 'fuego'), demand[types[0]] = 1;
  const sum = types.reduce((s, t) => s + demand[t], 0);
  deck.energy = {};
  let assigned = 0;
  types.sort((a, b) => demand[b] - demand[a]).forEach((t, i) => {
    const n = i === types.length - 1 ? totalEnergy - assigned : Math.max(1, Math.round(totalEnergy * demand[t] / sum));
    if (n > 0) deck.energy[t] = n;
    assigned += n;
  });
  State.save();
  toast(`Energía ajustada: ${totalEnergy} cartas.`, 'good');
}
