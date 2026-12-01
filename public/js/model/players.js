import { W, H, FALL_SAFE, FALL_DMG, WEAPONS, STATUS, DEFAULT_LOOK, BOW_SHEETS, lookOption, TILT_MAX, TILT_SPAN } from '../config.js';
import { clamp } from '../core/math.js';
import { emit } from '../core/events.js';
import { game, addStat } from './state.js';
import { solidAt } from './terrain.js';

// loadout = ids das armas equipadas (até 3); items = munição restante de cada uma
// look = visual (herói, armadura, aura, rastro); balanced = modo equilibrado (armadura sem bônus)
export function makePlayer(name, team, x, dir, cpu, loadout = [], look = DEFAULT_LOOK, balanced = false) {
  const armor = balanced ? lookOption('armor', 'none') : lookOption('armor', look.armor);
  // arco novo: bônus de dano, só para heróis que têm as folhas dele e fora do modo equilibrado
  const bow = balanced || !BOW_SHEETS.includes(lookOption('hero', look.hero).sheet) ? null : lookOption('bow', look.bow);
  const maxHp = 100 + (armor.hp || 0), staminaMax = Math.round(100 * (armor.move || 1));
  return {
    name, team, cpu, x, y: 0, vx: 0, vy: 0, dir,
    look: { ...look },
    // bônus da armadura e do arco (todos 0/1 no modo equilibrado)
    maxHp, staminaMax, dmgMul: armor.dmg || 1, blastMul: armor.blast || 1, atkMul: bow?.atk || 1, debuffCut: armor.debuff || 0,
    hp: maxHp, alive: true, angle: 45, stamina: staminaMax,
    loadout: [...loadout],
    items: Object.fromEntries(loadout.map(id => [id, WEAPONS[id].ammo])),
    status: { burn: 0, frozen: 0, shock: 0, burnBy: -1 },  // turnos restantes de cada debuff
    lastHitBy: null, // quem acertou por último nesta rodada (para "derrubar no mar")
    lastPower: null, lastAngle: null,   // força e ângulo do último tiro (marcas no HUD)
    trail: [],       // rastro do último tiro (desenhado pela view)
    hurt: 0,         // frames de piscada ao levar dano
    walk: 0,         // contador de passos (animação)
    moving: false,   // está andando agora (animação)
  };
}

// congelado anda e mira mais devagar
export const moveStep = p => 1.2 * (p.status.frozen ? STATUS.frozenMove : 1);
export const aimStep = p => 0.6 * (p.status.frozen ? STATUS.frozenAim : 1);
// eletrificado: sem armas especiais
export const canUseSpecials = p => !p.status.shock;

export function dropToGround(p) {
  for (let y = 0; y < H; y++) if (solidAt(p.x, y)) { p.y = y - 1; return; }
  p.y = H + 100;
}

export const grounded = p => solidAt(p.x, p.y + 1);
export const airborne = p => p.alive && (!grounded(p) || p.vy < 0 || Math.abs(p.vx) > 0.05);

/* Inclinação do chão sob o jogador, em graus inteiros: positivo = o chão sobe para a direita.
   Mede a superfície perto dos pés (até 24 px acima ou abaixo) a TILT_SPAN px de cada lado; numa borda
   (de um lado não há chão perto), usa só o lado que tem. Limitada a ±TILT_MAX.
   Vale com chão a até TILT_GAP px abaixo dos pés, e não só no contato exato: descendo uma ladeira o
   jogador fica no ar por um instante a cada passo, e exigir o contato fazia a inclinação pular entre
   0 e ±35° quadro a quadro (o ângulo real e o mostrador tremiam). Caindo de verdade, 0.
   Só depende do terreno e da posição, então dá o mesmo resultado nas duas máquinas no online. */
function surfaceNear(x, y0) {
  for (let y = Math.floor(y0) - 24; y <= y0 + 24; y++) if (solidAt(x, y) && !solidAt(x, y - 1)) return y;
  return null;
}
const TILT_GAP = 8;
export function groundTilt(p) {
  if (!p.alive) return 0;
  const below = surfaceNear(p.x, p.y + 1);
  if (below == null || below - p.y > TILT_GAP) return 0;
  const yl = surfaceNear(p.x - TILT_SPAN, p.y + 1), yr = surfaceNear(p.x + TILT_SPAN, p.y + 1);
  let rise;   // quanto o chão sobe por px para a direita
  if (yl != null && yr != null) rise = (yl - yr) / (2 * TILT_SPAN);
  else if (yr != null) rise = (p.y + 1 - yr) / TILT_SPAN;
  else if (yl != null) rise = (yl - (p.y + 1)) / TILT_SPAN;
  else return 0;
  return clamp(Math.round(Math.atan(rise) * 180 / Math.PI), -TILT_MAX, TILT_MAX);
}

// ângulo real do tiro: a mira (p.angle, de 0 a 90, relativa ao corpo) mais a inclinação do chão
// no lado para onde o jogador está virado (subindo a ladeira o tiro sai mais alto; descendo, mais baixo)
export const realAngle = p => Math.round(p.angle) + groundTilt(p) * (p.dir || 1);

export function kill(p, sea = false) {
  if (!p.alive) return;
  p.alive = false; p.hp = 0; p.vx = 0; p.vy = 0;
  // derrubado no mar por um inimigo nesta rodada
  if (sea && p.lastHitBy && p.lastHitBy !== p) addStat(p.lastHitBy, 'seaKO');
  emit('player:killed', { p, sea });
}

// by = jogador que causou o dano (conta para o XP dele); blast = dano de explosão (a armadura de ferro reduz)
export function hurt(p, dmg, fall = false, by = null, blast = false) {
  dmg = Math.round(dmg * p.dmgMul * (blast ? p.blastMul : 1));
  if (!p.alive || dmg <= 0) return;
  const real = Math.min(p.hp, dmg);
  p.hp = Math.max(0, p.hp - dmg); p.hurt = 12;
  if (by && by !== p) addStat(by, 'dmg', real);
  emit('player:hurt', { p, dmg, fall });
  if (p.hp <= 0) kill(p);
}

const drown = p => { emit('water:splash', { x: clamp(p.x, 0, W), big: true }); kill(p, true); };

// Física do jogador: cai quando o chão some (cratera, gelo derretendo), bate em paredes/teto
// e leva dano de queda ao aterrissar forte.
export function physPlayer(p) {
  if (!p.alive) return;
  if (p.hurt) p.hurt--;
  if (p.y > game.seaY + 4 || p.x < -40 || p.x > W + 40) { drown(p); return; }  // mar (inclusive subindo) ou fora do mapa
  if (!airborne(p)) { p.vy = 0; p.vx = 0; return; }
  p.vy = Math.min(p.vy + 0.35, 12);
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(p.vx), Math.abs(p.vy)))), sx = p.vx / n, sy = p.vy / n;
  for (let i = 0; i < n; i++) {
    if (sx) {
      const nx = p.x + sx;
      if (solidAt(nx, p.y - 2) || solidAt(nx, p.y - 12)) p.vx *= -0.25;   // parede: quica de leve
      else p.x = nx;
    }
    if (sy > 0 && solidAt(p.x, p.y + 1)) {                                 // aterrissou
      const impact = p.vy; p.vy = 0; p.vx = 0; p.y = Math.floor(p.y);
      while (solidAt(p.x, p.y) && p.y > 0) p.y--;
      if (impact > FALL_SAFE) hurt(p, Math.round((impact - FALL_SAFE) * FALL_DMG), true, p.lastHitBy);
      break;
    }
    if (sy < 0 && solidAt(p.x, p.y - 18)) { p.vy = 0; continue; }          // bateu no teto
    p.y += sy;
  }
  if (p.y > game.seaY + 4) drown(p);
}

// tenta dar um passo de dx, subindo degraus de até 6 px
export function tryMove(p, dx) {
  const nx = p.x + dx;
  if (nx < 8 || nx > W - 8) return false;
  if (solidAt(nx, p.y)) {
    for (let up = 1; up <= 6; up++) if (!solidAt(nx, p.y - up)) {
      if (solidAt(nx, p.y - up - 16)) return false;
      p.x = nx; p.y -= up; return true;
    }
    return false;
  }
  if (solidAt(nx, p.y - 16)) return false;
  p.x = nx; return true;
}

// anda 1 passo; cost = fôlego gasto (0 no reposicionamento pós-tiro, limitado só pelo tempo)
export function walk(p, dx, cost) {
  p.dir = Math.sign(dx);
  if (grounded(p) && (!cost || p.stamina > 0) && tryMove(p, dx)) {
    if (cost) p.stamina = Math.max(0, p.stamina - cost);
    p.walk++;
  }
}

// estado oficial dos jogadores, trocado no fim de cada turno online
export const snapshotPlayers = () =>
  game.players.map(q => ({ x: q.x, y: q.y, hp: q.hp, alive: q.alive, items: { ...q.items }, status: { ...q.status } }));

export function applyPlayerStates(ps) {
  ps.forEach((s, i) => Object.assign(game.players[i], { x: s.x, y: s.y, hp: s.hp, alive: s.alive, items: { ...s.items }, status: { ...s.status }, vx: 0, vy: 0 }));
}
