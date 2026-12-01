import { W, GRAVITY, WIND_K, SUB, LEVELS, CPU_ITEMS } from '../config.js';
import { game } from './state.js';
import { solidAt } from './terrain.js';
import { muzzle, launchVel } from './weapons.js';

// Mira da CPU: simula tiros e escolhe um. A chance de acerto depende do nível (config.LEVELS).

// distância do ponto de impacto ao alvo (0 = acerto direto; 1e9 = mar, fora do mapa ou perto demais de si mesma)
function simulate(p, ang, pow, t) {
  const m = muzzle(p, ang), v = launchVel(p, ang, pow);
  let x = m.x, y = m.y, vx = v.vx, vy = v.vy;
  for (let f = 0; f < 900; f++) for (let s = 0; s < SUB; s++) {
    vx += game.wind * WIND_K / SUB; vy += GRAVITY / SUB; x += vx / SUB; y += vy / SUB;
    if (x < -300 || x > W + 300 || y > game.seaY) return 1e9;
    const dx = x - t.x, dy = y - (t.y - 9);
    if (dx * dx + dy * dy < 169) return 0;
    if (solidAt(x, y)) { if (Math.hypot(x - p.x, y - p.y) < 45) return 1e9; return Math.hypot(dx, dy); }
  }
  return 1e9;
}

// devolve {a, pw, item} ou null se não houver alvo; também vira a CPU para o alvo
export function planShot(p) {
  const t = game.players.find(q => q !== p && q.alive);
  if (!t) return null;
  p.dir = t.x > p.x ? 1 : -1;
  const cands = [];
  for (let a = 10; a <= 85; a += 5) for (let pw = 20; pw <= 100; pw += 2) cands.push({ d: simulate(p, a, pw, t), a, pw });
  const best = cands.reduce((x, y) => y.d < x.d ? y : x);
  let pick = best, item = null;
  if (Math.random() < LEVELS[game.cpuLevel].hit) {
    // tiro certeiro: usa a melhor mira encontrada (e às vezes uma arma especial)
    const opts = CPU_ITEMS.filter(k => p.items[k] > 0);
    item = Math.random() < .35 && opts.length ? opts[Math.random() * opts.length | 0] : null;
  } else {
    // erro proposital: cai fora do alcance da explosão, de preferência perto (parece tentativa real)
    const near = cands.filter(c => c.d >= 70 && c.d <= 180), far = cands.filter(c => c.d >= 70);
    const pool = near.length ? near : far;
    if (pool.length) pick = pool[Math.random() * pool.length | 0];
  }
  return { a: pick.a, pw: pick.pw, item };
}
