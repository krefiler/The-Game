import { STATUS, POWER_SPEED } from '../config.js';
import { game } from '../model/state.js';
import { planShot } from '../model/ai.js';
import { fire } from '../model/weapons.js';
import { aimStep } from '../model/players.js';

// Controla o jogador da CPU: espera um pouco, gira o cano até o ângulo planejado e carrega a força.
// Os debuffs valem para ela também: congelada mira devagar, eletrificada carrega a força rápido demais.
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
    const d = plan.a - p.angle, step = aimStep(p);
    if (Math.abs(d) > step) { p.angle += Math.sign(d) * step; return; }
    p.angle = plan.a;
    if (plan.item && p.items[plan.item] > 0) game.item = plan.item;
    game.phase = 'charging'; game.power = 0; game.powerDir = 1;
    return;
  }
  if (game.phase === 'charging') {
    game.power += POWER_SPEED * (p.status.shock ? STATUS.shockCharge : 1);
    // normal: solta na força exata; eletrificada: passa do ponto (erra um pouco)
    if (game.power >= plan.pw) { game.power = p.status.shock ? Math.min(100, game.power) : plan.pw; plan = null; fire(p, game.power); }
  }
}
