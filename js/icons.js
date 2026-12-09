'use strict';
/* =========================================================
   Iconos SVG de la interfaz y símbolos de tipo.
   Se inyectan una vez como <symbol> y se reutilizan con <use>.
   ========================================================= */

// Iconos de trazo (24×24, estilo línea)
const ICON_PATHS = {
  maximize: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
  minimize: '<path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/>',
  volume: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>',
  cube: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  volumeOff: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/>',
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
  swords: '<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="m13 19 6-6"/><path d="m16 16 4 4"/><path d="m19 21 2-2"/><path d="M14.5 6.5 18 3h3v3l-3.5 3.5"/><path d="m5 14 4 4"/><path d="m7 17-3 3"/><path d="m3 19 2 2"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
  deck: '<rect x="8" y="2.5" width="12" height="16" rx="2"/><path d="M5 6v13a2.5 2.5 0 0 0 2.5 2.5H16"/>',
  hand: '<rect x="3" y="6" width="9" height="13" rx="1.5" transform="rotate(-12 7.5 12.5)"/><rect x="12" y="4.5" width="9" height="13" rx="1.5" transform="rotate(12 16.5 11)"/>',
  missions: '<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>',
  refresh: '<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  flag: '<path d="M4 22V4"/><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.7V17c0 .6-.5 1-1 1.2C7.9 18.8 7 20.2 7 22"/><path d="M14 14.7V17c0 .6.5 1 1 1.2 1.1.6 2 2 2 3.8"/><path d="M18 2H6v7a6 6 0 0 0 12 0z"/>',
  medal: '<circle cx="12" cy="8" r="6"/><path d="M15.5 13 17 22l-5-3-5 3 1.5-9"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
  heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/>',
  skip: '<path d="m5 4 10 8-10 8z"/><path d="M19 5v14"/>',
  sparkles: '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 3v4M17 5h4M5 17v4M3 19h4"/>',
  book: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  wand: '<path d="m15 4-11 11 5 5L20 9"/><path d="M15 4l5 5"/><path d="M20 2v4M18 4h4"/>',
  skull: '<circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><path d="M8 20v2h8v-2"/><path d="M16 20a2 2 0 0 0 1.6-3.2A8 8 0 1 0 6.4 16.8 2 2 0 0 0 8 20z"/>',
  hourglass: '<path d="M5 22h14M5 2h14"/><path d="M17 22v-4.2a2 2 0 0 0-.6-1.4L12 12l-4.4 4.4a2 2 0 0 0-.6 1.4V22"/><path d="M7 2v4.2a2 2 0 0 0 .6 1.4L12 12l4.4-4.4a2 2 0 0 0 .6-1.4V2"/>',
};

// Símbolos de tipo (rellenos)
const TYPE_GLYPHS = {
  fuego: '<path d="M12 1.8c.9 3.7 6.4 6.2 6.4 12.3A6.4 6.4 0 0 1 5.6 14c0-3.1 1.9-5 3-6.1 0 2.1 1 3.3 2.2 3.4C10.7 7.4 10.3 4.8 12 1.8z"/>',
  agua: '<path d="M12 2.2C9.2 6.6 5.4 10.4 5.4 14.6a6.6 6.6 0 0 0 13.2 0C18.6 10.4 14.8 6.6 12 2.2z"/>',
  planta: '<path d="M20.5 3C10.6 3 4 8.4 4 15.4c0 1.6.4 3 1 4.3 1.8-4.7 5.2-7.7 9.6-9-3.7 2.2-6.6 5.3-8 9.5 1.3.6 2.7.8 4.2.8 6.3 0 9.7-6.8 9.7-18z"/>',
  electrico: '<path d="M13.4 1.8 4.2 13.6h6.6l-1.3 8.6 9.3-12.1h-6.7z"/>',
  psiquico: '<path d="M12 5C6.4 5 2.4 9.4 1.2 12c1.2 2.6 5.2 7 10.8 7s9.6-4.4 10.8-7C21.6 9.4 17.6 5 12 5zm0 11.2a4.2 4.2 0 1 1 0-8.4 4.2 4.2 0 0 1 0 8.4z"/><circle cx="12" cy="12" r="2"/>',
  lucha: '<path d="m12 1.5 2.3 5.6L20.5 5l-2.4 5.8L23 12l-5 1.4 2.5 5.6-6.1-2.2L12 22.5l-2.3-5.7L3.5 19l2.5-5.6L1 12l4.9-1.2L3.5 5l6.2 2.1z"/>',
  oscuro: '<path d="M20.4 14.8A8.8 8.8 0 1 1 9.2 3.6a7.2 7.2 0 0 0 11.2 11.2z"/>',
  incoloro: '<path d="m12 2 3 6.6 7.1.7-5.3 4.8 1.5 7.1L12 17.6l-6.3 3.6 1.5-7.1-5.3-4.8L9 8.6z"/>',
};

(function injectSprite() {
  const sym = (id, body, fill) => `<symbol id="${id}" viewBox="0 0 24 24"${fill ? '' : ' fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'}>${body}</symbol>`;
  const html = '<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true">' +
    Object.entries(ICON_PATHS).map(([k, v]) => sym('i-' + k, v, false)).join('') +
    Object.entries(TYPE_GLYPHS).map(([k, v]) => sym('t-' + k, v, true)).join('') +
    // Moneda de puntos
    '<symbol id="i-coin" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.5" fill="#f5b81c"/><circle cx="12" cy="12" r="10.5" fill="none" stroke="#a86b00" stroke-width="1.5"/><circle cx="12" cy="12" r="7" fill="#ffd451" stroke="#c98a00" stroke-width="1.2"/><path d="M10 8.2h2.6a2.3 2.3 0 0 1 0 4.6H10zM10 8.2v7.6" fill="none" stroke="#9a6200" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></symbol>' +
    // Emblema del juego
    '<symbol id="i-logo" viewBox="0 0 32 32"><rect x="5" y="3" width="18" height="24" rx="3" fill="#2a3a66" transform="rotate(-10 14 15)"/><rect x="9" y="4" width="18" height="24" rx="3" fill="#ffcb3d"/><rect x="11" y="6" width="14" height="20" rx="2" fill="#1a2440"/><path d="m19.5 8.5-5.5 8h4l-1 6.5 5.5-8.5h-4z" fill="#ffcb3d"/></symbol>' +
    '</svg>';
  const add = () => document.body.insertAdjacentHTML('afterbegin', html);
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
})();

/** Icono de interfaz. label → accesible; sin label → decorativo. */
function icon(name, cls = '', label = '') {
  const a11y = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg class="ic ${cls}" ${a11y}><use href="#i-${name}"/></svg>`;
}

/** Símbolo de tipo: círculo de color con el glifo en blanco. */
function typeIcon(t, cls = '') {
  return `<span class="ty ${cls}" style="--tc:${TYPES[t].color}" title="${TYPES[t].name}"><svg aria-hidden="true"><use href="#t-${t}"/></svg></span>`;
}

/** Glifo de tipo sin círculo (para ilustraciones grandes). */
function typeGlyph(t, cls = '') {
  return `<svg class="tg ${cls}" aria-hidden="true"><use href="#t-${t}"/></svg>`;
}
