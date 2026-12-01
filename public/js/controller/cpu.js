import { game } from '../model/state.js';
import { planShot } from '../model/ai.js';
import { fire } from '../model/weapons.js';

// Controla o jogador da CPU: espera um pouco, gira o cano até o ângulo planejado e carrega a força.
let plan = null;

export function cpuBeginTurn(p) {
  const pl = planShot(p);
  plan = pl ? { ...pl, wait: 40 } : null;
}

export function cpuReset() { plan = null; }

export function cpuStep(p) {
  if (!plan) return;
  if (plan.wait > 0) { plan.wait--; return; }
  if (game.phase === 'aim') {
    const d = plan.a - p.angle;
    if (Math.abs(d) > 0.6) { p.angle += Math.sign(d) * 0.6; return; }
    p.angle = plan.a;
    if (plan.item) game.item = plan.item;
    game.phase = 'charging'; game.power = 0; game.powerDir = 1;
    return;
  }
  if (game.phase === 'charging') {
    game.power += 1.2;
    if (game.power >= plan.pw) { game.power = plan.pw; plan = null; fire(p, game.power); }
  }
}
