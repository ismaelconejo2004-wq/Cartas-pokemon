'use strict';
/* =========================================================
   Utilidades de interfaz: render de cartas, avisos, modales
   ========================================================= */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const sleep = ms => new Promise(r => setTimeout(r, ms));

function costPips(card) {
  if (card.kind === 'energia') return '';
  let h = '';
  if (card.cost.generic || costTotal(card.cost) === 0) h += `<span class="pip pip-generic">${card.cost.generic}</span>`;
  for (const t of COLOR_TYPES) {
    for (let i = 0; i < (card.cost[t] || 0); i++) {
      h += `<span class="pip pip-type" style="--pc:${TYPES[t].color}"><svg aria-hidden="true"><use href="#t-${t}"/></svg></span>`;
    }
  }
  return h;
}

/**
 * Dibuja una carta con un diseño inspirado en las cartas reales del JCC:
 * marco amarillo, fase y PS arriba, ventana de ilustración enmarcada,
 * ataque con daño a la derecha, debilidad/resistencia/retirada abajo.
 * opts: size ('xs'|'sm'|'md'|'lg'), cls, atk, def, hp, attrs, hidden (dorso), locked (no la tienes), badge
 */
function renderCard(id, opts = {}) {
  const size = opts.size || 'md';
  if (opts.hidden) {
    return `<div class="card card-back size-${size} ${opts.cls || ''}" ${opts.attrs || ''}><div class="back-swirl"></div><div class="back-ball"></div><div class="back-logo">⚡</div></div>`;
  }
  const c = CARDS[id];
  const cls = ['card', 'tcg', 'size-' + size, 'type-' + c.type, 'kind-' + c.kind];
  if (c.rarity) cls.push('rar-' + c.rarity);
  if (c.ex) cls.push('is-ex');
  if (c.shiny) cls.push('is-shiny');
  if (c.support) cls.push('is-support');
  if (opts.locked) cls.push('locked');
  if (opts.cls) cls.push(opts.cls);
  const t = TYPES[c.type];
  const rar = c.rarity ? RARITIES[c.rarity] : null;
  const cost = c.kind !== 'energia' ? `<span class="tcg-cost" title="Coste en energía para jugarla">${costPips(c)}</span>` : '';
  if (c.real) return realCard(c, opts, size, cls, cost, rar);

  // Ilustración: arte oficial (Pokémon y MT), SVG (objetos) o símbolo (energía)
  const imgTag = (src, extra = '') => `<img class="art-img ${extra}" src="${src}" alt="${opts.locked ? 'Carta sin descubrir' : c.name}" loading="lazy" decoding="async" draggable="false" onload="this.parentNode.classList.add('img-ok')" onerror="this.parentNode.classList.add('img-failed')"><span class="art-emoji fallback">${opts.locked ? '❔' : c.art}</span>`;
  let art, hasImg = false;
  if (c.kind === 'energia') art = `<span class="energy-glyph">${typeGlyph(c.type)}</span>`;
  else if (c.kind === 'pokemon' && c.img) { art = imgTag(c.img); hasImg = true; }
  else if (c.kind === 'movimiento') {
    const dex = MOVE_ART[c.id];
    art = (dex ? imgTag(artworkUrl(dex), 'tm-mon') : '') + tmDisc(c.type);
    hasImg = !!dex;
  } else if (ITEM_ART[c.id]) art = `<svg class="item-art" viewBox="0 0 100 100" aria-hidden="true">${ITEM_ART[c.id]}</svg>`;
  else art = `<span class="art-emoji">${c.art}</span>`;
  const artBox = (extra = '') => `<div class="card-art ${hasImg ? 'has-img' : ''}">${art}${extra}<div class="holo"></div></div>`;
  const foot = c.kind === 'energia' ? '' :
    `<div class="card-foot"><span class="set-tag">${SETS[c.set].code} ${String(c.number).padStart(3, '0')}/${c.setTotal}</span><span class="rar-tag" title="${rar.name}"><span class="rar-sym">${rar.symbol}</span>${size === 'lg' ? ' ' + rar.name : ''}</span></div>`;

  let body;
  if (c.kind === 'pokemon') body = pokemonCardBody(c, opts, size, cost, artBox, foot);
  else if (c.kind === 'energia') {
    body = `
      <div class="tcg-band energy"><span>ENERGÍA</span></div>
      <div class="tcg-name-row"><span class="card-name">Energía ${t.name}</span></div>
      ${artBox()}
      <div class="tcg-text"><div class="tcg-rule">Energía básica · Juega 1 por turno. Paga costes de tipo ${t.name} o cualquier coste numérico.</div></div>`;
  } else {
    const isTM = c.kind === 'movimiento';
    const sub = isTM ? 'MÁQUINA TÉCNICA' : (TRAINER_SUB[c.id] || 'Objeto').toUpperCase();
    const rule = isTM
      ? `Movimiento de tipo ${typeIcon(c.type, 'ty-inline')} ${t.name}. Se usa una vez y va a la pila de descartes.`
      : TRAINER_SUB[c.id] ? 'Juega esta carta y sigue su efecto; luego, descártala.'
        : 'Puedes jugar cualquier número de cartas de Objeto durante tu turno.';
    body = `
      <div class="tcg-band ${isTM ? 'tm' : 'trainer'}"><span>${isTM ? 'MOVIMIENTO' : 'ENTRENADOR'}</span><small>${sub}</small></div>
      <div class="tcg-name-row"><span class="card-name">${c.name}</span>${cost}</div>
      ${artBox()}
      <div class="tcg-text"><div class="tcg-effect">${c.effects.map(describeEffect).join(' ')}</div><div class="tcg-rule">${rule}</div></div>
      ${foot}`;
  }
  return `<div class="${cls.join(' ')}" data-id="${c.id}" ${opts.attrs || ''} style="--tc:${t.color}">
    <div class="card-frame">${body}</div>
    ${opts.badge || ''}
  </div>`;
}

/* Carta real del JCC (imagen de los PDF de por-serie/) con los datos del juego encima:
   coste arriba a la derecha y, abajo, habilidades, rareza, ATK y PS. */
function realCard(c, opts, size, cls, cost, rar) {
  cls.push('real');
  const t = TYPES[c.type];
  let over = '';
  if (c.kind !== 'energia') over += `<div class="real-cost">${cost}</div>`;
  if (c.shiny) over += '<span class="shiny-badge">✨</span>';
  if (c.kind === 'pokemon') {
    const atk = opts.atk !== undefined ? opts.atk : c.atk;
    const maxHp = opts.def !== undefined ? opts.def : c.def;
    const hp = opts.hp !== undefined ? opts.hp : maxHp;
    const atkCls = atk > c.atk ? 'up' : atk < c.atk ? 'down' : '';
    const hpCls = hp < maxHp ? 'hurt' : maxHp > c.def ? 'up' : maxHp < c.def ? 'down' : '';
    const icons = (c.kw || []).map(k => `<span title="${KEYWORDS[k].name}">${KEYWORDS[k].icon}</span>`);
    if (c.passive) icons.push(`<span title="${c.passive.name}">♾️</span>`);
    if (c.enter) icons.push(`<span title="${c.evo ? 'Al evolucionar' : 'Al jugarlo'}">▶</span>`);
    if (c.death) icons.push('<span title="Al caer">💀</span>');
    const atkBox = c.support
      ? '<span class="st st-atk support" title="Pokémon de apoyo: no ataca"><small>APOYO</small></span>'
      : `<span class="st st-atk ${atkCls}" title="Ataque: daño que inflige"><b>${atk}</b><small>ATK</small></span>`;
    const hpBox = `<span class="st st-hp ${hpCls}" title="Puntos de Salud"><b>${hp}</b><small>PS</small></span>`;
    const pct = Math.max(0, Math.min(100, hp / Math.max(1, maxHp) * 100));
    over += `<div class="real-bar">
      ${atkBox}<span class="real-kw">${icons.join('')}${c.ex ? '<b class="real-ex">EX</b>' : ''}</span>
      <span class="real-rar" title="${rar.name}">${rar.symbol}</span>${hpBox}
    </div>
    <div class="hp-bar"><div class="${pct <= 34 ? 'low' : pct <= 67 ? 'mid' : ''}" style="width:${pct}%"></div></div>`;
  } else if (rar) {
    over += `<div class="real-bar slim"><span class="real-kind">${c.kind === 'movimiento' ? 'MT' : 'Entrenador'}</span><span class="real-rar" title="${rar.name}">${rar.symbol}</span></div>`;
  }
  const alt = opts.locked ? 'Carta sin descubrir' : `${c.name} (${c.real.set} ${c.real.num})`;
  return `<div class="${cls.join(' ')}" data-id="${c.id}" ${opts.attrs || ''} style="--tc:${t.color}">
    <img class="real-img" src="${c.real.img}" alt="${alt}" loading="lazy" decoding="async" draggable="false">
    <div class="holo"></div>${over}
    ${opts.badge || ''}
  </div>`;
}

function pokemonCardBody(c, opts, size, cost, artBox, foot) {
  const t = TYPES[c.type];
  const atk = opts.atk !== undefined ? opts.atk : c.atk;
  const maxHp = opts.def !== undefined ? opts.def : c.def;
  const hp = opts.hp !== undefined ? opts.hp : maxHp;
  const atkCls = atk > c.atk ? 'up' : atk < c.atk ? 'down' : '';
  const hpCls = hp < maxHp ? 'hurt' : maxHp > c.def ? 'up' : maxHp < c.def ? 'down' : '';

  // Cabecera: fase (con la preevolución), nombre, PS y símbolo de tipo
  const stage = c.ex ? 'EX' : ['BÁSICO', 'FASE 1', 'FASE 2'][c.stage] || 'FASE ' + c.stage;
  const prevo = c.evo && CARDS[c.evo].img ? `<img class="tcg-prevo" src="${CARDS[c.evo].img}" alt="" loading="lazy" title="Evoluciona de ${CARDS[c.evo].name}">` : '';
  const exLogo = c.ex ? '<span class="tcg-ex">EX</span>' : '';
  const head = `
    <div class="tcg-head">
      <span class="tcg-stage">${prevo}${stage}</span>
      <span class="card-name">${c.ex ? c.name.replace(/\s*EX$/, "") : c.name}</span>${exLogo}
      <span class="tcg-hp ${hpCls}" title="Puntos de Salud"><small>PS</small><b>${hp}</b>${hp < maxHp ? `<i>/${maxHp}</i>` : ''}</span>
      ${typeIcon(c.type, 'tcg-type')}
    </div>`;

  // Tira de información bajo la ilustración, como el nº de Pokédex de las cartas reales
  const dex = DEX[c.id] ? `Nº ${String(DEX[c.id]).padStart(3, '0')}` : '';
  const info = `<div class="tcg-info">${dex}${dex ? ' · ' : ''}Pokémon ${t.name}${c.evo ? ` · Evoluciona de ${CARDS[c.evo].name}` : ''}</div>`;

  // Habilidades (palabras clave y efectos) con la etiqueta roja de "Habilidad"
  const abil = [];
  for (const k of c.kw || []) abil.push(`<div class="tcg-ability"><span class="tcg-abil-tag">Habilidad</span><b>${KEYWORDS[k].icon} ${KEYWORDS[k].name}</b><span class="tcg-abil-desc">${KEYWORDS[k].desc}</span></div>`);
  if (c.passive) abil.push(`<div class="tcg-ability passive"><span class="tcg-abil-tag">Pasiva</span><b>${c.passive.name}</b><span class="tcg-abil-desc">${describePassive(c.passive)}</span></div>`);
  if (c.enter) abil.push(`<div class="tcg-ability enter"><span class="tcg-abil-tag">${c.evo ? 'Al evolucionar' : 'Al jugarlo'}</span><span class="tcg-abil-desc show">${c.enter.map(describeEffect).join(' ')}</span></div>`);
  if (c.death) abil.push(`<div class="tcg-ability enter"><span class="tcg-abil-tag">Al caer</span><span class="tcg-abil-desc show">${c.death.map(describeEffect).join(' ')}</span></div>`);

  // Ataque: nombre y daño a la derecha (los de apoyo no atacan)
  const attackRow = c.support
    ? '<div class="tcg-attack support"><span class="tcg-atk-cost">' + typeIcon('incoloro', 'tcg-pip') + '</span><b>Apoyo</b><span class="tcg-atk-note">No ataca; aguanta golpes en la casilla de ataque.</span></div>'
    : `<div class="tcg-attack"><span class="tcg-atk-cost">${typeIcon(c.type, 'tcg-pip')}</span><b>${attackName(c)}</b><span class="tcg-dmg ${atkCls}" title="Daño de ataque (ATK)">${atk}</span></div>`;

  // Debilidad, resistencia y retirada
  const weak = weaknessesOf(c.type);
  const bottom = `
    <div class="tcg-wrr">
      <span><small>debilidad</small>${weak.length ? weak.map(w => typeIcon(w, 'tcg-pip')).join('') + '<b>×2</b>' : '<b>—</b>'}</span>
      <span><small>resistencia</small><b>—</b></span>
      <span><small>retirada</small>${typeIcon('incoloro', 'tcg-pip').repeat(RETREAT_COST)}</span>
    </div>`;
  const exRule = c.ex ? '<div class="tcg-rule ex">Regla de los Pokémon EX: si este Pokémon cae, su entrenador pierde 3 PV.</div>' : '';
  const flavor = c.flavor ? `<div class="tcg-flavor">${c.flavor}</div>` : '';

  // En el tablero (tamaño pequeño) se muestran insignias grandes de ATK y PS y la barra de vida
  const atkBox = c.support
    ? '<span class="st st-atk support" title="Pokémon de apoyo: no ataca"><small>APOYO</small></span>'
    : `<span class="st st-atk ${atkCls}" title="Ataque: daño que inflige"><b>${atk}</b><small>ATK</small></span>`;
  const hpBox = `<span class="st st-hp ${hpCls}" title="Puntos de Salud"><b>${hp}</b><small>PS</small></span>`;
  const pct = Math.max(0, Math.min(100, hp / Math.max(1, maxHp) * 100));
  const small = `<div class="stat-bar">${atkBox}${hpBox}</div><div class="hp-bar"><div class="${pct <= 34 ? 'low' : pct <= 67 ? 'mid' : ''}" style="width:${pct}%"></div></div>`;

  return `${head}
    ${artBox(cost + (c.shiny ? '<span class="shiny-badge">✨</span>' : ''))}
    ${info}
    <div class="tcg-text">${abil.join('')}${attackRow}${exRule}</div>
    ${bottom}${flavor}${small}${foot}`;
}

/* ---------- Efecto 3D y brillo que sigue al ratón ---------- */
let tiltEl = null;
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');
function initTilt() {
  const selector = '.hand-card .card, .coll-item .card, .pool-item .card, .flip-card.flipped .card, .starter .card, #cast-show .card';
  const reset = el => { el.classList.remove('tilting'); el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); };
  document.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || REDUCED_MOTION.matches) return;
    const card = e.target.closest && e.target.closest(selector);
    if (card !== tiltEl) { if (tiltEl) reset(tiltEl); tiltEl = card; }
    if (!card || card.classList.contains('locked')) return;
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    card.style.setProperty('--rx', ((0.5 - y) * 18).toFixed(1) + 'deg');
    card.style.setProperty('--ry', ((x - 0.5) * 18).toFixed(1) + 'deg');
    card.style.setProperty('--mx', (x * 100).toFixed(0) + '%');
    card.style.setProperty('--my', (y * 100).toFixed(0) + '%');
    card.classList.add('tilting');
  });
}

/* ---------- Vista ampliada al pasar el ratón ---------- */
let previewEl = null;
function initPreview() {
  initTilt();
  previewEl = document.createElement('div');
  previewEl.id = 'preview';
  document.body.appendChild(previewEl);
  document.addEventListener('mouseover', e => {
    const el = e.target.closest('.card[data-id], [data-preview]');
    if (!el || el.classList.contains('size-lg') || el.closest('#preview') || el.closest('.no-preview')) {
      if (!el || !el.closest('#preview')) previewEl.classList.remove('show');
      return;
    }
    if (el.classList.contains('locked')) { previewEl.classList.remove('show'); return; }
    const id = el.dataset.id || el.dataset.preview;
    previewEl.innerHTML = renderCard(id, { size: 'lg' }) + keywordHelp(id);
    previewEl.classList.add('show');
    positionPreview(el);
  });
  document.addEventListener('scroll', () => previewEl.classList.remove('show'), true);
}
function keywordHelp(id) {
  const c = CARDS[id];
  const kws = (c.kw || []).map(k => `<div><b>${KEYWORDS[k].icon} ${KEYWORDS[k].name}:</b> ${KEYWORDS[k].desc}</div>`).join('');
  // Las cartas reales llevan impreso el texto del JCC: aquí van las reglas del juego
  if (c.real) {
    const stats = c.kind === 'pokemon' ? ` · ${c.support ? 'Apoyo' : c.atk + ' ATK'} · ${c.def} PS` : '';
    const costTxt = c.kind !== 'energia' ? `<span class="tcg-cost">${costPips(c)}</span>` : '';
    return `<div class="kw-help game-help">
      <div class="gh-head"><b>${c.name}</b>${costTxt}</div>
      <div class="gh-sub">${kindLabel(c)}${stats}${c.rarity ? ' · ' + RARITIES[c.rarity].name : ''}</div>
      ${c.text || ''}${kws}
      <div class="gh-src">Carta: ${c.real.set} · ${c.real.num}</div>
    </div>`;
  }
  if (!kws) return '';
  return `<div class="kw-help">${kws}</div>`;
}
function positionPreview(el) {
  const r = el.getBoundingClientRect();
  const pw = 270, ph = 420;
  let x = r.right + 12;
  if (x + pw > window.innerWidth) x = r.left - pw - 12;
  if (x < 0) x = 8;
  let y = Math.min(Math.max(8, r.top + r.height / 2 - ph / 2), window.innerHeight - ph - 8);
  previewEl.style.left = x + 'px';
  previewEl.style.top = Math.max(8, y) + 'px';
}
function hidePreview() { if (previewEl) previewEl.classList.remove('show'); }

/* ---------- Avisos ---------- */
function toast(msg, kind = '') {
  let box = $('#toasts');
  if (!box) {
    box = document.createElement('div'); box.id = 'toasts';
    box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite');
    document.body.appendChild(box);
  }
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
  const ic = { warn: 'x', good: 'check', gold: 'sparkles' }[kind] || 'help';
  t.innerHTML = `${icon(ic, 'toast-ic')}<span>${msg}</span>`;
  box.appendChild(t);
  setTimeout(() => t.classList.add('out'), 2600);
  setTimeout(() => t.remove(), 3100);
}

/* ---------- Modal ---------- */
let modalReturnFocus = null;
// Elementos enfocables y visibles (los ocultos con display:none no pueden recibir el foco)
function focusables(root) {
  return $$('button:not(:disabled), [href], input, select, [tabindex]:not([tabindex="-1"])', root).filter(el => el.offsetParent !== null);
}
function showModal(html, opts = {}) {
  closeModal(false);
  modalReturnFocus = document.activeElement;
  const m = document.createElement('div');
  m.id = 'modal';
  m.innerHTML = `<div class="modal-box ${opts.cls || ''}" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`;
  m.dismissable = opts.dismissable !== false;
  if (m.dismissable) m.addEventListener('click', e => { if (e.target === m) closeModal(); });
  document.body.appendChild(m);
  const box = m.firstElementChild;
  const heading = box.querySelector('h2, h3');
  if (heading) { heading.id = heading.id || 'modal-title'; box.setAttribute('aria-labelledby', heading.id); }
  const visible = focusables(box);
  (visible.find(el => el.matches('.btn.primary')) || visible[0] || box).focus({ preventScroll: true });
  return m;
}
function closeModal(restore = true) {
  const m = $('#modal');
  if (!m) return;
  m.remove();
  if (restore && modalReturnFocus && document.contains(modalReturnFocus)) modalReturnFocus.focus({ preventScroll: true });
}
function confirmModal(text, onYes, opts = {}) {
  const m = showModal(`
    ${opts.title ? `<h3>${opts.title}</h3>` : ''}
    <p>${text}</p>
    <div class="row-btns end"><button class="btn ghost" data-no>Cancelar</button><button class="btn ${opts.danger ? 'danger' : 'primary'}" data-yes>${opts.yes || 'Aceptar'}</button></div>`);
  $('[data-no]', m).onclick = () => closeModal();
  $('[data-yes]', m).onclick = () => { closeModal(); onYes(); };
  $('[data-no]', m).focus();
}

// Teclado: Esc cierra el modal, Tab no sale de él y Enter/Espacio activan los elementos role=button
document.addEventListener('keydown', e => {
  const m = $('#modal');
  if (m && e.key === 'Escape') { e.preventDefault(); if (m.dismissable) closeModal(); return; }
  if (m && e.key === 'Tab') {
    const f = focusables(m);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    return;
  }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[role="button"]')) {
    e.preventDefault();
    e.target.click();
  }
});

function emptyState(ic, title, text, action = '') {
  return `<div class="empty-state"><span class="empty-ic">${icon(ic)}</span><b>${title}</b><p class="muted small">${text}</p>${action}</div>`;
}

function pointsHTML(n) { return `<span class="pts"><svg class="coin" aria-hidden="true"><use href="#i-coin"/></svg>${n}<span class="sr-only"> puntos</span></span>`; }

function typeOptions(withAll = true) {
  return (withAll ? '<option value="">Todos los tipos</option>' : '') +
    TYPE_ORDER.map(t => `<option value="${t}">${TYPES[t].icon} ${TYPES[t].name}</option>`).join('');
}
function rarityOptions() {
  return '<option value="">Todas las rarezas</option>' +
    RARITY_ORDER.map(r => `<option value="${r}">${RARITIES[r].symbol} ${RARITIES[r].name}</option>`).join('');
}

function sortCards(list) {
  return list.sort((a, b) =>
    TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type) ||
    (a.kind === 'pokemon' ? 0 : 1) - (b.kind === 'pokemon' ? 0 : 1) ||
    costTotal(a.cost) - costTotal(b.cost) ||
    a.name.localeCompare(b.name));
}

function packArt(P) {
  return P.img
    ? `<img class="pack-img" src="${P.img}" alt="" onerror="this.replaceWith(document.createTextNode('${P.art}'))">`
    : P.art;
}
