'use strict';
/* =========================================================
   Arte de las cartas al estilo del JCC: ilustraciones
   vectoriales de objetos, discos de MT, nombres de ataque,
   debilidades y retirada.
   ========================================================= */

// Ilustraciones SVG (viewBox 0 0 100 100) para Entrenadores y Objetos
const ITEM_ART = (() => {
  const shine = '<ellipse cx="36" cy="30" rx="12" ry="7" fill="#fff" opacity=".55" transform="rotate(-30 36 30)"/>';
  const ball = (top, extra = '') => `
    <defs><radialGradient id="bs" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></radialGradient></defs>
    <circle cx="50" cy="52" r="40" fill="#f4f4f4"/>
    <path d="M10 52a40 40 0 0 1 80 0z" fill="${top}"/>${extra}
    <circle cx="50" cy="52" r="40" fill="url(#bs)"/>
    <rect x="10" y="48" width="80" height="8" fill="#222"/>
    <circle cx="50" cy="52" r="40" fill="none" stroke="#222" stroke-width="4"/>
    <circle cx="50" cy="52" r="12" fill="#222"/><circle cx="50" cy="52" r="7.5" fill="#fafafa" stroke="#bbb" stroke-width="1.5"/>${shine}`;
  const spray = (body, dark, id) => `
    <defs><linearGradient id="sp-${id}" x1="0" x2="1"><stop offset="0" stop-color="${dark}"/><stop offset=".45" stop-color="${body}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>
    <rect x="40" y="8" width="20" height="10" rx="2" fill="#cfd8dc" stroke="#546e7a" stroke-width="2"/>
    <rect x="58" y="10" width="14" height="5" rx="2" fill="#90a4ae"/>
    <rect x="36" y="17" width="28" height="9" rx="2" fill="#eceff1" stroke="#546e7a" stroke-width="2"/>
    <path d="M30 30q0-5 5-5h30q5 0 5 5v56q0 6-6 6H36q-6 0-6-6z" fill="url(#sp-${id})" stroke="#263238" stroke-width="2.5"/>
    <rect x="35" y="44" width="30" height="24" rx="3" fill="#fff" opacity=".92"/>
    <path d="M44 56h12M50 50v12" stroke="${dark}" stroke-width="4" stroke-linecap="round"/>
    <rect x="34" y="31" width="6" height="52" rx="3" fill="#fff" opacity=".35"/>`;
  return {
    pokeball: ball('#e53935'),
    superball: ball('#1e63d6', '<path d="M18 36q8-14 20-18l4 10q-12 4-16 14z M82 36q-8-14-20-18l-4 10q12 4 16 14z" fill="#e53935"/>'),
    ultraball: ball('#262626', '<path d="M22 46V26h10v10h36V26h10v20z" fill="#ffd21f"/>'),
    pocion: spray('#9c4dcc', '#5e1f8a', 'p'),
    superpocion: spray('#ffb300', '#c56000', 's'),
    revivir: `
      <defs><linearGradient id="rv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff8c4"/><stop offset=".5" stop-color="#ffd54a"/><stop offset="1" stop-color="#e0a000"/></linearGradient></defs>
      <path d="M50 8 82 50 50 92 18 50z" fill="url(#rv)" stroke="#a87400" stroke-width="3"/>
      <path d="M50 8v84M18 50h64M34 29l32 42M66 29 34 71" stroke="#fff" stroke-width="1.5" opacity=".6"/>
      <path d="M50 8 34 50h32z" fill="#fff" opacity=".35"/>`,
    carameloRaro: `
      <path d="M10 38 30 46 30 54 10 62 16 50z M90 38 70 46 70 54 90 62 84 50z" fill="#90caf9" stroke="#1565c0" stroke-width="2.5" stroke-linejoin="round"/>
      <defs><radialGradient id="cr" cx="40%" cy="35%"><stop offset="0" stop-color="#e3f2fd"/><stop offset=".6" stop-color="#42a5f5"/><stop offset="1" stop-color="#1565c0"/></radialGradient></defs>
      <circle cx="50" cy="50" r="22" fill="url(#cr)" stroke="#0d47a1" stroke-width="3"/>
      <path d="M50 36 54 46 64 46 56 52 59 62 50 56 41 62 44 52 36 46 46 46z" fill="#fff" opacity=".9"/>`,
    bayas: `
      <path d="M50 22q4-12 18-14-2 14-16 16" fill="#43a047" stroke="#1b5e20" stroke-width="2"/>
      <path d="M50 24q-2-8-10-10" stroke="#5d4037" stroke-width="3" fill="none" stroke-linecap="round"/>
      <defs><radialGradient id="by" cx="38%" cy="35%"><stop offset="0" stop-color="#bbdefb"/><stop offset=".55" stop-color="#3f7fe0"/><stop offset="1" stop-color="#1a3f8f"/></radialGradient></defs>
      <path d="M50 26c22 0 34 14 32 34-2 18-16 30-32 30S20 78 18 60c-2-20 10-34 32-34z" fill="url(#by)" stroke="#0d2f6e" stroke-width="2.5"/>
      <path d="M36 52q14 8 28 0M38 66q12 7 24 0" stroke="#0d2f6e" stroke-width="2" fill="none" opacity=".5"/>${shine}`,
    // Partidarios: se representan con su objeto característico
    bill: `
      <rect x="12" y="12" width="76" height="56" rx="6" fill="#d7dbe0" stroke="#37474f" stroke-width="3"/>
      <rect x="20" y="20" width="60" height="40" rx="3" fill="#0d2a4a"/>
      <path d="M22 58 78 22" stroke="#4fc3f7" stroke-width="1" opacity=".3"/>
      <circle cx="50" cy="40" r="12" fill="#f4f4f4"/><path d="M38 40a12 12 0 0 1 24 0z" fill="#e53935"/><rect x="38" y="38.5" width="24" height="3" fill="#222"/><circle cx="50" cy="40" r="3.5" fill="#fff" stroke="#222" stroke-width="2"/>
      <rect x="40" y="68" width="20" height="10" fill="#b0bec5" stroke="#37474f" stroke-width="2"/>
      <rect x="24" y="78" width="52" height="8" rx="3" fill="#90a4ae" stroke="#37474f" stroke-width="2"/>`,
    profesorOak: `
      <path d="M18 14h50l14 12v60H18z" fill="#d32f2f" stroke="#7f0000" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="32" cy="28" r="9" fill="#4fc3f7" stroke="#fff" stroke-width="3"/><circle cx="29" cy="25" r="3" fill="#fff"/>
      <circle cx="48" cy="24" r="3" fill="#ff5252"/><circle cx="56" cy="24" r="3" fill="#ffeb3b"/><circle cx="64" cy="24" r="3" fill="#69f0ae"/>
      <rect x="26" y="44" width="48" height="30" rx="3" fill="#1b1b1b" stroke="#fff" stroke-width="2"/>
      <rect x="30" y="48" width="40" height="22" fill="#9ccc65"/>
      <path d="M34 64l8-8 6 5 8-10 10 13" stroke="#33691e" stroke-width="2.5" fill="none"/>`,
    profesorElm: `
      <defs><radialGradient id="eg" cx="40%" cy="35%"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#e8e2d0"/></radialGradient></defs>
      <path d="M50 10c18 0 30 30 30 48s-13 30-30 30-30-12-30-30 12-48 30-48z" fill="url(#eg)" stroke="#9e9682" stroke-width="2.5"/>
      <path d="M36 40l6-6 6 6-6 6z" fill="#e53935"/><path d="M56 30l5-5 5 5-5 5z" fill="#1e88e5"/>
      <path d="M58 58l7-7 7 7-7 7z" fill="#e53935"/><path d="M30 64l5-5 5 5-5 5z" fill="#1e88e5"/><path d="M46 74l4-4 4 4-4 4z" fill="#e53935"/>
      <ellipse cx="40" cy="26" rx="6" ry="9" fill="#fff" opacity=".7" transform="rotate(-25 40 26)"/>`,
    teamRocket: `
      <circle cx="50" cy="50" r="42" fill="#1a1a1a" stroke="#e53935" stroke-width="4"/>
      <path d="M34 22h22c11 0 18 7 18 16 0 8-5 13-11 15l13 25H62L51 55h-5v23H34z M46 32v14h9c4 0 7-3 7-7s-3-7-7-7z" fill="#e53935" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>`,
  };
})();

const TRAINER_SUB = { bill: 'Partidario', profesorOak: 'Partidario', profesorElm: 'Partidario', teamRocket: 'Partidario' };

// Pokémon que ilustra cada Máquina Técnica (nº de Pokédex del arte oficial)
const MOVE_ART = {
  ascuas: 4, lanzallamas: 6, llamarada: 59, fuegoSagrado: 250,
  pistolaAgua: 7, rayoHielo: 131, hidrobomba: 9, surf: 134, remolino: 249,
  drenadoras: 1, crecimiento: 2, rayoSolar: 3, danzaPetalo: 182, gigadrenado: 154,
  impactrueno: 25, ondaTrueno: 135, rayo: 26, trueno: 145, chispa: 172, electrocanon: 181,
  hipnosis: 97, confusion: 54, premonicion: 178, psiquico: 150,
  patadaBaja: 106, golpeKarate: 66, punoDinamico: 68, terremoto: 51, romperrocas: 75,
  mordisco: 228, toxico: 110, pulsoUmbrio: 229, persecucion: 215, triturar: 248,
};

// Disco de MT del color del tipo
function tmDisc(type) {
  const c = TYPES[type].color;
  return `<svg class="tm-disc" viewBox="0 0 100 100" aria-hidden="true">
    <defs><radialGradient id="tmg-${type}" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".35" stop-color="${c}"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
    <linearGradient id="tms-${type}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
    <circle cx="50" cy="50" r="46" fill="${c}"/><circle cx="50" cy="50" r="46" fill="url(#tmg-${type})"/>
    <circle cx="50" cy="50" r="34" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.5"/>
    <circle cx="50" cy="50" r="24" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="1"/>
    <path d="M14 30A40 40 0 0 1 62 8" stroke="url(#tms-${type})" stroke-width="7" fill="none" stroke-linecap="round"/>
    <circle cx="50" cy="50" r="11" fill="#e8e8e8" stroke="#555" stroke-width="2"/><circle cx="50" cy="50" r="4.5" fill="#333"/>
    <text x="50" y="84" text-anchor="middle" font-family="Rubik, sans-serif" font-weight="900" font-size="15" fill="#fff" stroke="#000" stroke-opacity=".5" stroke-width="2" paint-order="stroke">MT</text>
  </svg>`;
}

// Nombre de ataque según el tipo y la fuerza (ATK)
const ATTACK_NAMES = {
  fuego: ['Ascuas', 'Colmillo Ígneo', 'Lanzallamas', 'Llamarada'],
  agua: ['Pistola Agua', 'Burbuja', 'Hidrobomba', 'Surf'],
  planta: ['Látigo Cepa', 'Hoja Afilada', 'Rayo Solar', 'Planta Feroz'],
  electrico: ['Impactrueno', 'Chispa', 'Rayo', 'Trueno'],
  psiquico: ['Confusión', 'Psicorrayo', 'Psíquico', 'Premonición'],
  lucha: ['Patada Baja', 'Golpe Kárate', 'Puño Dinámico', 'A Bocajarro'],
  oscuro: ['Mordisco', 'Triturar', 'Pulso Umbrío', 'Juego Sucio'],
  incoloro: ['Placaje', 'Golpe Cuerpo', 'Derribo', 'Hiperrayo'],
};
// Algunos ataques característicos
const SIGNATURE_ATTACKS = {
  pikachu: 'Impactrueno', raichu: 'Trueno', charizard: 'Giro Fuego', charizardEx: 'Llama Dragón', blastoise: 'Hidrocañón',
  venusaur: 'Planta Feroz', mewtwo: 'Onda Mental', mew: 'Psíquico', snorlax: 'Golpe Cuerpo', gyarados: 'Hiperrayo',
  gyaradosRojo: 'Furia Dragón', lugia: 'Aerochorro', hooh: 'Fuego Sagrado', tyranitar: 'Avalancha', tyranitarEx: 'Avalancha',
  arcanine: 'Velocidad Extrema', scizor: 'Puño Bala', heracross: 'Megacuerno', umbreon: 'Pulso Umbrío', espeon: 'Psicorrayo',
  raikou: 'Trueno', entei: 'Fuego Sagrado', suicune: 'Aurora', celebi: 'Hoja Mágica', machamp: 'Sísmico', alakazam: 'Psíquico',
  gengar: 'Bola Sombra', dragonite: 'Cometa Draco', lapras: 'Rayo Hielo', golem: 'Terremoto', onix: 'Lanzarrocas',
  houndoom: 'Pulso Umbrío', ampharos: 'Electrocañón', donphan: 'Rodada', pidgeot: 'Pájaro Osado', rapidash: 'Pisotón',
};
function attackName(c) {
  if (SIGNATURE_ATTACKS[c.id]) return SIGNATURE_ATTACKS[c.id];
  const list = ATTACK_NAMES[c.type] || ATTACK_NAMES.incoloro;
  const tier = c.atk <= 2 ? 0 : c.atk <= 3 ? 1 : c.atk <= 5 ? 2 : 3;
  return list[tier];
}

// Tipos que hacen doble daño a este tipo
function weaknessesOf(type) {
  return TYPE_ORDER.filter(t => (STRONG[t] || []).includes(type));
}
