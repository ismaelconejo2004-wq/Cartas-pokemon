'use strict';
/* =========================================================
   Sobres: generación y apertura animada
   ========================================================= */

function pickRarity(spec) {
  if (typeof spec === 'string') return spec;
  const entries = Object.entries(spec);
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [rar, w] of entries) { r -= w; if (r <= 0) return rar; }
  return entries[entries.length - 1][0];
}

function generatePack(packId) {
  const P = PACKS[packId];
  const pool = collectibleCards().filter(c => !P.set || c.set === P.set);
  const cards = [];
  for (const [spec, n] of P.slots) {
    for (let i = 0; i < n; i++) {
      let rar = pickRarity(spec);
      let options = pool.filter(c => c.rarity === rar);
      // si no hay cartas de esa rareza, baja un nivel
      while (!options.length && RARITY_ORDER.indexOf(rar) > 0) {
        rar = RARITY_ORDER[RARITY_ORDER.indexOf(rar) - 1];
        options = pool.filter(c => c.rarity === rar);
      }
      // evita repetir la misma carta dentro de un sobre cuando sea posible
      const fresh = options.filter(c => !cards.includes(c.id));
      const list = fresh.length ? fresh : options;
      cards.push(list[Math.floor(Math.random() * list.length)].id);
    }
  }
  return cards.sort((a, b) => RARITIES[CARDS[a].rarity].order - RARITIES[CARDS[b].rarity].order);
}

function packOdds(P) {
  const last = P.slots[P.slots.length - 1][0];
  return '<span class="odds-label">Última carta</span>' + Object.entries(last).map(([r, w]) => `<span class="odd rar-${r}" title="${RARITIES[r].name}: ${w}%"><b>${RARITIES[r].symbol}</b> ${w}%</span>`).join('');
}

function renderPacks(root) {
  const pts = State.data.points;
  root.innerHTML = `
    ${pageHead('gift', 'Sobres', 'Gasta tus puntos en sobres para ampliar tu colección. Consigue puntos ganando duelos y completando misiones.', pointsHTML(pts))}
      <div class="pack-grid">
        ${Object.entries(PACKS).map(([id, P]) => `
          <article class="pack-item ${pts < P.cost ? 'cant' : ''}">
            <div class="pack" style="--c1:${P.colors[0]};--c2:${P.colors[1]}" ${pts >= P.cost ? `data-open="${id}" role="button" tabindex="0" aria-label="Abrir ${P.name}"` : ''}>
              <div class="pack-shine"></div>
              <div class="pack-top">DUELO DE ENTRENADORES</div>
              <div class="pack-art">${packArt(P)}</div>
              <div class="pack-name">${P.name}</div>
              <div class="pack-count">10 cartas</div>
            </div>
            <h3 class="pack-title">${P.name}</h3>
            <p class="small">${P.desc}</p>
            <div class="odds" aria-label="Probabilidades de la última carta">${packOdds(P)}</div>
            <button class="btn primary block" data-open="${id}" ${pts < P.cost ? 'disabled' : ''}>Abrir por ${pointsHTML(P.cost)}</button>
            ${pts < P.cost ? `<p class="small muted center">Te faltan ${P.cost - pts} puntos</p>` : ''}
          </article>`).join('')}
      </div>
      <section class="panel">
        <h3>Rarezas</h3>
        <p class="small muted">De más común a más difícil de conseguir. Las raras holo, ultra raras y secretas tienen acabados especiales.</p>
        <div class="rarity-legend">
          ${RARITY_ORDER.map(r => `<span class="rar-chip rar-${r}"><b>${RARITIES[r].symbol}</b> ${RARITIES[r].name}</span>`).join('')}
        </div>
      </section>`;
  $$('[data-open]', root).forEach(b => b.onclick = () => openPack(b.dataset.open));
}

function openPack(packId) {
  const P = PACKS[packId];
  if (!State.spend(P.cost)) { toast('No tienes puntos suficientes.', 'warn'); return; }
  const ids = generatePack(packId);
  const isNew = ids.map((id, i) => State.owned(id) === 0 && ids.indexOf(id) === i);
  State.addCards(ids);
  State.track('openPack', {});

  const m = showModal(`
    <div class="opening">
      <h2 class="sr-only">Abriendo ${P.name}</h2>
      <div class="pack big shaking" style="--c1:${P.colors[0]};--c2:${P.colors[1]}" role="button" tabindex="0" aria-label="Abrir el sobre">
        <div class="pack-shine"></div>
        <div class="pack-top">DUELO DE ENTRENADORES</div>
        <div class="pack-art">${packArt(P)}</div>
        <div class="pack-name">${P.name}</div>
        <div class="pack-count">Toca para abrir</div>
      </div>
      <div class="reveal-row hidden"></div>
      <div class="row-btns hidden" id="reveal-btns">
        <button class="btn ghost" data-all>${icon('sparkles')} Revelar todas</button>
        <button class="btn primary" data-done>Continuar ${icon('arrowRight')}</button>
      </div>
    </div>`, { dismissable: false, cls: 'wide' });

  const packEl = $('.pack.big', m);
  const row = $('.reveal-row', m);
  const btns = $('#reveal-btns', m);

  const flip = el => {
    if (el.classList.contains('flipped')) return;
    el.classList.add('flipped');
    el.classList.remove('no-preview');
    el.setAttribute('aria-label', CARDS[el.dataset.cid].name);
    const rar = CARDS[el.dataset.cid].rarity;
    if (['RH', 'UR', 'SR'].includes(rar)) {
      el.classList.add('burst-' + rar);
      if (rar === 'SR') toast(`¡Rara Secreta! ${CARDS[el.dataset.cid].name}`, 'gold');
      else if (rar === 'UR') toast(`¡Ultra Rara! ${CARDS[el.dataset.cid].name}`, 'gold');
    }
  };

  packEl.onclick = () => {
    packEl.classList.add('torn');
    setTimeout(() => {
      packEl.remove();
      row.innerHTML = ids.map((id, i) => `
        <div class="flip-card no-preview" data-cid="${id}" style="animation-delay:${i * 60}ms" role="button" tabindex="0" aria-label="Revelar carta ${i + 1}">
          <div class="flip-inner">
            <div class="flip-back">${renderCard(null, { hidden: true, size: 'md' })}</div>
            <div class="flip-front">${renderCard(id, { size: 'md' })}${isNew[i] ? '<span class="new-badge">¡NUEVA!</span>' : ''}</div>
          </div>
        </div>`).join('');
      row.classList.remove('hidden');
      btns.classList.remove('hidden');
      $$('.flip-card', row).forEach(el => el.onclick = () => flip(el));
      $('[data-all]', m).focus();
    }, 550);
  };
  $('[data-all]', m).onclick = async () => {
    for (const el of $$('.flip-card', row)) {
      if (!el.classList.contains('flipped')) { flip(el); await sleep(160); }
    }
  };
  $('[data-done]', m).onclick = () => {
    $$('.flip-card', row).forEach(flip);
    closeModal();
    hidePreview();
    App.show('sobres');
  };
}
