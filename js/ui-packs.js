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
  return Object.entries(last).map(([r, w]) => `${RARITIES[r].name}: ${w}%`).join(' · ');
}

function renderPacks(root) {
  const pts = State.data.points;
  root.innerHTML = `
    <section class="panel">
      <h2>🎁 Sobres</h2>
      <p>Gasta tus puntos en sobres para ampliar tu colección. Consigue puntos <b>ganando duelos</b> y <b>completando misiones</b>.</p>
      <div class="pack-grid">
        ${Object.entries(PACKS).map(([id, P]) => `
          <div class="pack-item">
            <div class="pack" style="--c1:${P.colors[0]};--c2:${P.colors[1]}">
              <div class="pack-shine"></div>
              <div class="pack-top">DUELO DE ENTRENADORES</div>
              <div class="pack-art">${packArt(P)}</div>
              <div class="pack-name">${P.name}</div>
              <div class="pack-count">10 cartas</div>
            </div>
            <p class="small">${P.desc}</p>
            <p class="small muted">Última carta: ${packOdds(P)}</p>
            <button class="btn primary" data-open="${id}" ${pts < P.cost ? 'disabled' : ''}>Abrir · ${P.cost} 🪙</button>
          </div>`).join('')}
      </div>
      <h3>Rarezas</h3>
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
      <div class="pack big shaking" style="--c1:${P.colors[0]};--c2:${P.colors[1]}">
        <div class="pack-shine"></div>
        <div class="pack-top">DUELO DE ENTRENADORES</div>
        <div class="pack-art">${packArt(P)}</div>
        <div class="pack-name">${P.name}</div>
        <div class="pack-count">Haz clic para abrir</div>
      </div>
      <div class="reveal-row hidden"></div>
      <div class="row-btns hidden" id="reveal-btns">
        <button class="btn" data-all>Revelar todas</button>
        <button class="btn primary" data-done>Continuar</button>
      </div>
    </div>`, { dismissable: false, cls: 'wide' });

  const packEl = $('.pack.big', m);
  const row = $('.reveal-row', m);
  const btns = $('#reveal-btns', m);

  const flip = el => {
    if (el.classList.contains('flipped')) return;
    el.classList.add('flipped');
    el.classList.remove('no-preview');
    const rar = CARDS[el.dataset.cid].rarity;
    if (['RH', 'UR', 'SR'].includes(rar)) {
      el.classList.add('burst-' + rar);
      if (rar === 'SR') toast('✦ ¡Una Rara Secreta! ✦', 'gold');
      else if (rar === 'UR') toast('★★ ¡Ultra Rara!', 'gold');
    }
  };

  packEl.onclick = () => {
    packEl.classList.add('torn');
    setTimeout(() => {
      packEl.remove();
      row.innerHTML = ids.map((id, i) => `
        <div class="flip-card no-preview" data-cid="${id}" style="animation-delay:${i * 60}ms">
          <div class="flip-inner">
            <div class="flip-back">${renderCard(null, { hidden: true, size: 'md' })}</div>
            <div class="flip-front">${renderCard(id, { size: 'md' })}${isNew[i] ? '<span class="new-badge">¡NUEVA!</span>' : ''}</div>
          </div>
        </div>`).join('');
      row.classList.remove('hidden');
      btns.classList.remove('hidden');
      $$('.flip-card', row).forEach(el => el.onclick = () => flip(el));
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
