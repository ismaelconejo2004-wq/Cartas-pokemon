'use strict';
/* =========================================================
   Datos del juego: tipos, rarezas, palabras clave y cartas
   ========================================================= */

const TYPES = {
  fuego:     { name: 'Fuego',     icon: '🔥', color: '#e8553e' },
  agua:      { name: 'Agua',      icon: '💧', color: '#3d8fe0' },
  planta:    { name: 'Planta',    icon: '🌿', color: '#4caf50' },
  electrico: { name: 'Eléctrico', icon: '⚡', color: '#f2c230' },
  psiquico:  { name: 'Psíquico',  icon: '🔮', color: '#a55fc9' },
  lucha:     { name: 'Lucha',     icon: '👊', color: '#c0763b' },
  oscuro:    { name: 'Oscuridad', icon: '🌙', color: '#55506a' },
  incoloro:  { name: 'Incoloro',  icon: '⭐', color: '#b8b4a8' },
};
const TYPE_ORDER = ['fuego', 'agua', 'planta', 'electrico', 'psiquico', 'lucha', 'oscuro', 'incoloro'];
const COLOR_TYPES = TYPE_ORDER.filter(t => t !== 'incoloro');

// Debilidades: el tipo de la clave inflige DOBLE daño de combate a los tipos de la lista.
const STRONG = {
  fuego: ['planta'],
  agua: ['fuego', 'lucha'],
  planta: ['agua', 'lucha'],
  electrico: ['agua'],
  psiquico: ['lucha'],
  lucha: ['oscuro', 'incoloro', 'electrico'],
  oscuro: ['psiquico'],
  incoloro: [],
};

// Rarezas del JCC original de Pokémon
const RARITIES = {
  C:  { name: 'Común',        symbol: '●',  order: 0, recycle: 2 },
  U:  { name: 'Poco común',   symbol: '◆',  order: 1, recycle: 5 },
  R:  { name: 'Rara',         symbol: '★',  order: 2, recycle: 15 },
  RH: { name: 'Rara Holo',    symbol: '★',  order: 3, recycle: 30 },
  UR: { name: 'Ultra Rara',   symbol: '★★', order: 4, recycle: 60 },
  SR: { name: 'Rara Secreta', symbol: '✦',  order: 5, recycle: 150 },
};
const RARITY_ORDER = ['C', 'U', 'R', 'RH', 'UR', 'SR'];

const SETS = {
  kanto: { name: 'Kanto', code: 'KAN' },
  johto: { name: 'Johto', code: 'JOH' },
  basico: { name: 'Básico', code: 'BAS' },
};

const KEYWORDS = {
  volar:       { name: 'Volar',        icon: '🕊️', desc: 'Al atacar, solo le devuelven el golpe Pokémon con Volar o Alcance.' },
  alcance:     { name: 'Alcance',      icon: '🕸️', desc: 'Puede devolver el golpe a Pokémon con Volar.' },
  prisa:       { name: 'Prisa',        icon: '💨', desc: 'Puede atacar el turno en que entra en juego.' },
  primerGolpe: { name: 'Primer golpe', icon: '⚔️', desc: 'En combate golpea antes que los Pokémon sin Primer golpe; si derrota al rival, no recibe el golpe de vuelta.' },
  arrollar:    { name: 'Arrollar',     icon: '🦏', desc: 'Al derrotar al atacante rival, el daño sobrante también va al entrenador rival.' },
  veneno:      { name: 'Veneno',       icon: '☠️', desc: 'Cualquier cantidad de daño que inflige a un Pokémon lo derrota.' },
  drenaje:     { name: 'Drenaje',      icon: '💚', desc: 'Ganas tantos PV como el daño que inflige.' },
  vigilancia:  { name: 'Vigilancia',   icon: '👁️', desc: 'Cuando le atacan, golpea antes que el atacante.' },
};

const COST_LETTERS = { F: 'fuego', A: 'agua', P: 'planta', E: 'electrico', S: 'psiquico', L: 'lucha', O: 'oscuro' };

function parseCost(str) {
  const cost = { generic: 0 };
  const m = str.match(/^\d+/);
  if (m) cost.generic = parseInt(m[0], 10);
  for (const ch of str.replace(/^\d+/, '')) {
    const t = COST_LETTERS[ch];
    cost[t] = (cost[t] || 0) + 1;
  }
  return cost;
}
function costTotal(cost) {
  let n = 0;
  for (const k in cost) n += cost[k];
  return n;
}

const CARDS = {};
const CARD_LIST = []; // orden de definición (para numerar)

function addCard(card) {
  CARDS[card.id] = card;
  CARD_LIST.push(card);
}
function poke(id, name, set, rarity, type, cost, atk, def, art, opt = {}) {
  addCard({
    id, name, set, rarity, kind: 'pokemon', type, costStr: cost, cost: parseCost(cost), atk, def, art,
    kw: opt.kw || [], evo: opt.evo || null, ex: !!opt.ex, shiny: !!opt.shiny,
    enter: opt.enter || null, death: opt.death || null, passive: opt.passive || null, support: !!opt.support,
  });
}
// Pokémon de apoyo: no atacan (sin ATK); a cambio tienen una habilidad pasiva
function support(id, name, set, rarity, type, cost, hp, art, passive, opt = {}) {
  poke(id, name, set, rarity, type, cost, 0, hp, art, Object.assign({}, opt, { passive, support: true }));
}
function move(id, name, set, rarity, type, cost, art, effects) {
  addCard({ id, name, set, rarity, kind: 'movimiento', type, costStr: cost, cost: parseCost(cost), art, effects });
}
function trainer(id, name, set, rarity, cost, art, effects) {
  addCard({ id, name, set, rarity, kind: 'entrenador', type: 'incoloro', costStr: cost, cost: parseCost(cost), art, effects });
}

// Atajos de efectos
const D   = (n, target = 'enemyAny') => ({ do: 'damage', n, target });
const DR  = (n, target = 'enemyAny') => ({ do: 'drain', n, target });
const KILL = (maxDef) => ({ do: 'destroy', target: 'enemyCreature', maxDef });
const FRZ = (target = 'enemyCreature') => ({ do: 'freeze', target });
const TAP = (target = 'enemyCreature') => ({ do: 'tap', target });
const BNC = (target = 'enemyCreature') => ({ do: 'bounce', target });
const BUF = (atk, def) => ({ do: 'buff', target: 'ownCreature', atk, def });
const CNT = (atk, def) => ({ do: 'counters', target: 'ownCreature', atk, def });
const DRAW = n => ({ do: 'draw', n });
const GAIN = n => ({ do: 'gain', n });
const DISC = n => ({ do: 'discardOpp', n });
const TUTOR = basic => ({ do: 'tutor', basic });
const REVIVE = () => ({ do: 'revive' });
const DALL = n => ({ do: 'damageEnemies', n });
const DGROUND = n => ({ do: 'damageGround', n });
const DFACE = n => ({ do: 'damageEnemyPlayer', n });
const TAPALL = () => ({ do: 'tapEnemies' });
const TAPRAND = n => ({ do: 'tapRandomEnemy', n });
const BUFALL = (atk, def) => ({ do: 'buffAll', atk, def });
const CNTALL = (atk, def) => ({ do: 'countersAll', atk, def });

/* ===================== Imágenes ===================== */
// Número de Pokédex de cada carta Pokémon (ilustración oficial vía PokeAPI)
const DEX = {
  charmander: 4, charmeleon: 5, charizard: 6, vulpix: 37, ninetales: 38, growlithe: 58, arcanine: 59, ponyta: 77, rapidash: 78,
  magmar: 126, moltres: 146, charizardEx: 6, squirtle: 7, wartortle: 8, blastoise: 9, psyduck: 54, golduck: 55, magikarp: 129,
  gyarados: 130, staryu: 120, starmie: 121, lapras: 131, vaporeon: 134, articuno: 144, blastoiseEx: 9, gyaradosRojo: 130,
  bulbasaur: 1, ivysaur: 2, venusaur: 3, oddish: 43, gloom: 44, vileplume: 45, caterpie: 10, metapod: 11, butterfree: 12,
  scyther: 123, exeggcute: 102, exeggutor: 103, tangela: 114, venusaurEx: 3, pikachu: 25, raichu: 26, magnemite: 81, magneton: 82,
  voltorb: 100, electrode: 101, electabuzz: 125, jolteon: 135, zapdos: 145, abra: 63, kadabra: 64, alakazam: 65, gastly: 92,
  haunter: 93, gengar: 94, slowpoke: 79, slowbro: 80, jynx: 124, mrmime: 122, mewtwo: 150, mew: 151, machop: 66, machoke: 67,
  machamp: 68, geodude: 74, graveler: 75, golem: 76, onix: 95, hitmonlee: 106, hitmonchan: 107, cubone: 104, marowak: 105,
  zubat: 41, golbat: 42, grimer: 88, muk: 89, ekans: 23, arbok: 24, pidgey: 16, pidgeotto: 17, pidgeot: 18, rattata: 19,
  raticate: 20, meowth: 52, persian: 53, eevee: 133, flareon: 136, farfetchd: 83, tauros: 128, chansey: 113, kangaskhan: 115,
  snorlax: 143, dratini: 147, dragonair: 148, dragonite: 149,
  cyndaquil: 155, quilava: 156, typhlosion: 157, slugma: 218, magcargo: 219, entei: 244, hoOh: 250, totodile: 158, croconaw: 159,
  feraligatr: 160, marill: 183, azumarill: 184, suicune: 245, lugia: 249, chikorita: 152, bayleef: 153, meganium: 154,
  hoppip: 187, skiploom: 188, jumpluff: 189, heracross: 214, scizor: 212, celebi: 251, mareep: 179, flaaffy: 180, ampharos: 181,
  elekid: 239, pichu: 172, raikou: 243, pikachuBrillante: 25, natu: 177, xatu: 178, espeon: 196, wobbuffet: 202, misdreavus: 200,
  girafarig: 203, tyrogue: 236, hitmontop: 237, phanpy: 231, donphan: 232, sudowoodo: 185, houndour: 228, houndoom: 229,
  murkrow: 198, sneasel: 215, umbreon: 197, larvitar: 246, pupitar: 247, tyranitar: 248, tyranitarEx: 248, sentret: 161,
  furret: 162, hoothoot: 163, noctowl: 164, togepi: 175, togetic: 176, miltank: 241,
  clefairy: 35, clefable: 36, jigglypuff: 39, wigglytuff: 40, koffing: 109, weezing: 110, porygon: 137,
  bellossom: 182, sunkern: 191, shuckle: 213, slowking: 199, blissey: 242,
};
// Objetos del juego para las cartas de Entrenador
const ITEM_SPRITES = {
  pocion: 'potion', superpocion: 'super-potion', pokeball: 'poke-ball', ultraball: 'ultra-ball',
  revivir: 'revive', carameloRaro: 'rare-candy', superball: 'great-ball', bayas: 'oran-berry',
};
const SPRITE_BASE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/';
function artworkUrl(dex, shiny) {
  return `${SPRITE_BASE}pokemon/other/official-artwork/${shiny ? 'shiny/' : ''}${dex}.png`;
}

/* ===================== SET KANTO ===================== */
// Fuego
poke('charmander', 'Charmander', 'kanto', 'C', 'fuego', '1F', 2, 1, '🦎');
poke('charmeleon', 'Charmeleon', 'kanto', 'U', 'fuego', '2F', 3, 3, '🦎', { evo: 'charmander', enter: [D(1)] });
poke('charizard', 'Charizard', 'kanto', 'RH', 'fuego', '3FF', 6, 5, '🐉', { evo: 'charmeleon', kw: ['volar'], enter: [D(3, 'enemyCreature')] });
poke('vulpix', 'Vulpix', 'kanto', 'C', 'fuego', '1F', 1, 2, '🦊');
poke('ninetales', 'Ninetales', 'kanto', 'R', 'fuego', '2F', 3, 3, '🦊', { evo: 'vulpix', enter: [DALL(1)] });
poke('growlithe', 'Growlithe', 'kanto', 'C', 'fuego', '1F', 2, 2, '🐕');
poke('arcanine', 'Arcanine', 'kanto', 'RH', 'fuego', '3F', 5, 4, '🦁', { evo: 'growlithe', kw: ['prisa', 'arrollar'] });
poke('ponyta', 'Ponyta', 'kanto', 'C', 'fuego', '1F', 2, 1, '🐴', { kw: ['prisa'] });
poke('rapidash', 'Rapidash', 'kanto', 'U', 'fuego', '2F', 4, 2, '🦄', { evo: 'ponyta', kw: ['prisa', 'primerGolpe'] });
poke('magmar', 'Magmar', 'kanto', 'U', 'fuego', '3F', 3, 3, '🔥', { enter: [D(2)] });
poke('moltres', 'Moltres', 'kanto', 'UR', 'fuego', '3FF', 4, 4, '🦅', { kw: ['volar', 'prisa'], enter: [DFACE(2)] });
poke('charizardEx', 'Charizard EX', 'kanto', 'UR', 'fuego', '4FF', 7, 6, '🐲', { ex: true, kw: ['volar', 'arrollar'] });
move('ascuas', 'Ascuas', 'kanto', 'C', 'fuego', 'F', '🔥', [D(2)]);
move('lanzallamas', 'Lanzallamas', 'kanto', 'U', 'fuego', '2F', '🔥', [D(4)]);
move('llamarada', 'Llamarada', 'kanto', 'R', 'fuego', '3FF', '☄️', [D(3, 'enemyCreature'), DFACE(3)]);

// Agua
poke('squirtle', 'Squirtle', 'kanto', 'C', 'agua', '1A', 1, 3, '🐢');
poke('wartortle', 'Wartortle', 'kanto', 'U', 'agua', '2A', 2, 4, '🐢', { evo: 'squirtle', enter: [TAP()] });
poke('blastoise', 'Blastoise', 'kanto', 'RH', 'agua', '3AA', 5, 6, '🐢', { evo: 'wartortle', enter: [BNC()] });
poke('psyduck', 'Psyduck', 'kanto', 'C', 'agua', '1A', 1, 2, '🦆', { enter: [TAP()] });
poke('golduck', 'Golduck', 'kanto', 'U', 'agua', '2A', 3, 3, '🦆', { evo: 'psyduck', enter: [DRAW(1)] });
poke('magikarp', 'Magikarp', 'kanto', 'C', 'agua', 'A', 0, 1, '🐟');
poke('gyarados', 'Gyarados', 'kanto', 'RH', 'agua', '3A', 6, 5, '🐉', { evo: 'magikarp', kw: ['arrollar'] });
poke('staryu', 'Staryu', 'kanto', 'C', 'agua', '1A', 1, 2, '⭐');
poke('starmie', 'Starmie', 'kanto', 'U', 'agua', '2A', 3, 3, '🌟', { evo: 'staryu', enter: [FRZ()] });
poke('lapras', 'Lapras', 'kanto', 'R', 'agua', '4A', 3, 6, '🦕', { kw: ['vigilancia'], enter: [GAIN(3)] });
poke('vaporeon', 'Vaporeon', 'kanto', 'R', 'agua', '2A', 3, 5, '🐬', { evo: 'eevee', kw: ['drenaje'] });
poke('articuno', 'Articuno', 'kanto', 'UR', 'agua', '3AA', 3, 5, '🦅', { kw: ['volar'], enter: [FRZ()] });
poke('blastoiseEx', 'Blastoise EX', 'kanto', 'UR', 'agua', '4AA', 5, 8, '🐢', { ex: true, kw: ['vigilancia'], enter: [BNC()] });
poke('gyaradosRojo', 'Gyarados Rojo', 'kanto', 'SR', 'agua', '3A', 7, 6, '🐉', { evo: 'magikarp', shiny: true, kw: ['arrollar', 'prisa'] });
move('pistolaAgua', 'Pistola Agua', 'kanto', 'C', 'agua', 'A', '💦', [D(2, 'enemyCreature')]);
move('rayoHielo', 'Rayo Hielo', 'kanto', 'U', 'agua', '1A', '❄️', [FRZ(), DRAW(1)]);
move('hidrobomba', 'Hidrobomba', 'kanto', 'U', 'agua', '2AA', '🌊', [D(4, 'enemyCreature')]);
move('surf', 'Surf', 'kanto', 'R', 'agua', '3AA', '🏄', [DALL(2)]);

// Planta
poke('bulbasaur', 'Bulbasaur', 'kanto', 'C', 'planta', '1P', 2, 2, '🌱');
poke('ivysaur', 'Ivysaur', 'kanto', 'U', 'planta', '2P', 3, 4, '🌿', { evo: 'bulbasaur', enter: [GAIN(2)] });
poke('venusaur', 'Venusaur', 'kanto', 'RH', 'planta', '3PP', 5, 7, '🌺', { evo: 'ivysaur', passive: { name: 'Aroma Floral', aura: { side: 'own', type: 'planta', atk: 1, def: 1 } } });
poke('oddish', 'Oddish', 'kanto', 'C', 'planta', '1P', 1, 2, '🍀', { enter: [GAIN(2)] });
poke('gloom', 'Gloom', 'kanto', 'U', 'planta', '1P', 2, 3, '🥀', { evo: 'oddish', kw: ['veneno'] });
poke('vileplume', 'Vileplume', 'kanto', 'R', 'planta', '2P', 3, 4, '🌸', { evo: 'gloom', kw: ['veneno'], enter: [TAPALL()] });
poke('caterpie', 'Caterpie', 'kanto', 'C', 'planta', 'P', 1, 1, '🐛');
poke('metapod', 'Metapod', 'kanto', 'C', 'planta', 'P', 0, 4, '🛡️', { evo: 'caterpie' });
poke('butterfree', 'Butterfree', 'kanto', 'U', 'planta', '2P', 2, 3, '🦋', { evo: 'metapod', kw: ['volar'], enter: [FRZ()] });
poke('scyther', 'Scyther', 'kanto', 'R', 'planta', '2PP', 3, 2, '🦗', { kw: ['prisa', 'primerGolpe'] });
poke('exeggcute', 'Exeggcute', 'kanto', 'C', 'planta', '1P', 1, 2, '🥚');
poke('exeggutor', 'Exeggutor', 'kanto', 'U', 'planta', '3P', 4, 5, '🌴', { evo: 'exeggcute' });
poke('tangela', 'Tangela', 'kanto', 'C', 'planta', '2P', 2, 3, '🧶', { kw: ['alcance'] });
poke('venusaurEx', 'Venusaur EX', 'kanto', 'UR', 'planta', '4PP', 6, 8, '🌺', { ex: true, kw: ['drenaje'], enter: [GAIN(4)] });
move('drenadoras', 'Drenadoras', 'kanto', 'C', 'planta', '1P', '🌱', [DR(2)]);
move('crecimiento', 'Crecimiento', 'kanto', 'C', 'planta', 'P', '🌿', [BUF(2, 2)]);
move('rayoSolar', 'Rayo Solar', 'kanto', 'U', 'planta', '3P', '☀️', [D(5, 'enemyCreature')]);
move('danzaPetalo', 'Danza Pétalo', 'kanto', 'R', 'planta', '2PP', '🌸', [BUFALL(2, 1)]);

// Eléctrico
poke('pikachu', 'Pikachu', 'kanto', 'C', 'electrico', '1E', 2, 1, '🐭', { kw: ['prisa'] });
poke('raichu', 'Raichu', 'kanto', 'R', 'electrico', '2E', 4, 3, '🐹', { evo: 'pikachu', kw: ['prisa'], enter: [D(2)] });
poke('magnemite', 'Magnemite', 'kanto', 'C', 'electrico', '1E', 1, 2, '🧲');
poke('magneton', 'Magneton', 'kanto', 'U', 'electrico', '2E', 3, 4, '🧲', { evo: 'magnemite', enter: [D(1)] });
poke('voltorb', 'Voltorb', 'kanto', 'C', 'electrico', '1E', 2, 1, '🔴', { death: [DFACE(2)] });
poke('electrode', 'Electrode', 'kanto', 'U', 'electrico', '1E', 3, 2, '⚪', { evo: 'voltorb', kw: ['prisa'], death: [DALL(2)] });
poke('electabuzz', 'Electabuzz', 'kanto', 'U', 'electrico', '3E', 3, 3, '🐯', { kw: ['primerGolpe'] });
poke('jolteon', 'Jolteon', 'kanto', 'R', 'electrico', '2E', 4, 2, '🐺', { evo: 'eevee', kw: ['prisa', 'primerGolpe'] });
poke('zapdos', 'Zapdos', 'kanto', 'UR', 'electrico', '3EE', 4, 4, '🦅', { kw: ['volar'], enter: [D(3)] });
move('impactrueno', 'Impactrueno', 'kanto', 'C', 'electrico', 'E', '⚡', [D(2)]);
move('ondaTrueno', 'Onda Trueno', 'kanto', 'C', 'electrico', '1E', '〰️', [FRZ()]);
move('rayo', 'Rayo', 'kanto', 'U', 'electrico', '1E', '💥', [D(3)]);
move('trueno', 'Trueno', 'kanto', 'R', 'electrico', '2EE', '🌩️', [D(5)]);

// Psíquico
poke('abra', 'Abra', 'kanto', 'C', 'psiquico', '1S', 1, 1, '🥄', { enter: [DRAW(1)] });
poke('kadabra', 'Kadabra', 'kanto', 'U', 'psiquico', '2S', 2, 3, '🥄', { evo: 'abra', enter: [DRAW(1)] });
poke('alakazam', 'Alakazam', 'kanto', 'RH', 'psiquico', '3S', 4, 4, '🧙', { evo: 'kadabra', enter: [DRAW(2)] });
poke('gastly', 'Gastly', 'kanto', 'C', 'psiquico', '1S', 2, 1, '👻', { kw: ['volar'] });
poke('haunter', 'Haunter', 'kanto', 'U', 'psiquico', '2S', 3, 2, '👻', { evo: 'gastly', kw: ['volar'], enter: [DISC(1)] });
poke('gengar', 'Gengar', 'kanto', 'RH', 'psiquico', '3SS', 5, 4, '😈', { evo: 'haunter', kw: ['volar'], enter: [KILL(3)] });
poke('slowpoke', 'Slowpoke', 'kanto', 'C', 'psiquico', '2S', 1, 4, '🦛');
poke('slowbro', 'Slowbro', 'kanto', 'U', 'psiquico', '2S', 3, 5, '🐚', { evo: 'slowpoke', enter: [GAIN(3)] });
poke('jynx', 'Jynx', 'kanto', 'U', 'psiquico', '3S', 2, 4, '💋', { enter: [FRZ()] });
support('mrmime', 'Mr. Mime', 'kanto', 'U', 'psiquico', '2S', 5, '🤡', { name: 'Barrera', aura: { side: 'enemy', atk: -1, def: 0 } }, { kw: ['alcance'] });
poke('mewtwo', 'Mewtwo', 'kanto', 'SR', 'psiquico', '4SS', 7, 7, '🧬', { enter: [KILL()] });
poke('mew', 'Mew', 'kanto', 'SR', 'psiquico', '2S', 3, 3, '💗', { kw: ['volar'], passive: { name: 'Gen Ancestral', aura: { side: 'own', atk: 1, def: 1 } }, enter: [DRAW(1)] });
move('hipnosis', 'Hipnosis', 'kanto', 'C', 'psiquico', 'S', '🌀', [FRZ()]);
move('confusion', 'Confusión', 'kanto', 'C', 'psiquico', '1S', '💫', [D(2, 'enemyCreature'), DRAW(1)]);
move('premonicion', 'Premonición', 'kanto', 'U', 'psiquico', '1S', '👁️', [DRAW(2)]);
move('psiquico', 'Psíquico', 'kanto', 'R', 'psiquico', '2SS', '🔮', [KILL()]);

// Lucha
poke('machop', 'Machop', 'kanto', 'C', 'lucha', '1L', 2, 2, '💪');
poke('machoke', 'Machoke', 'kanto', 'U', 'lucha', '2L', 4, 3, '🏋️', { evo: 'machop' });
poke('machamp', 'Machamp', 'kanto', 'RH', 'lucha', '3LL', 6, 5, '🥊', { evo: 'machoke', kw: ['arrollar'] });
poke('geodude', 'Geodude', 'kanto', 'C', 'lucha', '1L', 1, 3, '🪨');
poke('graveler', 'Graveler', 'kanto', 'U', 'lucha', '2L', 3, 4, '🗿', { evo: 'geodude' });
poke('golem', 'Golem', 'kanto', 'R', 'lucha', '3L', 5, 6, '⛰️', { evo: 'graveler', death: [DALL(2)] });
poke('onix', 'Onix', 'kanto', 'U', 'lucha', '3L', 3, 6, '🐍', { kw: ['vigilancia'] });
poke('hitmonlee', 'Hitmonlee', 'kanto', 'U', 'lucha', '2L', 3, 2, '🦵', { kw: ['primerGolpe'] });
poke('hitmonchan', 'Hitmonchan', 'kanto', 'U', 'lucha', '2L', 2, 3, '🥊', { kw: ['primerGolpe', 'vigilancia'] });
poke('cubone', 'Cubone', 'kanto', 'C', 'lucha', '1L', 1, 2, '💀');
poke('marowak', 'Marowak', 'kanto', 'U', 'lucha', '2L', 3, 3, '🦴', { evo: 'cubone', kw: ['alcance'] });
move('patadaBaja', 'Patada Baja', 'kanto', 'C', 'lucha', 'L', '🦶', [D(2, 'enemyCreature')]);
move('golpeKarate', 'Golpe Kárate', 'kanto', 'C', 'lucha', '1L', '🥋', [D(3, 'enemyCreature')]);
move('punoDinamico', 'Puño Dinámico', 'kanto', 'U', 'lucha', '1L', '👊', [BUF(3, 2)]);
move('terremoto', 'Terremoto', 'kanto', 'R', 'lucha', '2LL', '🌋', [DGROUND(2)]);

// Oscuridad
poke('zubat', 'Zubat', 'kanto', 'C', 'oscuro', 'O', 1, 1, '🦇', { kw: ['volar'] });
poke('golbat', 'Golbat', 'kanto', 'U', 'oscuro', '1O', 2, 3, '🦇', { evo: 'zubat', kw: ['volar', 'drenaje'] });
poke('grimer', 'Grimer', 'kanto', 'C', 'oscuro', '2O', 2, 2, '🟣', { kw: ['veneno'] });
poke('muk', 'Muk', 'kanto', 'U', 'oscuro', '2O', 3, 4, '🟪', { evo: 'grimer', kw: ['veneno'] });
poke('ekans', 'Ekans', 'kanto', 'C', 'oscuro', '1O', 2, 1, '🐍', { kw: ['veneno'] });
poke('arbok', 'Arbok', 'kanto', 'U', 'oscuro', '2O', 3, 3, '🐍', { evo: 'ekans', kw: ['veneno'], enter: [DISC(1)] });
move('mordisco', 'Mordisco', 'kanto', 'C', 'oscuro', 'O', '🦷', [D(2, 'enemyCreature')]);
move('toxico', 'Tóxico', 'kanto', 'U', 'oscuro', '1O', '☠️', [KILL(2)]);
move('pulsoUmbrio', 'Pulso Umbrío', 'kanto', 'R', 'oscuro', '2OO', '🌑', [D(4, 'enemyCreature'), DISC(1)]);

// Incoloro
poke('pidgey', 'Pidgey', 'kanto', 'C', 'incoloro', '1', 1, 1, '🐦', { kw: ['volar'] });
poke('pidgeotto', 'Pidgeotto', 'kanto', 'C', 'incoloro', '2', 2, 2, '🐦', { evo: 'pidgey', kw: ['volar'] });
poke('pidgeot', 'Pidgeot', 'kanto', 'R', 'incoloro', '3', 3, 3, '🦅', { evo: 'pidgeotto', kw: ['volar', 'prisa'] });
poke('rattata', 'Rattata', 'kanto', 'C', 'incoloro', '1', 1, 1, '🐀', { kw: ['prisa'] });
poke('raticate', 'Raticate', 'kanto', 'U', 'incoloro', '1', 3, 2, '🐀', { evo: 'rattata', kw: ['prisa'] });
poke('meowth', 'Meowth', 'kanto', 'C', 'incoloro', '2', 1, 2, '🐱', { enter: [DRAW(1)] });
poke('persian', 'Persian', 'kanto', 'U', 'incoloro', '2', 3, 2, '🐈', { evo: 'meowth', kw: ['primerGolpe'] });
poke('eevee', 'Eevee', 'kanto', 'U', 'incoloro', '2', 2, 2, '🐾');
poke('flareon', 'Flareon', 'kanto', 'R', 'fuego', '2F', 5, 3, '🦁', { evo: 'eevee', kw: ['prisa'] });
poke('farfetchd', "Farfetch'd", 'kanto', 'C', 'incoloro', '2', 2, 1, '🦆', { kw: ['primerGolpe'] });
poke('tauros', 'Tauros', 'kanto', 'U', 'incoloro', '3', 4, 3, '🐂', { kw: ['prisa'] });
support('chansey', 'Chansey', 'kanto', 'R', 'incoloro', '3', 7, '🥚', { name: 'Huevo Suerte', endTurn: [GAIN(2)] });
poke('kangaskhan', 'Kangaskhan', 'kanto', 'R', 'incoloro', '4', 4, 4, '🦘', { enter: [DRAW(1)] });
poke('snorlax', 'Snorlax', 'kanto', 'RH', 'incoloro', '5', 6, 6, '😴', { kw: ['arrollar'] });
poke('dratini', 'Dratini', 'kanto', 'U', 'incoloro', '2', 2, 2, '🐍');
poke('dragonair', 'Dragonair', 'kanto', 'R', 'incoloro', '3', 4, 4, '🐉', { evo: 'dratini' });
poke('dragonite', 'Dragonite', 'kanto', 'RH', 'incoloro', '4', 6, 6, '🐲', { evo: 'dragonair', kw: ['volar'] });
// Pokémon de apoyo de Kanto
support('clefairy', 'Clefairy', 'kanto', 'U', 'psiquico', '2S', 3, '🌙', { name: 'Luz Lunar', aura: { side: 'own', atk: 0, def: 1 } });
support('clefable', 'Clefable', 'kanto', 'R', 'psiquico', '2S', 5, '🌕', { name: 'Gravedad Lunar', aura: { side: 'own', atk: 1, def: 1 } }, { evo: 'clefairy' });
support('jigglypuff', 'Jigglypuff', 'kanto', 'C', 'incoloro', '2', 3, '🎤', { name: 'Canto', startTurn: [TAPRAND(1)] });
support('wigglytuff', 'Wigglytuff', 'kanto', 'U', 'incoloro', '2', 5, '🎶', { name: 'Nana', startTurn: [TAPRAND(2)] }, { evo: 'jigglypuff' });
support('koffing', 'Koffing', 'kanto', 'C', 'oscuro', '1O', 3, '💨', { name: 'Gas Venenoso', endTurn: [DFACE(1)] });
support('weezing', 'Weezing', 'kanto', 'U', 'oscuro', '2O', 5, '☁️', { name: 'Niebla Tóxica', endTurn: [DFACE(1), DALL(1)] }, { evo: 'koffing' });
support('porygon', 'Porygon', 'kanto', 'U', 'incoloro', '3', 4, '🔷', { name: 'Conversión', energy: 'any' });
trainer('pocion', 'Poción', 'kanto', 'C', '1', '🧪', [GAIN(4)]);
trainer('pokeball', 'Poké Ball', 'kanto', 'C', '1', '🔴', [TUTOR(true)]);
trainer('bill', 'Bill', 'kanto', 'C', '2', '📟', [DRAW(2)]);
trainer('superpocion', 'Superpoción', 'kanto', 'U', '2', '🧴', [BUF(0, 4), GAIN(3)]);
trainer('ultraball', 'Ultra Ball', 'kanto', 'U', '2', '🟡', [TUTOR(false)]);
trainer('revivir', 'Revivir', 'kanto', 'U', '2', '💎', [REVIVE()]);
trainer('profesorOak', 'Profesor Oak', 'kanto', 'U', '3', '👴', [DRAW(3)]);
trainer('carameloRaro', 'Caramelo Raro', 'kanto', 'R', '1', '🍬', [CNT(2, 2)]);
trainer('teamRocket', 'Golpe del Team Rocket', 'kanto', 'R', '3', '🚀', [DISC(2)]);

/* ===================== SET JOHTO ===================== */
poke('cyndaquil', 'Cyndaquil', 'johto', 'C', 'fuego', '1F', 2, 1, '🦔');
poke('quilava', 'Quilava', 'johto', 'U', 'fuego', '2F', 3, 2, '🦡', { evo: 'cyndaquil', kw: ['prisa'] });
poke('typhlosion', 'Typhlosion', 'johto', 'RH', 'fuego', '3FF', 5, 5, '🌋', { evo: 'quilava', enter: [DALL(2)] });
poke('slugma', 'Slugma', 'johto', 'C', 'fuego', '1F', 1, 3, '🐌');
poke('magcargo', 'Magcargo', 'johto', 'U', 'fuego', '2F', 2, 6, '🐌', { evo: 'slugma', kw: ['vigilancia'] });
poke('entei', 'Entei', 'johto', 'UR', 'fuego', '3FF', 5, 4, '🦁', { kw: ['prisa', 'arrollar'] });
poke('hoOh', 'Ho-Oh', 'johto', 'SR', 'fuego', '4FF', 6, 6, '🦚', { kw: ['volar'], enter: [REVIVE()] });
move('fuegoSagrado', 'Fuego Sagrado', 'johto', 'R', 'fuego', '2FF', '🔥', [D(4, 'enemyCreature'), DFACE(2)]);

poke('totodile', 'Totodile', 'johto', 'C', 'agua', '1A', 2, 2, '🐊');
poke('croconaw', 'Croconaw', 'johto', 'U', 'agua', '2A', 3, 3, '🐊', { evo: 'totodile' });
poke('feraligatr', 'Feraligatr', 'johto', 'RH', 'agua', '3AA', 6, 5, '🐊', { evo: 'croconaw', kw: ['arrollar'] });
poke('marill', 'Marill', 'johto', 'C', 'agua', '1A', 1, 3, '🔵');
poke('azumarill', 'Azumarill', 'johto', 'U', 'agua', '2A', 3, 4, '🐰', { evo: 'marill', enter: [GAIN(2)] });
poke('suicune', 'Suicune', 'johto', 'UR', 'agua', '3AA', 4, 5, '🐆', { kw: ['vigilancia'], enter: [FRZ()] });
poke('lugia', 'Lugia', 'johto', 'SR', 'agua', '4AA', 6, 7, '🕊️', { kw: ['volar'], enter: [BNC()] });
move('remolino', 'Remolino', 'johto', 'U', 'agua', '1A', '🌀', [BNC('anyCreature')]);

poke('chikorita', 'Chikorita', 'johto', 'C', 'planta', '1P', 1, 3, '🍃');
poke('bayleef', 'Bayleef', 'johto', 'U', 'planta', '2P', 2, 4, '🌿', { evo: 'chikorita', enter: [GAIN(2)] });
poke('meganium', 'Meganium', 'johto', 'RH', 'planta', '3PP', 4, 6, '🌻', { evo: 'bayleef', enter: [CNTALL(1, 1)] });
poke('hoppip', 'Hoppip', 'johto', 'C', 'planta', 'P', 1, 1, '🌼', { kw: ['volar'] });
poke('skiploom', 'Skiploom', 'johto', 'C', 'planta', '1P', 2, 2, '🌼', { evo: 'hoppip', kw: ['volar'] });
poke('jumpluff', 'Jumpluff', 'johto', 'U', 'planta', '1P', 3, 3, '☁️', { evo: 'skiploom', kw: ['volar'] });
poke('heracross', 'Heracross', 'johto', 'R', 'planta', '3P', 5, 3, '🪲', { kw: ['arrollar'] });
poke('scizor', 'Scizor', 'johto', 'RH', 'planta', '2P', 5, 4, '✂️', { evo: 'scyther', kw: ['primerGolpe'] });
poke('celebi', 'Celebi', 'johto', 'SR', 'planta', '2PP', 3, 3, '🧚', { enter: [DRAW(2), GAIN(3)] });
move('gigadrenado', 'Gigadrenado', 'johto', 'U', 'planta', '2P', '🌱', [DR(3)]);

poke('mareep', 'Mareep', 'johto', 'C', 'electrico', '1E', 1, 2, '🐑');
poke('flaaffy', 'Flaaffy', 'johto', 'U', 'electrico', '2E', 2, 3, '🐑', { evo: 'mareep' });
poke('ampharos', 'Ampharos', 'johto', 'RH', 'electrico', '3E', 4, 5, '💡', { evo: 'flaaffy', enter: [D(3)] });
poke('elekid', 'Elekid', 'johto', 'C', 'electrico', '1E', 2, 1, '🔌', { kw: ['prisa'] });
poke('pichu', 'Pichu', 'johto', 'C', 'electrico', 'E', 1, 1, '🐁', { kw: ['prisa'] });
poke('raikou', 'Raikou', 'johto', 'UR', 'electrico', '3EE', 5, 3, '🐅', { kw: ['prisa', 'primerGolpe'] });
poke('pikachuBrillante', 'Pikachu Brillante', 'johto', 'SR', 'electrico', '1E', 3, 2, '🐭', { shiny: true, kw: ['prisa'], enter: [D(2)] });
move('chispa', 'Chispa', 'johto', 'C', 'electrico', 'E', '✨', [D(1), DRAW(1)]);
move('electrocanon', 'Electrocañón', 'johto', 'R', 'electrico', '3EE', '💥', [D(5, 'enemyCreature'), DFACE(1)]);

poke('natu', 'Natu', 'johto', 'C', 'psiquico', '1S', 1, 1, '🐤', { kw: ['volar'] });
poke('xatu', 'Xatu', 'johto', 'U', 'psiquico', '2S', 3, 3, '🦜', { evo: 'natu', kw: ['volar'], enter: [DRAW(1)] });
poke('espeon', 'Espeon', 'johto', 'R', 'psiquico', '2S', 4, 3, '🌞', { evo: 'eevee', enter: [DRAW(1)] });
poke('wobbuffet', 'Wobbuffet', 'johto', 'U', 'psiquico', '3S', 1, 6, '🟦', { kw: ['alcance'] });
poke('misdreavus', 'Misdreavus', 'johto', 'C', 'psiquico', '2S', 2, 2, '👻', { kw: ['volar'] });
poke('girafarig', 'Girafarig', 'johto', 'C', 'psiquico', '2S', 2, 3, '🦒');

poke('tyrogue', 'Tyrogue', 'johto', 'C', 'lucha', '1L', 1, 2, '🥋');
poke('hitmontop', 'Hitmontop', 'johto', 'U', 'lucha', '2L', 3, 3, '🤸', { evo: 'tyrogue', kw: ['primerGolpe'] });
poke('phanpy', 'Phanpy', 'johto', 'C', 'lucha', '1L', 2, 2, '🐘');
poke('donphan', 'Donphan', 'johto', 'R', 'lucha', '3L', 5, 4, '🐘', { evo: 'phanpy', kw: ['arrollar'] });
poke('sudowoodo', 'Sudowoodo', 'johto', 'U', 'lucha', '2L', 2, 5, '🌳');
move('romperrocas', 'Romperrocas', 'johto', 'C', 'lucha', '1L', '🪨', [D(3, 'enemyCreature')]);

poke('houndour', 'Houndour', 'johto', 'C', 'oscuro', '1O', 2, 1, '🐕');
poke('houndoom', 'Houndoom', 'johto', 'R', 'oscuro', '2O', 4, 3, '🐺', { evo: 'houndour', kw: ['prisa'], enter: [DALL(1)] });
poke('murkrow', 'Murkrow', 'johto', 'C', 'oscuro', '1O', 2, 1, '🎩', { kw: ['volar'] });
poke('sneasel', 'Sneasel', 'johto', 'U', 'oscuro', '2O', 3, 2, '🦝', { kw: ['primerGolpe'] });
poke('umbreon', 'Umbreon', 'johto', 'R', 'oscuro', '2O', 3, 5, '🌙', { evo: 'eevee', kw: ['drenaje'] });
poke('larvitar', 'Larvitar', 'johto', 'C', 'oscuro', '1O', 2, 2, '🦖');
poke('pupitar', 'Pupitar', 'johto', 'U', 'oscuro', '2O', 3, 4, '🪨', { evo: 'larvitar' });
poke('tyranitar', 'Tyranitar', 'johto', 'RH', 'oscuro', '3OO', 7, 6, '🦖', { evo: 'pupitar', kw: ['arrollar'], enter: [DALL(1)] });
poke('tyranitarEx', 'Tyranitar EX', 'johto', 'UR', 'oscuro', '5OO', 8, 8, '🦖', { ex: true, kw: ['arrollar'] });
move('persecucion', 'Persecución', 'johto', 'C', 'oscuro', 'O', '🏃', [D(2, 'enemyCreature')]);
move('triturar', 'Triturar', 'johto', 'U', 'oscuro', '1O', '🦷', [D(3, 'enemyCreature')]);

poke('sentret', 'Sentret', 'johto', 'C', 'incoloro', '1', 1, 1, '🐿️');
poke('furret', 'Furret', 'johto', 'U', 'incoloro', '1', 3, 2, '🦦', { evo: 'sentret', kw: ['prisa'] });
poke('hoothoot', 'Hoothoot', 'johto', 'C', 'incoloro', '2', 1, 3, '🦉', { kw: ['volar'] });
poke('noctowl', 'Noctowl', 'johto', 'U', 'incoloro', '2', 3, 3, '🦉', { evo: 'hoothoot', kw: ['volar'] });
support('togepi', 'Togepi', 'johto', 'U', 'incoloro', '1', 2, '🥚', { name: 'Dicha', endTurn: [GAIN(1)] });
poke('togetic', 'Togetic', 'johto', 'R', 'incoloro', '2', 2, 3, '👼', { evo: 'togepi', kw: ['volar'], enter: [GAIN(3)] });
poke('miltank', 'Miltank', 'johto', 'R', 'incoloro', '3', 2, 5, '🐄', { enter: [GAIN(4)] });
// Pokémon de apoyo de Johto
support('bellossom', 'Bellossom', 'johto', 'R', 'planta', '2P', 5, '🌺', { name: 'Danza Floral', aura: { side: 'own', atk: 1, def: 0 } }, { evo: 'gloom' });
support('sunkern', 'Sunkern', 'johto', 'C', 'planta', 'P', 2, '🌻', { name: 'Fotosíntesis', energy: 'planta' });
support('shuckle', 'Shuckle', 'johto', 'R', 'lucha', '2L', 7, '🐞', { name: 'Caparazón', aura: { side: 'own', atk: 0, def: 2 } });
support('slowking', 'Slowking', 'johto', 'R', 'psiquico', '3S', 6, '👑', { name: 'Sabiduría', startTurn: [DRAW(1)] }, { evo: 'slowpoke' });
support('blissey', 'Blissey', 'johto', 'RH', 'incoloro', '3', 9, '💖', { name: 'Curación Natural', endTurn: [GAIN(3)] }, { evo: 'chansey' });
trainer('bayas', 'Bayas', 'johto', 'C', '1', '🍓', [GAIN(3)]);
trainer('superball', 'Super Ball', 'johto', 'C', '1', '🔵', [TUTOR(true)]);
trainer('profesorElm', 'Profesor Elm', 'johto', 'U', '2', '👨‍🔬', [DRAW(2)]);

/* ===================== ENERGÍAS BÁSICAS ===================== */
for (const t of COLOR_TYPES) {
  addCard({ id: 'energia-' + t, name: 'Energía ' + TYPES[t].name, set: 'basico', rarity: null, kind: 'energia', type: t, cost: { generic: 0 }, costStr: '', art: TYPES[t].icon });
}

const TARGET_TEXT = {
  enemyAny: 'un Pokémon rival o al entrenador rival',
  enemyCreature: 'un Pokémon rival',
  ownCreature: 'un Pokémon tuyo',
  anyCreature: 'un Pokémon (tuyo o rival)',
};

function bonusText(atk, def) {
  const parts = [];
  if (atk) parts.push(`${atk > 0 ? '+' : '−'}${Math.abs(atk)} ⚔️ATK`);
  if (def) parts.push(`${def > 0 ? '+' : '−'}${Math.abs(def)} ❤️PS`);
  return parts.join(' y ');
}

function describeEffect(e) {
  const T = TARGET_TEXT[e.target];
  const n = `<b>${e.n}</b>`;
  switch (e.do) {
    case 'damage': return `Inflige ${n} de daño a ${T}.`;
    case 'drain': return `Inflige ${n} de daño a ${T} y recuperas ${n} PV.`;
    case 'destroy': return `Derrota a ${T}${e.maxDef ? ` que tenga <b>${e.maxDef}</b> ❤️PS o menos` : ''}.`;
    case 'freeze': return `Congela ❄️ a ${T}: no podrá atacar ni devolver el golpe hasta después de su próximo turno.`;
    case 'tap': return `Duerme 💤 a ${T}: no podrá devolver el golpe este turno.`;
    case 'bounce': return `Devuelve ${T} a la mano de su entrenador.`;
    case 'buff': return `${cap(T)} gana ${bonusText(e.atk, e.def)} este turno.`;
    case 'counters': return `${cap(T)} gana ${bonusText(e.atk, e.def)} para siempre.`;
    case 'draw': return `Roba ${n} carta${e.n > 1 ? 's' : ''}.`;
    case 'gain': return `Recuperas ${n} PV.`;
    case 'discardOpp': return `El rival descarta ${n} carta${e.n > 1 ? 's' : ''} al azar.`;
    case 'tutor': return `Busca en tu mazo un Pokémon ${e.basic ? 'Básico ' : ''}al azar y ponlo en tu mano.`;
    case 'revive': return 'Recupera en tu mano un Pokémon al azar de tus descartes.';
    case 'damageEnemies': return `Inflige ${n} de daño a cada Pokémon rival.`;
    case 'damageGround': return `Inflige ${n} de daño a cada Pokémon sin Volar, también a los tuyos.`;
    case 'damageEnemyPlayer': return `Inflige ${n} de daño al entrenador rival.`;
    case 'tapEnemies': return 'Duerme 💤 a todos los Pokémon rivales: no podrán devolver el golpe este turno.';
    case 'tapRandomEnemy': return `Duerme 💤 a ${e.n > 1 ? n + ' Pokémon rivales' : 'un Pokémon rival'} al azar: no podrá${e.n > 1 ? 'n' : ''} devolver el golpe este turno.`;
    case 'buffAll': return `Tus Pokémon ganan ${bonusText(e.atk, e.def)} este turno.`;
    case 'countersAll': return `Tus Pokémon ganan ${bonusText(e.atk, e.def)} para siempre.`;
  }
  return '';
}
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

function describePassive(p) {
  const parts = [];
  if (p.aura) {
    const a = p.aura, bonus = bonusText(a.atk, a.def);
    if (a.side === 'enemy') parts.push(`Los Pokémon rivales tienen ${bonus}.`);
    else parts.push(`Tus otros Pokémon${a.type ? ` de tipo ${TYPES[a.type].name}` : ''} tienen ${bonus}.`);
  }
  if (p.startTurn) parts.push('Al empezar tu turno: ' + p.startTurn.map(describeEffect).join(' '));
  if (p.endTurn) parts.push('Al terminar tu turno: ' + p.endTurn.map(describeEffect).join(' '));
  if (p.energy) parts.push(`Sirve como 1 Energía ${p.energy === 'any' ? 'de cualquier tipo' : 'de ' + TYPES[p.energy].name} para pagar cartas (se duerme 💤 al usarlo).`);
  return parts.join(' ');
}

const ab = (tag, txt, cls = '') => `<div class="ab ${cls}"><span class="ab-tag">${tag}</span> ${txt}</div>`;

function describeCard(c) {
  if (c.kind === 'energia') return ab('⚡ Energía', `Paga 1 de coste de tipo ${TYPES[c.type].name} o cualquier coste numérico. Juega 1 por turno.`);
  if (c.kind !== 'pokemon') return ab('✨ Efecto', c.effects.map(describeEffect).join(' '));
  const parts = [];
  if (c.passive) parts.push(ab(`♾️ ${c.passive.name}`, describePassive(c.passive), 'passive'));
  if (c.enter) parts.push(ab(c.evo ? '▶ Al evolucionar' : '▶ Al jugarlo', c.enter.map(describeEffect).join(' ')));
  if (c.death) parts.push(ab('💀 Al ser derrotado', c.death.map(describeEffect).join(' ')));
  if (c.support) parts.push(ab('🛡️ Apoyo', 'No ataca, pero puede aguantar golpes en la casilla de ataque.', 'support'));
  if (c.ex) parts.push(ab('EX', 'Si es derrotado, su entrenador pierde 3 PV.', 'ex'));
  return parts.join('');
}

function kindLabel(c) {
  if (c.kind === 'pokemon') {
    const st = ['Básico', 'Fase 1', 'Fase 2'][c.stage] || 'Fase ' + c.stage;
    return `Pokémon ${c.ex ? 'EX' : st}${c.support ? ' · Apoyo' : ''}`;
  }
  if (c.kind === 'movimiento') return 'Movimiento (MT)';
  if (c.kind === 'entrenador') return 'Entrenador';
  return 'Energía básica';
}

function collectibleCards() {
  return CARD_LIST.filter(c => c.kind !== 'energia');
}

/* ===================== Mazos iniciales ===================== */
const STARTERS = {
  fuego: {
    name: 'Mazo Llama Inicial', mascot: 'charmander', energy: { fuego: 16 },
    cards: { charmander: 3, charmeleon: 2, charizard: 1, vulpix: 2, growlithe: 2, ponyta: 2, rapidash: 1, ascuas: 2, lanzallamas: 1, pidgey: 2, pidgeotto: 1, rattata: 2, raticate: 1, jigglypuff: 1, pocion: 1 },
  },
  agua: {
    name: 'Mazo Marea Inicial', mascot: 'squirtle', energy: { agua: 16 },
    cards: { squirtle: 3, wartortle: 2, blastoise: 1, psyduck: 2, golduck: 1, staryu: 2, starmie: 1, pistolaAgua: 2, rayoHielo: 1, pidgey: 2, pidgeotto: 1, rattata: 2, raticate: 1, jigglypuff: 1, pocion: 1, pokeball: 1 },
  },
  planta: {
    name: 'Mazo Bosque Inicial', mascot: 'bulbasaur', energy: { planta: 16 },
    cards: { bulbasaur: 3, ivysaur: 2, venusaur: 1, oddish: 2, gloom: 1, caterpie: 2, metapod: 1, butterfree: 1, drenadoras: 2, crecimiento: 1, pidgey: 2, pidgeotto: 1, rattata: 2, raticate: 1, jigglypuff: 1, pocion: 1 },
  },
};

/* ===================== Sobres ===================== */
const PACKS = {
  kanto: {
    name: 'Sobre Kanto', cost: 100, set: 'kanto', art: '🐉', img: artworkUrl(6), colors: ['#e8553e', '#f2c230'],
    desc: '10 cartas del set Kanto: 6 comunes, 3 poco comunes y 1 rara o superior.',
    slots: [['C', 6], ['U', 3], [{ R: 70, RH: 21, UR: 7, SR: 2 }, 1]],
  },
  johto: {
    name: 'Sobre Johto', cost: 100, set: 'johto', art: '🦚', img: artworkUrl(250), colors: ['#3d8fe0', '#a55fc9'],
    desc: '10 cartas del set Johto: 6 comunes, 3 poco comunes y 1 rara o superior.',
    slots: [['C', 6], ['U', 3], [{ R: 70, RH: 21, UR: 7, SR: 2 }, 1]],
  },
  premium: {
    name: 'Sobre Premium', cost: 300, set: null, art: '🌟', img: artworkUrl(151), colors: ['#d4af37', '#7b2ff7'],
    desc: '10 cartas de cualquier set: 2 raras garantizadas y 1 Rara Holo o superior.',
    slots: [['C', 4], ['U', 3], ['R', 2], [{ RH: 65, UR: 28, SR: 7 }, 1]],
  },
};


/* ===================== Post-proceso ===================== */
(function finalizeCards() {
  const counters = {};
  for (const c of CARD_LIST) {
    if (c.kind !== 'energia') {
      counters[c.set] = (counters[c.set] || 0) + 1;
      c.number = counters[c.set];
    }
  }
  const stageOf = c => (c.evo ? stageOf(CARDS[c.evo]) + 1 : 0);
  for (const c of CARD_LIST) {
    if (c.kind === 'pokemon') c.stage = stageOf(c);
    c.text = describeCard(c);
    if (c.kind === 'pokemon' && DEX[c.id]) c.img = artworkUrl(DEX[c.id], c.shiny);
    else if (ITEM_SPRITES[c.id]) { c.img = SPRITE_BASE + 'items/' + ITEM_SPRITES[c.id] + '.png'; c.imgItem = true; }
  }
  for (const c of CARD_LIST) {
    if (c.kind !== 'energia') c.setTotal = counters[c.set];
  }
})();
