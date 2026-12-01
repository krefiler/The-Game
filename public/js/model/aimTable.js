import { GRAVITY, WIND_K, SUB, RULER } from '../config.js';
import { muzzle, launchVel } from './weapons.js';

/* Tabela de força (tecla T): para mirar com ângulo fixo e só ajustar a força.
   Para cada distância (1 a 20 na régua) e cada ângulo de TABLE_ANGLES, calcula com a mesma física dos tiros
   (em chão plano) a força que acerta sem vento e quanto ela muda por ponto de vento a favor.
   Uso: força = tabela − ajuste × vento a favor (o ajuste já vem com sinal: a favor pede menos força).
   Calculada uma vez, na primeira vez que é pedida; muda sozinha se a física em config.js mudar. */
export const TABLE_ANGLES = [20, 45, 65];
export const TABLE_DIST = 20;

const SHOOTER = { x: 0, y: 0, dir: 1 };   // pés no chão plano (y = 0), virado para a direita

// onde o tiro cai no chão plano (x em px), ou -Infinity se não chegar a descer
function land(ang, pow, wind) {
  const m = muzzle(SHOOTER, ang), v = launchVel(SHOOTER, ang, pow);
  let { x, y } = m, { vx, vy } = v;
  for (let f = 0; f < 3000; f++) for (let s = 0; s < SUB; s++) {
    vx += wind * WIND_K / SUB; vy += GRAVITY / SUB; x += vx / SUB; y += vy / SUB;
    if (y >= 0 && vy > 0) return x;
  }
  return -Infinity;
}

// força (0 a 100) que faz o tiro cair na distância d; null se nem a força 100 alcança
function powerFor(ang, d, wind) {
  const target = d * RULER.unit;
  let lo = 1, hi = 100;
  if (land(ang, hi, wind) < target) return null;
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (land(ang, m, wind) < target) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

let table = null;
// rows[d-1][i] = {pow, wind} para TABLE_ANGLES[i]; wind = mudança de força por ponto de vento a favor
export function aimTable() {
  if (table) return table;
  table = [];
  for (let d = 1; d <= TABLE_DIST; d++) table.push(TABLE_ANGLES.map(a => {
    const pow = powerFor(a, d, 0), fav = powerFor(a, d, 2), con = powerFor(a, d, -2);
    return { pow, wind: fav != null && con != null ? (fav - con) / 4 : null };
  }));
  return table;
}
