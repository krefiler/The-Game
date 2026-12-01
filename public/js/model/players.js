import { W, H, FALL_SAFE, FALL_DMG, START_ITEMS } from '../config.js';
import { clamp } from '../core/math.js';
import { emit } from '../core/events.js';
import { game } from './state.js';
import { solidAt } from './terrain.js';

export function makePlayer(name, team, x, dir, cpu) {
  return {
    name, team, cpu, x, y: 0, vx: 0, vy: 0, dir,
    hp: 100, alive: true, angle: 45, stamina: 100,
    items: { ...START_ITEMS }, lastPower: null,
    trail: [],       // rastro do último tiro (desenhado pela view)
    hurt: 0,         // frames de piscada ao levar dano
    walk: 0,         // contador de passos (animação)
    moving: false,   // está andando agora (animação)
  };
}

export function dropToGround(p) {
  for (let y = 0; y < H; y++) if (solidAt(p.x, y)) { p.y = y - 1; return; }
  p.y = H + 100;
}

export const grounded = p => solidAt(p.x, p.y + 1);
export const airborne = p => p.alive && (!grounded(p) || p.vy < 0 || Math.abs(p.vx) > 0.05);

export function kill(p) {
  if (!p.alive) return;
  p.alive = false; p.hp = 0; p.vx = 0; p.vy = 0;
  emit('player:killed', { p });
}

export function hurt(p, dmg, fall = false) {
  if (!p.alive || dmg <= 0) return;
  p.hp = Math.max(0, p.hp - dmg); p.hurt = 12;
  emit('player:hurt', { p, dmg, fall });
  if (p.hp <= 0) kill(p);
}

// Física do jogador: cai, voa quando empurrado por explosão, bate em paredes/teto
// e leva dano de queda ao aterrissar forte.
export function physPlayer(p) {
  if (!p.alive) return;
  if (p.hurt) p.hurt--;
  if (p.y > game.seaY + 4 || p.x < -40 || p.x > W + 40) {   // mar (inclusive subindo) ou fora do mapa
    emit('water:splash', { x: clamp(p.x, 0, W), big: true }); kill(p); return;
  }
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
      if (impact > FALL_SAFE) hurt(p, Math.round((impact - FALL_SAFE) * FALL_DMG), true);
      break;
    }
    if (sy < 0 && solidAt(p.x, p.y - 18)) { p.vy = 0; continue; }          // bateu no teto
    p.y += sy;
  }
  if (p.y > game.seaY + 4) { emit('water:splash', { x: p.x, big: true }); kill(p); }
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
  game.players.map(q => ({ x: q.x, y: q.y, hp: q.hp, alive: q.alive, items: { ...q.items } }));

export function applyPlayerStates(ps) {
  ps.forEach((s, i) => Object.assign(game.players[i], { x: s.x, y: s.y, hp: s.hp, alive: s.alive, items: { ...s.items }, vx: 0, vy: 0 }));
}
