import { MAPS, W, H, setWorldSize } from '../config.js';
import { clamp } from '../core/math.js';
import { clearTerrain, fillGround, fillIsland, finishTerrain, surfaceY } from './terrain.js';

/* Mapas: cada partida sorteia um formato de MAPS (config.js) com o gerador da partida (game.rng).
   Como tudo sai da semente, no online as duas máquinas montam o mesmo mapa.
   Cada formato desenha o chão (altura por coluna) e as ilhas flutuantes, e diz onde cada time nasce
   (spawn = faixa da largura do mapa, de 0 a 1). O terreno sempre vai até o fundo, abaixo do mar. */

// soma de senoides com fases sorteadas; parts = [[frequência, amplitude], ...]
function waves(rng, parts) {
  const ph = parts.map(() => rng(0, 6.28));
  return x => parts.reduce((s, [f, a], i) => s + Math.sin(x * f + ph[i]) * a, 0);
}
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

const SHAPES = {
  // colinas onduladas com ilhas flutuantes no meio
  hills(rng, sea) {
    const n = waves(rng, [[0.0063, 70], [0.017, 28], [0.045, 7]]);
    fillGround(x => sea - 130 + n(x));
    for (const u of [0.3, 0.5, 0.7]) fillIsland(W * u + rng(-60, 60), sea - rng(260, 330), rng(50, 90), rng(12, 18));
    return [[0.12, 0.3], [0.7, 0.88]];
  },
  // quatro ilhas de topo plano separadas por canais de mar
  archipelago(rng, sea) {
    const isl = [0.08, 0.36, 0.64, 0.92].map(u => ({ c: W * u + rng(-40, 40), hw: rng(160, 230), h: rng(110, 190) }));
    const n = waves(rng, [[0.02, 14], [0.05, 5]]);
    fillGround(x => {
      let top = sea + 50;
      for (const i of isl) {
        const d = Math.abs(x - i.c) / i.hw;
        if (d < 1) top = Math.min(top, sea + 50 - (i.h + 50) * smooth((1 - d) * 1.6));
      }
      return top + n(x);
    });
    for (const u of [0.22, 0.5, 0.78]) fillIsland(W * u + rng(-40, 40), sea - rng(230, 300), rng(50, 80), rng(11, 15));
    return [[0.18, 0.38], [0.62, 0.82]];
  },
  // dois platôs altos e um vale alagado no meio, com uma ponte de pedra flutuando
  canyon(rng, sea) {
    const yl = sea - rng(300, 360), yr = sea - rng(300, 360), floor = sea + 40;
    const n = waves(rng, [[0.013, 18], [0.04, 6]]);
    fillGround(x => {
      const u = x / W, left = 1 - smooth((u - 0.26) / 0.12), right = smooth((u - 0.62) / 0.12);
      const k = Math.max(left, right), top = left > right ? yl : yr;
      return floor + (top - floor) * k + n(x) * (0.4 + 0.6 * k);
    });
    fillIsland(W * 0.5 + rng(-40, 40), sea - rng(200, 250), rng(90, 130), 16);
    for (const u of [0.42, 0.58]) fillIsland(W * u + rng(-20, 20), sea - rng(330, 390), rng(40, 55), 10);
    return [[0.08, 0.24], [0.76, 0.92]];
  },
  // uma montanha enorme no meio: obriga a atirar por cima
  peak(rng, sea) {
    const c = W * 0.5 + rng(-80, 80), s = W * rng(0.09, 0.12), base = sea - 110, top = rng(H * 0.2, H * 0.3);
    const n = waves(rng, [[0.011, 30], [0.033, 10], [0.07, 4]]);
    fillGround(x => base - (base - top) * Math.exp(-(((x - c) / s) ** 2)) + n(x));
    for (const u of [0.25, 0.75]) fillIsland(W * u + rng(-50, 50), sea - rng(300, 360), rng(55, 85), rng(12, 16));
    return [[0.15, 0.3], [0.7, 0.85]];
  },
  // terra baixa com lagoas e muitas ilhas flutuantes em alturas diferentes
  skies(rng, sea) {
    const n = waves(rng, [[0.007, 50], [0.021, 18], [0.05, 5]]);
    fillGround(x => sea - 70 + n(x));
    for (let i = 0; i < 7; i++) fillIsland(W * (0.12 + i * 0.127) + rng(-40, 40), sea - rng(230, 420), rng(60, 110), rng(12, 18));
    return [[0.15, 0.3], [0.7, 0.85]];
  },
};

// sorteia o mapa e ajusta o tamanho do mundo (id força um mapa específico, para testes)
export function chooseMap(rng, id) {
  const m = MAPS.find(x => x.id === id) || MAPS[Math.floor(rng(0, MAPS.length)) % MAPS.length];
  setWorldSize(m.w, m.h);
  return m;
}

// monta o terreno do mapa e devolve as faixas de nascimento de cada time
export function buildMap(rng, map, sea) {
  clearTerrain();
  const spawn = SHAPES[map.id](rng, sea);
  finishTerrain();
  return spawn;
}

// ponto de nascimento na faixa [u0, u1]: chão firme acima do mar
export function spawnX(rng, [u0, u1], sea) {
  const ok = x => { const s = surfaceY(x); return s > 60 && s < sea - 24; };
  for (let i = 0; i < 40; i++) { const x = Math.round(rng(u0, u1) * W); if (ok(x)) return x; }
  for (let x = Math.round(u0 * W); x <= u1 * W; x += 4) if (ok(x)) return x;
  return Math.round((u0 + u1) / 2 * W);
}
