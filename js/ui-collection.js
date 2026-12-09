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
    return `<div class="set-progress"><div class="set-progress-top"><b>${SETS[s].name}</b><span class="muted">${have}/${total} · ${Math.round(have / total * 100)}%</span></div><div class="bar"><div style="width:${(have / total * 100).toFixed(1)}%"></div></div></div>`;
  }).join('');
  const dup = State.duplicatesValue();

  root.innerHTML = `
    ${pageHead('layers', 'Colección', `${ownedCount} de ${all.length} cartas distintas`,
      `<button class="btn" data-recycle ${dup.cards ? '' : 'disabled'} title="Convierte en puntos las copias que superen ${MAX_COPIES} (y las que no uses en tu mazo)">${icon('refresh')} Reciclar ${dup.cards} duplicados${dup.cards ? ` · +${dup.pts}` : ''}</button>`)}
    <section class="panel">
      <div class="set-progress-grid">${perSet}</div>
      <div class="filters" role="search">
        <label class="search">${icon('search')}<input type="search" placeholder="Buscar por nombre" data-f="q" aria-label="Buscar cartas"></label>
        <select data-f="set" aria-label="Set"><option value="">Todos los sets</option>${['kanto', 'johto'].map(s => `<option value="${s}">${SETS[s].name}</option>`).join('')}</select>
        <select data-f="type" aria-label="Tipo">${typeOptions()}</select>
        <select data-f="rarity" aria-label="Rareza">${rarityOptions()}</select>
        <select data-f="owned" aria-label="Mostrar"><option value="all">Todas</option><option value="owned">Solo las que tengo</option><option value="missing">Las que me faltan</option></select>
        <span class="result-count muted small" id="coll-count" aria-live="polite"></span>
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
      toast(`+${pts} puntos por reciclar duplicados`, 'gold');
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
  const count = $('#coll-count');
  if (count) count.textContent = `${list.length} ${list.length === 1 ? 'carta' : 'cartas'}`;
  grid.innerHTML = list.map(c => {
    const n = State.owned(c.id);
    return `<div class="coll-item ${n ? '' : 'missing'}" data-inspect="${c.id}" role="button" tabindex="0" aria-label="Ver ${n ? c.name : 'carta sin descubrir'} en grande">
      ${renderCard(c.id, { size: 'md', locked: !n })}
      <div class="coll-count">${n ? '×' + n : `${icon('lock')} ${RARITIES[c.rarity].name}`}</div>
    </div>`;
  }).join('') || emptyState('search', 'No hay cartas con esos filtros', 'Prueba con otra búsqueda o quita algún filtro.', '<button class="btn" data-clear-filters>Quitar filtros</button>');
  $$('[data-inspect]', grid).forEach(el => {
    const open = () => inspectCard(el.dataset.inspect, !State.owned(el.dataset.inspect), el);
    el.onclick = open;
    el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } };
  });
  const clear = $('[data-clear-filters]', grid);
  if (clear) clear.onclick = () => { Object.assign(CollFilters, { set: '', type: '', rarity: '', owned: 'all', q: '' }); App.show('coleccion'); };
}

/* ---------------- Editor de mazo ---------------- */
function renderDeck(root) {
  root.innerHTML = `
    ${pageHead('deck', 'Editor de mazo', `Haz clic en una carta para añadirla (máx. ${MAX_COPIES} copias). Las energías básicas son ilimitadas.`)}
    <section class="deck-editor">
      <div class="panel deck-pool">
        <div class="filters" role="search">
          <label class="search">${icon('search')}<input type="search" placeholder="Buscar por nombre" data-f="q" aria-label="Buscar cartas"></label>
          <select data-f="type" aria-label="Tipo">${typeOptions()}</select>
          <select data-f="kind" aria-label="Clase"><option value="">Todas las clases</option><option value="pokemon">Pokémon</option><option value="support">Pokémon de apoyo</option><option value="movimiento">Movimientos</option><option value="entrenador">Entrenadores</option></select>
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
    return `<div class="pool-item ${inDeck >= max ? 'maxed' : ''} ${inDeck ? 'in-deck' : ''}" data-add="${c.id}" role="button" tabindex="0" aria-label="Añadir ${c.name} (${inDeck} de ${max} en el mazo)">
      ${renderCard(c.id, { size: 'md' })}
      <div class="coll-count">${inDeck ? `<span class="chip ${inDeck >= max ? 'ok' : ''}">${inDeck}/${max} en mazo</span>` : `0/${max} en mazo`}</div>
    </div>`;
  }).join('') || emptyState('gift', 'No tienes cartas con esos filtros', 'Cambia los filtros o abre sobres para conseguir más cartas.', '<button class="btn primary" data-go-packs>Ir a Sobres</button>');
  const goPacks = $('[data-go-packs]', grid);
  if (goPacks) goPacks.onclick = () => App.show('sobres');
  $$('[data-add]', grid).forEach(el => el.onclick = () => {
    const id = el.dataset.add;
    const deck = State.data.deck.cards;
    const max = Math.min(MAX_COPIES, State.owned(id));
    if ((deck[id] || 0) >= max) { toast(`Ya tienes ${max} copias de ${CARDS[id].name} en el mazo.`, 'warn'); return; }
    deck[id] = (deck[id] || 0) + 1;
    State.save();
    fillPool(); fillDeckList();
    const again = $(`[data-add="${id}"]`);
    if (again) again.focus({ preventScroll: true });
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
    <div class="panel-head"><h3>Tu mazo</h3><span class="deck-total ${total >= MIN_DECK ? 'ok' : 'bad'}">${total}/${MIN_DECK}</span></div>
    <div class="deck-split">
      <div><b>${nPoke}</b><span>Pokémon</span></div>
      <div><b>${nSpell}</b><span>MT / Entren.</span></div>
      <div><b>${nEnergy}</b><span>Energía</span></div>
    </div>
    <div class="curve-title small muted">Curva de coste</div>
    <div class="curve" role="img" aria-label="Curva de coste: ${curve.map((n, i) => `${n} de coste ${i === 6 ? '6 o más' : i}`).join(', ')}">${curve.map((n, i) => `<div class="curve-col"><span class="curve-n">${n || ''}</span><div class="curve-bar" style="height:${n / maxCurve * 100}%"></div><span>${i === 6 ? '6+' : i}</span></div>`).join('')}</div>
    ${problems.length ? `<div class="warn small">${icon('x')}<div>${problems.join('<br>')}</div></div>` : `<div class="ok-msg small">${icon('check')} Mazo listo para jugar</div>`}
    <div class="deck-rows">
      ${ids.map(c => `<div class="deck-row type-${c.type}" data-remove="${c.id}" title="Clic para quitar una copia" role="button" tabindex="0" aria-label="Quitar una copia de ${c.name} (${deck.cards[c.id]} en el mazo)">
        <span class="row-cost">${costPips(c)}</span>
        <span class="row-name" data-preview="${c.id}">${c.name}</span>
        <span class="row-rar">${RARITIES[c.rarity].symbol}</span>
        <span class="row-n">×${deck.cards[c.id]}</span>
        <span class="row-x">${icon('minus')}</span>
      </div>`).join('') || '<p class="muted small">Añade cartas desde la colección de la izquierda.</p>'}
    </div>
    <h4>Energía básica</h4>
    <div class="energy-steppers">
      ${COLOR_TYPES.map(t => `<div class="stepper" style="--tc:${TYPES[t].color}">
        <button class="btn tiny icon-btn" data-en="${t}" data-d="-1" aria-label="Quitar energía ${TYPES[t].name}" ${deck.energy[t] ? '' : 'disabled'}>${icon('minus')}</button>
        <span class="stepper-val">${typeIcon(t)} <b>${deck.energy[t] || 0}</b></span>
        <button class="btn tiny icon-btn" data-en="${t}" data-d="1" aria-label="Añadir energía ${TYPES[t].name}">${icon('plus')}</button>
      </div>`).join('')}
    </div>
    <div class="row-btns">
      <button class="btn" data-auto>${icon('wand')} Autoajustar energía</button>
      <button class="btn ghost danger-text" data-clear>${icon('trash')} Vaciar</button>
    </div>`;

  $$('[data-remove]', box).forEach(el => el.onclick = () => {
    const id = el.dataset.remove;
    deck.cards[id]--;
    if (deck.cards[id] <= 0) delete deck.cards[id];
    State.save();
    fillPool(); fillDeckList();
    const again = $(`[data-remove="${id}"]`) || $('#deck-list [data-remove]') || $('#deck-list [data-auto]');
    if (again && again.focus) again.focus({ preventScroll: true });
  });
  $$('[data-en]', box).forEach(el => el.onclick = () => {
    const t = el.dataset.en;
    deck.energy[t] = Math.max(0, (deck.energy[t] || 0) + (+el.dataset.d));
    if (!deck.energy[t]) delete deck.energy[t];
    State.save();
    fillDeckList();
    const again = $(`[data-en="${t}"][data-d="${el.dataset.d}"]:not(:disabled)`) || $(`[data-en="${t}"]:not(:disabled)`);
    if (again) again.focus({ preventScroll: true });
  });
  $('[data-auto]', box).onclick = () => { autoEnergy(); fillDeckList(); };
  $('[data-clear]', box).onclick = () => confirmModal('Se quitarán todas las cartas y energías del mazo. Tus cartas seguirán en la colección.', () => {
    State.data.deck = { cards: {}, energy: {} };
    State.save();
    fillPool(); fillDeckList();
  }, { title: '¿Vaciar el mazo?', yes: 'Vaciar', danger: true });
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

/* ---------------- Inspector de cartas ----------------
   La carta se abre en grande. Arrastra para girarla en 3D (el brillo
   holográfico sigue el giro) y pulsa «Girar» o haz doble clic para darle
   la vuelta y ver el dorso. */
function inspectCard(id, locked, fromEl) {
  const old = document.getElementById('inspector');
  if (old) old.remove();
  const c = CARDS[id];
  const ov = document.createElement('div');
  ov.id = 'inspector';
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-modal', 'true');
  ov.setAttribute('aria-label', locked ? 'Carta sin descubrir' : c.name);
  ov.innerHTML = `
    <div class="insp-stage">
      <div class="insp-card" tabindex="-1">
        <div class="insp-face front">${renderCard(id, { size: 'lg', locked, cls: 'no-preview' })}<div class="insp-glare"></div></div>
        <div class="insp-face back">${renderCard(id, { size: 'lg', hidden: true, cls: 'no-preview' })}</div>
      </div>
    </div>
    <div class="insp-side">
      ${locked ? `<p class="muted">Aún no tienes esta carta. Consíguela en los sobres (${RARITIES[c.rarity].name}).</p>` : (keywordHelp(id) || '')}
      <p class="insp-hint">Arrastra para girarla · doble clic para darle la vuelta · Esc para cerrar</p>
      <div class="insp-actions">
        <button type="button" class="btn" data-insp="flip">${icon('refresh')} Girar</button>
        <button type="button" class="btn" data-insp="reset">Centrar</button>
        <button type="button" class="btn primary" data-insp="close">Cerrar</button>
      </div>
    </div>`;
  document.body.appendChild(ov);
  if (typeof previewEl !== 'undefined' && previewEl) previewEl.classList.remove('show');
  Sfx.play('card');
  const card = ov.querySelector('.insp-card');
  let rx = 0, ry = 0, flipped = false, drag = null;
  const apply = smooth => {
    card.classList.toggle('smooth', !!smooth);
    card.style.transform = `rotateX(${rx}deg) rotateY(${ry + (flipped ? 180 : 0)}deg)`;
    const gx = 50 + Math.max(-50, Math.min(50, ry)), gy = 50 - Math.max(-50, Math.min(50, rx));
    card.style.setProperty('--gx', gx + '%');
    card.style.setProperty('--gy', gy + '%');
  };
  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest('button')) { e.preventDefault(); flip(); }
    else if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      if (e.key === 'ArrowLeft') ry -= 15;
      if (e.key === 'ArrowRight') ry += 15;
      if (e.key === 'ArrowUp') rx = Math.min(60, rx + 15);
      if (e.key === 'ArrowDown') rx = Math.max(-60, rx - 15);
      apply(true);
    }
  };
  function close() {
    ov.classList.add('out');
    document.removeEventListener('keydown', onKey, true);
    setTimeout(() => ov.remove(), 200);
    if (fromEl && fromEl.focus) fromEl.focus({ preventScroll: true });
  }
  function flip() { flipped = !flipped; Sfx.play('card'); apply(true); }
  document.addEventListener('keydown', onKey, true);
  card.addEventListener('pointerdown', e => {
    drag = { x: e.clientX, y: e.clientY, rx, ry };
    card.setPointerCapture(e.pointerId);
  });
  card.addEventListener('pointermove', e => {
    if (!drag) return;
    ry = drag.ry + (e.clientX - drag.x) * 0.6;
    rx = Math.max(-60, Math.min(60, drag.rx - (e.clientY - drag.y) * 0.4));
    apply(false);
  });
  const end = () => {
    if (!drag) return;
    drag = null;
    // al soltar se queda del lado que más se ve, con una ligera inclinación
    const turns = Math.round(ry / 180);
    if (Math.abs(turns) % 2 === 1) flipped = !flipped;
    ry = Math.max(-25, Math.min(25, ry - turns * 180));
    rx = Math.max(-25, Math.min(25, rx));
    apply(true);
  };
  card.addEventListener('pointerup', end);
  card.addEventListener('pointercancel', end);
  card.addEventListener('dblclick', flip);
  ov.addEventListener('click', e => {
    const b = e.target.closest('[data-insp]');
    if (b) {
      if (b.dataset.insp === 'flip') flip();
      else if (b.dataset.insp === 'reset') { rx = 0; ry = 0; flipped = false; apply(true); }
      else close();
      return;
    }
    if (!e.target.closest('.insp-card, .insp-side')) close();
  });
  apply(false);
  requestAnimationFrame(() => { ov.classList.add('show'); card.focus({ preventScroll: true }); });
}
