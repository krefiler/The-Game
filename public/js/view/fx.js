import { H, ITEMS } from '../config.js';
import { rnd } from '../core/math.js';
import { on } from '../core/events.js';
import { game } from '../model/state.js';
import { bc, rgb, fillCircle } from './pixels.js';
import { TC, UI } from './palette.js';

// Efeitos visuais criados a partir dos eventos do model: partículas, clarões de explosão,
// textos flutuantes e tremor de tela. Nada aqui altera as regras do jogo.
let parts = [], effects = [], texts = [];
export const fx = { shake: 0 };

const text = (x, y, s, c) => texts.push({ x, y, s, c, t: 0 });
function sparkle(x, y) {
  for (let i = 0; i < 16; i++) {
    const a = rnd(0, 6.28), v = rnd(.5, 2.5);
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: rnd(18, 32), c: i % 2 ? [126, 232, 224] : [240, 255, 255], g: 0 });
  }
}

on('match:start', () => { parts = []; effects = []; texts = []; fx.shake = 0; });

on('shot:launched', ({ x, y, vx, vy }) => {
  for (let i = 0; i < 6; i++) parts.push({ x, y, vx: vx * .2 + rnd(-1, 1), vy: vy * .2 + rnd(-1, 1), life: 0, max: rnd(10, 18), c: [255, 230, 160], g: 0 });
});

on('shot:exploded', ({ x, y, r, big }) => {
  effects.push({ x, y, r, t: 0 });
  fx.shake = Math.max(fx.shake, r / 5);
  const n = big ? 40 : 24;
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.28), v = rnd(1, big ? 5 : 3.5);
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 0, max: rnd(14, 30), c: [[255, 246, 210], [255, 214, 90], [255, 150, 60]][i % 3], g: .08 });
  }
  const dirt = [TC.grass, TC.dirtTop, TC.dirt, TC.speck];
  for (let i = 0; i < 18; i++) {
    const a = rnd(Math.PI * 1.1, Math.PI * 1.9), v = rnd(2, 5);
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: rnd(30, 50), c: dirt[i % 4], g: .22 });
  }
  for (let i = 0; i < 6; i++) parts.push({ x: x + rnd(-r / 2, r / 2), y: y + rnd(-r / 2, r / 3), vx: rnd(-.3, .3) + game.wind * .03, vy: rnd(-.8, -.3), life: 0, max: rnd(40, 60), c: [96, 74, 128], g: 0, smoke: rnd(3, 6) });
});

on('shot:drilled', ({ x, y }) => {
  for (let i = 0; i < 3; i++) parts.push({ x, y, vx: rnd(-1.5, 1.5), vy: rnd(-2, 0), life: 0, max: rnd(16, 26), c: [TC.dirt, TC.dirtTop, TC.speck][i], g: .2 });
});

on('water:splash', ({ x, big }) => {
  const n = big ? 26 : 14;
  for (let i = 0; i < n; i++) parts.push({ x: x + rnd(-6, 6), y: game.seaY, vx: rnd(-1.5, 1.5), vy: rnd(-5, -1.5) * (big ? 1.3 : 1), life: 0, max: rnd(20, 36), c: i % 2 ? [200, 220, 255] : [130, 140, 230], g: .22 });
});

on('player:hurt', ({ p, dmg, fall }) => text(p.x, p.y - 40, '-' + dmg, fall ? UI.pink : UI.yellow));
on('player:killed', ({ p }) => text(p.x, Math.min(p.y, game.seaY - 40) - 30, 'K.O.', '#ff7a8a'));
on('player:teleported', ({ from, to }) => { sparkle(from.x, from.y - 9); sparkle(to.x, to.y - 9); text(to.x, to.y - 44, 'Teleporte!', UI.teal); });
on('crate:dropped', ({ x }) => text(x, 90, 'Suprimentos!', UI.green));
on('crate:collected', ({ p, k }) => text(p.x, p.y - 44, '+1 ' + ITEMS[k], UI.green));
on('sea:rising', ({ first }) => text(500, 150, first ? 'MORTE SÚBITA: o mar vai subir!' : 'O mar subiu!', UI.teal));
on('turn:timeout', ({ p }) => text(p.x, p.y - 44, 'Tempo!', '#c8d4f0'));

export function updateFx() {
  fx.shake *= 0.86; if (fx.shake < 0.3) fx.shake = 0;
  for (const q of parts) { q.life++; q.vy += q.g; q.x += q.vx; q.y += q.vy; if (q.smoke) { q.vx *= .97; q.smoke += .04; } }
  parts = parts.filter(q => q.life < q.max && q.y < H + 20);
  effects.forEach(e => e.t++); effects = effects.filter(e => e.t < 16);
  texts.forEach(t => t.t++); texts = texts.filter(t => t.t < 70);
}

// clarões e partículas (no buffer de pixels)
export function drawEffects() {
  for (const e of effects) {
    const x = e.x / 2, y = e.y / 2, r = e.r / 2;
    if (e.t < 3) fillCircle(x, y, r * (0.55 + e.t * 0.15), '#fff6d8');
    else if (e.t < 8) { fillCircle(x, y, r * 0.95, '#ff9a46'); fillCircle(x, y, r * (0.7 - (e.t - 3) * 0.08), '#ffe070'); }
    else fillCircle(x, y, r * (0.8 - (e.t - 8) * 0.1), '#c8485a');
  }
  for (const q of parts) {
    const x = Math.round(q.x / 2), y = Math.round(q.y / 2);
    if (q.smoke) { bc.globalAlpha = 0.55 * (1 - q.life / q.max); fillCircle(x, y, q.smoke, rgb(q.c)); bc.globalAlpha = 1; }
    else { bc.fillStyle = rgb(q.c); bc.fillRect(x, y, 1, 1); }
  }
}

// brilho das explosões (modo 'lighter')
export function drawEffectGlow() {
  for (const e of effects) {
    const a = 1 - e.t / 16;
    fillCircle(e.x / 2, e.y / 2, e.r * 1.4, `rgba(255,150,80,${.22 * a})`);
    fillCircle(e.x / 2, e.y / 2, e.r * .8, `rgba(255,220,140,${.25 * a})`);
  }
}

// textos flutuantes (na tela, com a função de texto do HUD)
export function drawTexts(txt, ctx) {
  for (const t of texts) {
    ctx.globalAlpha = 1 - Math.max(0, t.t - 40) / 30;
    txt(t.s, Math.round(t.x / 2) * 2, Math.round((t.y - t.t * 0.5) / 2) * 2, 24, t.c, 'center');
    ctx.globalAlpha = 1;
  }
}
