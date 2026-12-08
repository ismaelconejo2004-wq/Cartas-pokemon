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

const RARITY_FX = {
  RH: { color: '#4fc3f7', sound: 'rare', n: 18 },
  UR: { color: '#b388ff', sound: 'epic', n: 30, flash: true },
  SR: { color: '#ffd54a', sound: 'epic', n: 44, flash: true },
};

// Chispas que salen disparadas desde el centro de un elemento
function particleBurst(el, color, n = 20) {
  if (REDUCED_MOTION.matches) return;
  const r = el.getBoundingClientRect();
  const box = document.createElement('div');
  box.className = 'particles';
  box.style.left = (r.left + r.width / 2) + 'px';
  box.style.top = (r.top + r.height / 2) + 'px';
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, d = 70 + Math.random() * 130;
    const p = document.createElement('i');
    p.style.cssText = `--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px;--c:${color};--s:${4 + Math.random() * 6}px;animation-delay:${Math.random() * 80}ms`;
    box.appendChild(p);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 1300);
}

function screenFlash(color) {
  if (REDUCED_MOTION.matches) return;
  const f = document.createElement('div');
  f.className = 'screen-flash';
  f.style.setProperty('--c', color);
  document.body.appendChild(f);
  setTimeout(() => f.remove(), 700);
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
      <div class="pack-stage">
        <div class="pack-rays" aria-hidden="true"></div>
        <div class="pack big idle" style="--c1:${P.colors[0]};--c2:${P.colors[1]}" role="button" tabindex="0" aria-label="Abrir el sobre">
          <div class="pack-shine"></div>
          <div class="pack-flap" aria-hidden="true"></div>
          <div class="pack-seam" aria-hidden="true"></div>
          <div class="pack-top">DUELO DE ENTRENADORES</div>
          <div class="pack-art">${packArt(P)}</div>
          <div class="pack-name">${P.name}</div>
          <div class="pack-count">Toca para abrir</div>
        </div>
      </div>
      <div class="reveal-row hidden"></div>
      <p class="reveal-summary hidden" aria-live="polite"></p>
      <div class="row-btns hidden" id="reveal-btns">
        <button class="btn ghost" data-all>${icon('sparkles')} Revelar todas</button>
        <button class="btn primary" data-done>Continuar ${icon('arrowRight')}</button>
      </div>
    </div>`, { dismissable: false, cls: 'wide' });

  const stage = $('.pack-stage', m);
  const packEl = $('.pack.big', m);
  const row = $('.reveal-row', m);
  const btns = $('#reveal-btns', m);
  const summary = $('.reveal-summary', m);
  const slow = REDUCED_MOTION.matches ? 0.2 : 1;
  let opening = false;

  // el sobre se inclina siguiendo al puntero
  packEl.addEventListener('pointermove', e => {
    if (opening) return;
    const r = packEl.getBoundingClientRect();
    packEl.style.setProperty('--tx', ((e.clientX - r.left) / r.width - 0.5) * 20 + 'deg');
    packEl.style.setProperty('--ty', -((e.clientY - r.top) / r.height - 0.5) * 20 + 'deg');
  });
  packEl.addEventListener('pointerleave', () => { packEl.style.setProperty('--tx', '0deg'); packEl.style.setProperty('--ty', '0deg'); });

  const checkDone = () => {
    if ($$('.flip-card:not(.flipped)', row).length) return;
    const nNew = isNew.filter(Boolean).length;
    const best = CARDS[ids[ids.length - 1]];
    summary.innerHTML = `${icon('sparkles')} ${nNew ? `<b>${nNew}</b> carta${nNew > 1 ? 's' : ''} nueva${nNew > 1 ? 's' : ''}` : 'Ninguna carta nueva'} · Mejor carta: <b>${best.name}</b> <span class="rar-chip rar-${best.rarity}"><b>${RARITIES[best.rarity].symbol}</b> ${RARITIES[best.rarity].name}</span>`;
    summary.classList.remove('hidden');
    $('[data-all]', m).disabled = true;
    $('[data-done]', m).focus();
  };

  const flip = (el, quiet) => {
    if (el.classList.contains('flipped')) return;
    el.classList.add('flipped');
    el.classList.remove('no-preview');
    el.setAttribute('aria-label', CARDS[el.dataset.cid].name);
    const rar = CARDS[el.dataset.cid].rarity;
    const fx = RARITY_FX[rar];
    if (fx && !quiet) {
      el.classList.add('burst-' + rar);
      setTimeout(() => {
        particleBurst(el, fx.color, fx.n);
        if (fx.flash) { screenFlash(fx.color); m.classList.remove('quake'); void m.offsetWidth; m.classList.add('quake'); }
        Sfx.play(fx.sound);
      }, 250);
      if (rar === 'SR') toast(`¡Rara Secreta! ${CARDS[el.dataset.cid].name}`, 'gold');
      else if (rar === 'UR') toast(`¡Ultra Rara! ${CARDS[el.dataset.cid].name}`, 'gold');
    } else if (!quiet) Sfx.play('flip');
    checkDone();
  };

  const open = () => {
    if (opening) return;
    opening = true;
    packEl.classList.remove('idle');
    packEl.classList.add('charging');
    stage.classList.add('charging');
    Sfx.play('charge');
    setTimeout(() => {
      packEl.classList.add('tearing');
      stage.classList.add('burst');
      Sfx.play('tear');
    }, 700 * slow);
    setTimeout(() => {
      screenFlash('#ffffff');
      const pr = packEl.getBoundingClientRect();
      const cx = pr.left + pr.width / 2, cy = pr.top + pr.height / 2;
      stage.remove();
      row.innerHTML = ids.map((id, i) => {
        const rar = CARDS[id].rarity;
        return `
        <div class="flip-card no-preview ${RARITY_FX[rar] ? 'hint-' + rar : ''}" data-cid="${id}" role="button" tabindex="0" aria-label="Revelar carta ${i + 1}">
          <div class="flip-inner">
            <div class="flip-back">${renderCard(null, { hidden: true, size: 'md' })}</div>
            <div class="flip-front">${renderCard(id, { size: 'md' })}${isNew[i] ? '<span class="new-badge">¡NUEVA!</span>' : ''}</div>
          </div>
        </div>`;
      }).join('');
      row.classList.remove('hidden');
      // cada carta sale volando desde donde estaba el sobre hasta su sitio
      $$('.flip-card', row).forEach((el, i) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--fx', (cx - (r.left + r.width / 2)).toFixed(0) + 'px');
        el.style.setProperty('--fy', (cy - (r.top + r.height / 2)).toFixed(0) + 'px');
        el.style.setProperty('--fr', (Math.random() * 60 - 30).toFixed(0) + 'deg');
        el.style.animationDelay = (i * 70 * slow) + 'ms';
        el.classList.add('fly-in');
        setTimeout(() => Sfx.play('deal'), i * 70 * slow);
        el.onclick = () => flip(el);
      });
      btns.classList.remove('hidden');
      $('[data-all]', m).focus();
    }, 1250 * slow);
  };
  packEl.onclick = open;

  $('[data-all]', m).onclick = async () => {
    for (const el of $$('.flip-card', row)) {
      if (!el.classList.contains('flipped')) { flip(el); await sleep(170); }
    }
  };
  $('[data-done]', m).onclick = () => {
    $$('.flip-card', row).forEach(el => flip(el, true));
    closeModal();
    hidePreview();
    App.show('sobres');
  };
}
