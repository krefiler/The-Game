import { GRAVITY, WIND_K, SUB, RULER } from '../config.js';
import { muzzle, launchVel } from './weapons.js';

/* Tabela de força (tecla T): para mirar com ângulo fixo e só ajustar a força.
   Para cada distância (1 a 20 na régua) e cada ângulo de TABLE_ANGLES, calcula com a mesma física dos tiros
   (em chão plano) a força que acerta sem vento e quanto ela muda por ponto de vento a favor.
   Desnível: com o alvo mais baixo (ou mais alto), use outra linha: distância − F × desnível,
   em que F é o fator de cada ângulo (heightFactors) e o desnível é positivo com o alvo abaixo.
   Uso: força = tabela(linha) + ajuste × vento a favor (o ajuste já vem com sinal).
   Tudo é calculado uma vez, na primeira vez que é pedido; muda sozinho se a física em config.js mudar. */
export const TABLE_ANGLES = [20, 45, 65];
export const TABLE_DIST = 20;

const SHOOTER = { x: 0, y: 0, dir: 1 };   // pés no chão (y = 0), virado para a direita

// onde o tiro cai (x em px) num chão h unidades abaixo do atirador (h < 0 = acima); -Infinity se não chegar lá
function land(ang, pow, wind, h = 0) {
  const m = muzzle(SHOOTER, ang), v = launchVel(SHOOTER, ang, pow), gy = h * RULER.unit;
  let { x, y } = m, { vx, vy } = v;
  for (let f = 0; f < 4000; f++) for (let s = 0; s < SUB; s++) {
    vx += wind * WIND_K / SUB; vy += GRAVITY / SUB; x += vx / SUB; y += vy / SUB;
    if (y >= gy && vy > 0) return x;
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

let table = null, factors = null;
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

// força da tabela numa distância quebrada (interpola entre as linhas); null fora da tabela ou sem alcance
function powerAt(i, d) {
  const rows = aimTable(), lo = Math.floor(d), fr = d - lo;
  if (lo < 1 || lo > TABLE_DIST) return null;
  const A = rows[lo - 1][i].pow, B = lo < TABLE_DIST ? rows[lo][i].pow : A;
  return A == null || B == null ? null : A + (B - A) * fr;
}

/* Fator de desnível F de cada ângulo: o que deixa "linha = distância − F × desnível" mais certeira
   (menor erro mediano em distâncias 3 a 15 e desníveis de −3 a +4). Ângulos altos caem quase na vertical,
   então o desnível pesa pouco (F pequeno); ângulos baixos chegam deitados e o desnível pesa muito. */
export function heightFactors() {
  if (factors) return factors;
  factors = TABLE_ANGLES.map((a, i) => {
    let best = 0, bestErr = Infinity;
    for (let F = 0; F <= 3; F += 0.05) {
      const errs = [];
      for (let d = 3; d <= 15; d++) for (const h of [-3, -2, -1, 1, 2, 3, 4]) {
        const p = powerAt(i, d - F * h);
        if (p != null) errs.push(Math.abs(land(a, Math.round(p), 0, h) - d * RULER.unit));
      }
      errs.sort((x, y) => x - y);
      const med = errs.length ? errs[errs.length >> 1] : Infinity;
      if (med < bestErr) { bestErr = med; best = F; }
    }
    return Math.round(best * 20) / 20;
  });
  return factors;
}
