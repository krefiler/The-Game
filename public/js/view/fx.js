import { H, WEAPONS, BODY_Y, HEAD_Y } from '../config.js';
import { rnd } from '../core/math.js';
import { on } from '../core/events.js';
import { game } from '../model/state.js';
import { surfaceY } from '../model/terrain.js';
import { bc, rgb, fillCircle } from './pixels.js';
import { TC, UI } from './palette.js';

// Efeitos visuais criados a partir dos eventos do model: partículas, clarões de explosão,
// textos flutuantes e tremor de tela. Nada aqui altera as regras do jogo.
let parts = [], effects = [], texts = [];
export const fx = { shake: 0, combo: null };   // combo = nome grande da última combinação {name, t}

// cores das partículas de cada elemento
const EL_COLORS = {
  fire: [[255, 246, 200], [255, 170, 60], [240, 80, 50]],
  ice: [[240, 252, 255], [170, 230, 255], [110, 180, 240]],
  shock: [[255, 255, 220], [255, 236, 110], [170, 200, 255]],
};
// texto, cor e altura (cada elemento numa altura, para não se sobreporem)
const STATUS_TEXT = { fire: ['Queimando!', '#ff9a46', 58], ice: ['Congelado!', '#9fe4ff', 74], shock: ['Eletrificado!', '#ffe46a', 90] };

// screen = posição na tela (não acompanha o mundo)
const text = (x, y, s, c, screen = false) => texts.push({ x, y, s, c, t: 0, screen });
function sparkle(x, y) {
  for (let i = 0; i < 16; i++) {
    const a = rnd(0, 6.28), v = rnd(.5, 2.5);
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: rnd(18, 32), c: i % 2 ? [126, 232, 224] : [240, 255, 255], g: 0 });
  }
}

on('match:start', () => { parts = []; effects = []; texts = []; fx.shake = 0; fx.combo = null; });

on('shot:launched', ({ x, y, vx, vy }) => {
  for (let i = 0; i < 6; i++) parts.push({ x, y, vx: vx * .2 + rnd(-1, 1), vy: vy * .2 + rnd(-1, 1), life: 0, max: rnd(10, 18), c: [255, 230, 160], g: 0 });
});

on('shot:exploded', ({ x, y, r, big, element }) => {
  effects.push({ x, y, r, t: 0, element });
  fx.shake = Math.max(fx.shake, r / 5);
  const n = big ? 40 : 24, cols = EL_COLORS[element] || [[255, 246, 210], [255, 214, 90], [255, 150, 60]];
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.28), v = rnd(1, big ? 5 : 3.5);
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 0, max: rnd(14, 30), c: cols[i % 3], g: .08 });
  }
  if (element === 'shock') for (let i = 0; i < 4; i++) bolt(x, y, rnd(0, 6.28), r * 1.3);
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

on('player:hurt', ({ p, dmg, fall }) => text(p.x, p.y - HEAD_Y - 18, '-' + dmg, fall ? UI.pink : UI.yellow));
on('player:killed', ({ p }) => text(p.x, Math.min(p.y, game.seaY - 40) - 30, 'K.O.', '#ff7a8a'));
on('player:teleported', ({ from, to }) => { sparkle(from.x, from.y - BODY_Y); sparkle(to.x, to.y - BODY_Y); text(to.x, to.y - HEAD_Y - 18, 'Teleporte!', UI.teal); });
on('crate:dropped', ({ x }) => text(x, Math.max(60, surfaceY(x) - 120), 'Suprimentos!', UI.green));
on('crate:collected', ({ p, weapon }) => text(p.x, p.y - HEAD_Y - 18, weapon ? '+1 ' + WEAPONS[weapon].name : 'caixa vazia', UI.green));
on('status:applied', ({ p, el }) => { const st = STATUS_TEXT[el]; if (st) text(p.x, p.y - HEAD_Y - st[2] + 18, st[0], st[1]); });
on('status:burnTick', ({ p }) => { for (let i = 0; i < 10; i++) parts.push({ x: p.x + rnd(-6, 6), y: p.y - rnd(0, HEAD_Y - 6), vx: rnd(-.4, .4), vy: rnd(-1.6, -.6), life: 0, max: rnd(18, 30), c: EL_COLORS.fire[i % 3], g: 0 }); });
on('combo', ({ p, name, key }) => {
  fx.combo = { name, key, t: 0 };
  fx.shake = Math.max(fx.shake, 5);
  const cols = key === 'melt' || key === 'overload' ? EL_COLORS.fire : key === 'thermal' ? EL_COLORS.ice : EL_COLORS.shock;
  for (let i = 0; i < 30; i++) { const a = rnd(0, 6.28), v = rnd(1.5, 4); parts.push({ x: p.x, y: p.y - BODY_Y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: rnd(20, 36), c: cols[i % 3], g: .05 }); }
});
on('ice:platform', ({ x, y }) => { for (let i = 0; i < 24; i++) parts.push({ x: x + rnd(-40, 40), y: y - rnd(0, 6), vx: rnd(-.6, .6), vy: rnd(-2, -.4), life: 0, max: rnd(20, 34), c: EL_COLORS.ice[i % 3], g: .08 }); text(x, y - 30, 'Plataforma de gelo!', '#9fe4ff'); });
on('ice:melted', ({ x0, y0, w }) => { for (let i = 0; i < 16; i++) parts.push({ x: x0 + rnd(0, w), y: y0, vx: rnd(-.5, .5), vy: rnd(-1.5, -.3), life: 0, max: rnd(16, 26), c: [200, 236, 255], g: .1 }); });

// raio: linha quebrada de pixels claros
function bolt(x, y, ang, len) {
  let px = x, py = y;
  for (let i = 0; i < len / 4; i++) {
    px += Math.cos(ang) * 4 + rnd(-3, 3); py += Math.sin(ang) * 4 + rnd(-3, 3);
    parts.push({ x: px, y: py, vx: 0, vy: 0, life: 0, max: rnd(6, 12), c: i % 2 ? [255, 255, 230] : [255, 236, 110], g: 0 });
  }
}
on('sea:rising', ({ first }) => text(500, 150, first ? 'MORTE SÚBITA: o mar vai subir!' : 'O mar subiu!', UI.teal, true));
on('turn:timeout', ({ p }) => text(p.x, p.y - HEAD_Y - 18, 'Tempo!', '#c8d4f0'));

export function updateFx() {
  fx.shake *= 0.86; if (fx.shake < 0.3) fx.shake = 0;
  for (const q of parts) { q.life++; q.vy += q.g; q.x += q.vx; q.y += q.vy; if (q.smoke) { q.vx *= .97; q.smoke += .04; } }
  parts = parts.filter(q => q.life < q.max && q.y < H + 20);
  effects.forEach(e => e.t++); effects = effects.filter(e => e.t < 16);
  texts.forEach(t => t.t++); texts = texts.filter(t => t.t < 70);
  if (fx.combo && ++fx.combo.t > 100) fx.combo = null;
}

// faíscas e cristais em volta dos jogadores com debuff (chamado pela view a cada frame)
export function statusParticles(p, t) {
  if (!p.alive) return;
  // rastro de partículas ao andar (visual do nível 10) e faíscas da aura elemental
  if (p.look.trail === 'sparkle' && p.moving && t % 3 === 0) parts.push({ x: p.x + rnd(-4, 4), y: p.y - rnd(0, 3), vx: rnd(-.3, .3), vy: rnd(-.8, -.2), life: 0, max: rnd(16, 26), c: [[255, 246, 200], [126, 232, 224], [255, 158, 192]][t % 3], g: 0 });
  const auraEl = { fire: 'fire', ice: 'ice', shock: 'shock' }[p.look.aura];
  if (auraEl && t % 9 === 0) parts.push({ x: p.x + rnd(-14, 14), y: p.y - rnd(2, HEAD_Y), vx: rnd(-.2, .2), vy: rnd(-.6, -.2), life: 0, max: rnd(14, 22), c: EL_COLORS[auraEl][t % 3], g: 0 });
  const s = p.status;
  if (s.burn && t % 4 === 0) parts.push({ x: p.x + rnd(-6, 6), y: p.y - rnd(2, HEAD_Y - 6), vx: rnd(-.3, .3), vy: rnd(-1.2, -.5), life: 0, max: rnd(12, 20), c: EL_COLORS.fire[t % 3], g: 0 });
  if (s.shock && t % 6 === 0) bolt(p.x + rnd(-10, 10), p.y - rnd(4, HEAD_Y - 4), rnd(0, 6.28), 10);
  if (s.frozen && t % 10 === 0) parts.push({ x: p.x + rnd(-10, 10), y: p.y - rnd(0, HEAD_Y), vx: 0, vy: .2, life: 0, max: 24, c: [230, 250, 255], g: 0 });
}

// clarões e partículas (no buffer de pixels)
export function drawEffects() {
  for (const e of effects) {
    const x = e.x / 2, y = e.y / 2, r = e.r / 2;
    // gelo e raio têm clarão frio; fogo e o resto, quente
    const [mid, core, end] = e.element === 'ice' ? ['#7fc8f0', '#e6faff', '#4a78c0'] : e.element === 'shock' ? ['#ffe46a', '#ffffff', '#8a8ae0'] : ['#ff9a46', '#ffe070', '#c8485a'];
    if (e.t < 3) fillCircle(x, y, r * (0.55 + e.t * 0.15), '#fff6d8');
    else if (e.t < 8) { fillCircle(x, y, r * 0.95, mid); fillCircle(x, y, r * (0.7 - (e.t - 3) * 0.08), core); }
    else fillCircle(x, y, r * (0.8 - (e.t - 8) * 0.1), end);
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
// ox, oy = canto da câmera no mundo (textos de tela ignoram)
export function drawTexts(txt, ctx, ox = 0, oy = 0) {
  for (const t of texts) {
    const dx = t.screen ? 0 : ox, dy = t.screen ? 0 : oy;
    ctx.globalAlpha = 1 - Math.max(0, t.t - 40) / 30;
    txt(t.s, Math.round((t.x - dx) / 2) * 2, Math.round((t.y - dy - t.t * 0.5) / 2) * 2, 24, t.c, 'center');
    ctx.globalAlpha = 1;
  }
}
