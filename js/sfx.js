'use strict';
/* =========================================================
   Efectos de sonido sintetizados con Web Audio (sin archivos).
   Sfx.play('nombre') · Sfx.toggle() · se guarda la preferencia.
   ========================================================= */

const Sfx = (() => {
  const KEY = 'duelo-entrenadores-sfx';
  let enabled = localStorage.getItem(KEY) !== 'off';
  let ctx = null, master = null, noiseBuf = null;

  function init() {
    if (ctx) return ctx.state === 'suspended' ? (ctx.resume(), ctx) : ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.45;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
    // ruido blanco reutilizable para golpes, roces y desgarros
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }
  // el navegador solo permite audio tras un gesto del usuario
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { if (enabled) init(); }, { capture: true, passive: true }));

  // Tono con envolvente. f puede ser [inicio, fin] para un barrido.
  function tone(f, { t = 0, dur = 0.15, type = 'sine', vol = 0.3, attack = 0.005 } = {}) {
    const now = ctx.currentTime + t;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    const [f0, f1] = Array.isArray(f) ? f : [f, f];
    o.frequency.setValueAtTime(f0, now);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(vol, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g).connect(master);
    o.start(now); o.stop(now + dur + 0.05);
  }
  // Ruido filtrado (roce de carta, golpe, desgarro)
  function noise({ t = 0, dur = 0.2, vol = 0.3, type = 'bandpass', freq = [1200, 1200], q = 1, attack = 0.005 } = {}) {
    const now = ctx.currentTime + t;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(freq[0], now);
    fl.frequency.exponentialRampToValueAtTime(freq[1], now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(vol, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(fl).connect(g).connect(master);
    src.start(now, Math.random() * 0.5); src.stop(now + dur + 0.05);
  }
  const notes = (list, opts) => list.forEach((f, i) => tone(f, { ...opts, t: (opts.t || 0) + i * (opts.step || 0.08) }));

  const SOUNDS = {
    click: () => tone(1400, { dur: 0.04, type: 'triangle', vol: 0.12 }),
    draw: () => noise({ dur: 0.16, vol: 0.18, freq: [2500, 5000], q: 0.8 }),
    card: () => { noise({ dur: 0.18, vol: 0.28, freq: [900, 3500], q: 0.7 }); tone([180, 90], { t: 0.12, dur: 0.12, vol: 0.35 }); },
    energy: () => notes([880, 1320], { dur: 0.22, type: 'sine', vol: 0.2, step: 0.07 }),
    spell: () => { noise({ dur: 0.35, vol: 0.15, freq: [600, 4000], q: 2 }); notes([660, 990, 1320], { dur: 0.2, type: 'triangle', vol: 0.14, step: 0.06 }); },
    evolve: () => { tone([300, 1200], { dur: 0.6, type: 'sawtooth', vol: 0.08 }); notes([523, 659, 784, 1047], { t: 0.45, dur: 0.3, type: 'triangle', vol: 0.18, step: 0.08 }); },
    promote: () => noise({ dur: 0.25, vol: 0.2, freq: [500, 3000], q: 1.2 }),
    attack: () => noise({ dur: 0.3, vol: 0.3, freq: [400, 2400], q: 1.5 }),
    hit: () => { noise({ dur: 0.18, vol: 0.5, type: 'lowpass', freq: [2500, 300] }); tone([200, 55], { dur: 0.22, vol: 0.5 }); },
    pdmg: () => { tone([140, 45], { dur: 0.4, type: 'square', vol: 0.18 }); noise({ dur: 0.3, vol: 0.35, type: 'lowpass', freq: [1500, 200] }); },
    ko: () => { tone([420, 60], { dur: 0.7, type: 'sawtooth', vol: 0.16 }); noise({ t: 0.05, dur: 0.6, vol: 0.4, type: 'lowpass', freq: [3000, 100] }); },
    heal: () => notes([523, 659, 784], { dur: 0.25, type: 'sine', vol: 0.18, step: 0.07 }),
    buff: () => tone([400, 900], { dur: 0.25, type: 'triangle', vol: 0.16 }),
    freeze: () => notes([2093, 2637, 2349, 3136], { dur: 0.18, type: 'sine', vol: 0.09, step: 0.05 }),
    sleep: () => tone([500, 250], { dur: 0.5, type: 'sine', vol: 0.12 }),
    passive: () => notes([784, 1175], { dur: 0.2, type: 'sine', vol: 0.1, step: 0.06 }),
    turn: () => notes([659, 988], { dur: 0.35, type: 'triangle', vol: 0.16, step: 0.12 }),
    foeTurn: () => notes([494, 370], { dur: 0.35, type: 'triangle', vol: 0.14, step: 0.12 }),
    coinSpin: () => { for (let i = 0; i < 8; i++) tone(2600 + (i % 2) * 500, { t: i * 0.11, dur: 0.06, type: 'triangle', vol: 0.06 }); },
    coinLand: () => { tone(3200, { dur: 0.5, type: 'sine', vol: 0.14 }); tone(4300, { dur: 0.35, type: 'sine', vol: 0.08 }); tone([200, 120], { dur: 0.08, vol: 0.25 }); },
    shake: () => noise({ dur: 0.12, vol: 0.12, freq: [1500, 2500], q: 1 }),
    charge: () => { tone([150, 700], { dur: 0.7, type: 'sawtooth', vol: 0.06 }); noise({ dur: 0.7, vol: 0.12, freq: [400, 3000], q: 3, attack: 0.5 }); },
    tear: () => { noise({ dur: 0.45, vol: 0.45, type: 'highpass', freq: [800, 4000], q: 0.5 }); tone([90, 50], { t: 0.3, dur: 0.3, vol: 0.4 }); },
    deal: () => noise({ dur: 0.08, vol: 0.12, freq: [3000, 6000], q: 1 }),
    flip: () => { noise({ dur: 0.1, vol: 0.18, freq: [2000, 5000], q: 1 }); tone(900, { t: 0.05, dur: 0.05, type: 'triangle', vol: 0.06 }); },
    rare: () => notes([784, 988, 1175, 1568], { dur: 0.35, type: 'triangle', vol: 0.16, step: 0.06 }),
    epic: () => {
      notes([523, 659, 784, 1047, 1319, 1568, 2093], { dur: 0.5, type: 'triangle', vol: 0.16, step: 0.06 });
      notes([2637, 3136, 3520], { t: 0.5, dur: 0.6, type: 'sine', vol: 0.08, step: 0.09 });
      noise({ dur: 1.2, vol: 0.08, freq: [6000, 9000], q: 0.5, attack: 0.3 });
    },
    win: () => notes([523, 659, 784, 1047, 784, 1047, 1319], { dur: 0.3, type: 'triangle', vol: 0.18, step: 0.12 }),
    lose: () => notes([392, 349, 311, 262], { dur: 0.45, type: 'triangle', vol: 0.16, step: 0.22 }),
    reward: () => notes([1047, 1319, 1568, 2093], { dur: 0.2, type: 'sine', vol: 0.12, step: 0.05 }),
  };

  // evita que muchos efectos iguales a la vez saturen (p. ej. varios golpes en el mismo instante)
  const last = {};
  function play(name) {
    if (!enabled || !SOUNDS[name]) return;
    if (!init() || !ctx) return;
    const now = performance.now();
    if (last[name] && now - last[name] < 40) return;
    last[name] = now;
    try { SOUNDS[name](); } catch (e) { /* el audio nunca debe romper el juego */ }
  }

  function updateButton() {
    const b = document.getElementById('sound-toggle');
    if (!b) return;
    b.innerHTML = icon(enabled ? 'volume' : 'volumeOff');
    b.setAttribute('aria-pressed', String(enabled));
    b.setAttribute('aria-label', enabled ? 'Silenciar sonido' : 'Activar sonido');
  }
  function toggle() {
    enabled = !enabled;
    localStorage.setItem(KEY, enabled ? 'on' : 'off');
    updateButton();
    if (enabled) play('click');
    if (typeof toast === 'function') toast(enabled ? 'Sonido activado' : 'Sonido desactivado');
  }
  return { play, toggle, updateButton, get enabled() { return enabled; } };
})();
