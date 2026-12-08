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

function kwLine(card, compact) {
  if (!card.kw || !card.kw.length) return '';
  if (compact) return `<div class="kw-icons">${card.kw.map(k => `<span title="${KEYWORDS[k].name}">${KEYWORDS[k].icon}</span>`).join('')}</div>`;
  return `<div class="kw-line">${card.kw.map(k => `<span class="kw" title="${KEYWORDS[k].desc}">${KEYWORDS[k].icon} ${KEYWORDS[k].name}</span>`).join('')}</div>`;
}

/**
 * Dibuja una carta.
 * opts: size ('sm'|'md'|'lg'), cls, atk, def, attrs, hidden (dorso), locked (no la tienes)
 */
function renderCard(id, opts = {}) {
  const size = opts.size || 'md';
  if (opts.hidden) return `<div class="card card-back size-${size} ${opts.cls || ''}" ${opts.attrs || ''}><div class="back-logo">⚡</div></div>`;
  const c = CARDS[id];
  const cls = ['card', 'size-' + size, 'type-' + c.type, 'kind-' + c.kind];
  if (c.rarity) cls.push('rar-' + c.rarity);
  if (c.ex) cls.push('is-ex');
  if (c.shiny) cls.push('is-shiny');
  if (opts.locked) cls.push('locked');
  if (opts.cls) cls.push(opts.cls);
  const t = TYPES[c.type];

  const typeLine = `${kindLabel(c)} · ${typeIcon(c.type, 'ty-inline')} ${t.name}`;
  const evoNote = c.kind === 'pokemon' && c.evo ? `<div class="evo-note">⤴ Evoluciona de <b>${CARDS[c.evo].name}</b></div>` : '';

  // Estadísticas: ⚔️ ATK y ❤️ PS (vida)
  let statBar = '', hpBar = '';
  if (c.kind === 'pokemon') {
    const atk = opts.atk !== undefined ? opts.atk : c.atk;
    const maxHp = opts.def !== undefined ? opts.def : c.def;
    const hp = opts.hp !== undefined ? opts.hp : maxHp;
    const atkCls = atk > c.atk ? 'up' : atk < c.atk ? 'down' : '';
    const hpCls = hp < maxHp ? 'hurt' : maxHp > c.def ? 'up' : maxHp < c.def ? 'down' : '';
    const atkBox = c.support
      ? '<span class="st st-atk support" title="Pokémon de apoyo: no ataca"><small>APOYO</small></span>'
      : `<span class="st st-atk ${atkCls}" title="Ataque: daño que inflige"><b>${atk}</b><small>ATK</small></span>`;
    const hpBox = `<span class="st st-hp ${hpCls}" title="Puntos de Salud: daño que aguanta"><b>${hp}</b>${hp < maxHp ? `<i>/${maxHp}</i>` : ''}<small>PS</small></span>`;
    statBar = `<div class="stat-bar">${atkBox}${hpBox}</div>`;
    if (size === 'sm') {
      const pct = Math.max(0, Math.min(100, hp / Math.max(1, maxHp) * 100));
      hpBar = `<div class="hp-bar"><div class="${pct <= 34 ? 'low' : pct <= 67 ? 'mid' : ''}" style="width:${pct}%"></div></div>`;
    }
  }
  const rar = c.rarity ? RARITIES[c.rarity] : null;
  const foot = c.kind === 'energia'
    ? '<div class="card-foot"><span class="rar-tag">Energía básica</span></div>'
    : `<div class="card-foot"><span class="rar-tag" title="${rar.name}"><span class="rar-sym">${rar.symbol}</span> ${rar.name}</span><span class="set-tag">${SETS[c.set].code} ${String(c.number).padStart(3, '0')}/${c.setTotal}</span></div>`;

  const exBadge = c.ex ? '<span class="ex-badge">EX</span>' : '';
  const shinyBadge = c.shiny ? '<span class="shiny-badge">✨</span>' : '';
  const emoji = opts.locked && !c.img ? '❔' : c.art;
  let art;
  if (c.kind === 'energia') art = `<span class="energy-glyph">${typeGlyph(c.type)}</span>`;
  else if (c.img) art = `<img class="art-img ${c.imgItem ? 'item' : ''}" src="${c.img}" alt="${opts.locked ? 'Carta sin descubrir' : c.name}" loading="lazy" decoding="async" draggable="false" onload="this.parentNode.classList.add('img-ok')" onerror="this.parentNode.classList.add('img-failed')"><span class="art-emoji fallback">${emoji}</span>`;
  else art = `<span class="art-emoji">${emoji}</span>`;
  const flavor = c.flavor ? `<div class="flavor ${c.text ? 'extra' : ''}">${c.flavor}</div>` : '';

  return `<div class="${cls.join(' ')}" data-id="${c.id}" ${opts.attrs || ''} style="--tc:${t.color}">
    <div class="card-frame">
      <div class="card-head"><span class="card-name">${c.name}</span><span class="card-cost" title="Coste en energía">${costPips(c)}</span></div>
      <div class="card-art ${c.img && c.kind !== 'energia' ? 'has-img' : ''}">${art}${typeIcon(c.type, 'art-type')}${exBadge}${shinyBadge}<div class="holo"></div></div>
      ${statBar}${hpBar}
      <div class="card-typeline">${typeLine}</div>
      <div class="card-text">${kwLine(c, false)}${c.text || ''}${evoNote}${flavor}</div>
      ${kwLine(c, true)}
      ${foot}
    </div>
    ${opts.badge || ''}
  </div>`;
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
  if (!c.kw || !c.kw.length) return '';
  return `<div class="kw-help">${c.kw.map(k => `<div><b>${KEYWORDS[k].icon} ${KEYWORDS[k].name}:</b> ${KEYWORDS[k].desc}</div>`).join('')}</div>`;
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
