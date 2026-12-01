import { W, GRAVITY, WIND_K, SUB, LEVELS, CPU_WEAPONS, BODY_Y, HIT_R } from '../config.js';
import { game } from './state.js';
import { solidAt } from './terrain.js';
import { muzzle, launchVel } from './weapons.js';
import { canUseSpecials, groundTilt } from './players.js';

/* Mira da CPU: simula tiros e escolhe um. A chance de acerto depende da dificuldade (config.LEVELS).
   Quando a CPU erra, o erro tem a "cara" da dificuldade: a Fácil mira ignorando o vento,
   a Média considera metade do vento, as outras erram por pouco. A Expert busca combinações. */

// distância do ponto de impacto ao alvo (0 = acerto direto; 1e9 = mar, fora do mapa ou perto demais de si mesma)
// windMul: quanto do vento a simulação considera
// ang = mira relativa ao corpo (como p.angle); o tiro sai no ângulo real, somando a inclinação do chão
function simulate(p, ang, pow, t, windMul = 1) {
  const real = ang + groundTilt(p) * p.dir;
  const m = muzzle(p, real), v = launchVel(p, real, pow), wind = game.wind * windMul;
  let x = m.x, y = m.y, vx = v.vx, vy = v.vy;
  for (let f = 0; f < 900; f++) for (let s = 0; s < SUB; s++) {
    vx += wind * WIND_K / SUB; vy += GRAVITY / SUB; x += vx / SUB; y += vy / SUB;
    if (x < -300 || x > W + 300 || y > game.seaY) return 1e9;
    const dx = x - t.x, dy = y - (t.y - BODY_Y);
    if (dx * dx + dy * dy < HIT_R * HIT_R) return 0;
    if (solidAt(x, y)) { if (Math.hypot(x - p.x, y - p.y) < 45) return 1e9; return Math.hypot(dx, dy); }
  }
  return 1e9;
}

const bestOf = cands => cands.reduce((x, y) => y.d < x.d ? y : x);

function scan(p, t, windMul) {
  const cands = [];
  for (let a = 10; a <= 85; a += 5) for (let pw = 20; pw <= 100; pw += 1) cands.push({ d: simulate(p, a, pw, t, windMul), a, pw });
  return cands;
}

// arma para um tiro certeiro
function chooseWeapon(p, t, L) {
  if (!canUseSpecials(p)) return null;
  const has = id => p.items[id] > 0 && CPU_WEAPONS.includes(id);
  if (L.combos) {
    // combinações de propósito: congelado → fogo/raio; queimando → raio/gelo
    const s = t.status;
    const combo = s.frozen ? ['lightning', 'fire'] : s.burn ? ['lightning', 'ice'] : null;
    const pick = combo?.find(has);
    if (pick) return pick;
    if (!s.frozen && !s.burn && Math.random() < .6) { const el = ['ice', 'fire'].find(has); if (el) return el; } // prepara a combinação
  }
  const opts = CPU_WEAPONS.filter(has);
  return Math.random() < .35 && opts.length ? opts[Math.random() * opts.length | 0] : null;
}

// devolve {a, pw, item} ou null se não houver alvo; também vira a CPU para o alvo
export function planShot(p) {
  const t = game.players.find(q => q !== p && q.alive);
  if (!t) return null;
  const L = LEVELS[game.cpuLevel];
  p.dir = t.x > p.x ? 1 : -1;
  const cands = scan(p, t, 1);
  if (Math.random() < L.hit) {
    const best = bestOf(cands);
    return { a: best.a, pw: best.pw, item: chooseWeapon(p, t, L) };
  }
  // erro proposital
  if (L.wind < 1) {
    // mira "certa" considerando só parte do vento; vale se de fato errar
    const guess = bestOf(scan(p, t, L.wind));
    if (simulate(p, guess.a, guess.pw, t, 1) >= 70) return { a: guess.a, pw: guess.pw, item: null };
  }
  // erra por pouco (parece uma tentativa real)
  const near = cands.filter(c => c.d >= 70 && c.d <= 180), far = cands.filter(c => c.d >= 70);
  const pool = near.length ? near : far, pick = pool.length ? pool[Math.random() * pool.length | 0] : bestOf(cands);
  return { a: pick.a, pw: pick.pw, item: null };
}
