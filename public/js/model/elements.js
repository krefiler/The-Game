import { W, STATUS, COMBOS, MAP_FX } from '../config.js';
import { clamp } from '../core/math.js';
import { emit } from '../core/events.js';
import { game, addStat } from './state.js';
import { solidAt, addIce, removeIce } from './terrain.js';
import { hurt } from './players.js';

/* Elementos (fogo, gelo, raio): debuffs, combinações e efeitos no mapa.
   Debuffs duram turnos da vítima: o fogo queima no início de cada turno dela,
   e as durações diminuem no fim de cada turno dela. */

const idx = p => game.players.indexOf(p);
// armadura arcana: debuffs duram 1 turno a menos (mínimo 1)
const dur = (p, n) => Math.max(1, n - p.debuffCut);

// aplica o elemento el ('fire' | 'ice' | 'shock') em p; by = quem atirou
export function applyElement(p, el, by) {
  if (!p.alive) return;
  const s = p.status;
  if (el === 'fire') {
    if (s.frozen > 0) { s.frozen = 0; return combo(p, 'melt', by); }                      // derretimento
    s.burn = dur(p, STATUS.burnTurns); s.burnBy = idx(by);
  } else if (el === 'ice') {
    if (s.burn > 0) { s.burn = 0; s.burnBy = -1; s.frozen = dur(p, COMBOS.thermal.frozen); return combo(p, 'thermal', by); } // choque térmico
    s.frozen = dur(p, STATUS.frozenTurns);
  } else if (el === 'shock') {
    if (s.frozen > 0) { s.frozen = 0; s.shock = dur(p, STATUS.shockTurns); return combo(p, 'shatter', by); }                // estilhaçar
    if (s.burn > 0) { s.burn = dur(p, COMBOS.overload.burn); s.shock = dur(p, COMBOS.overload.shock); return combo(p, 'overload', by); } // sobrecarga
    s.shock = dur(p, STATUS.shockTurns);
  }
  emit('status:applied', { p, el });
}

function combo(p, key, by) {
  const c = COMBOS[key];
  if (by && by !== p) addStat(by, 'combos');
  emit('combo', { p, key, name: c.name });
  if (c.dmg) hurt(p, c.dmg, false, by);
}

// início do turno de p: a queimadura tira vida
export function turnStartEffects(p) {
  if (p.alive && p.status.burn > 0) {
    emit('status:burnTick', { p });
    hurt(p, STATUS.burnDmg, false, game.players[p.status.burnBy] || null);
  }
}

// fim do turno de p: os debuffs dele perdem 1 turno
export function turnEndEffects(p) {
  const s = p.status;
  for (const k of ['burn', 'frozen', 'shock']) if (s[k] > 0) s[k]--;
  if (!s.burn) s.burnBy = -1;
}

/* ---------- mapa ---------- */

// fogo deixa chamas na superfície em volta da explosão (queimam a grama; quem encosta pega fogo)
export function spawnFlames(x, y, r, by) {
  const reach = r + MAP_FX.flameSpread;
  for (let dx = -reach; dx <= reach; dx += 10) {
    const fx = Math.round(x + dx);
    if (fx < 0 || fx >= W) continue;
    for (let sy = Math.floor(y - 50); sy < y + 50; sy++) {
      if (solidAt(fx, sy) && !solidAt(fx, sy - 1)) {
        if (sy < game.seaY) {
          game.flames.push({ x: fx, y: sy, left: MAP_FX.flameTurns + 1, by: idx(by) });
          emit('terrain:scorch', { x: fx, y: sy });
        }
        break;
      }
    }
  }
}

// chamas somem se o chão embaixo sumir ou o mar cobrir; canTouch = esta máquina decide quem pega fogo
export function stepFlames(canTouch) {
  game.flames = game.flames.filter(f => solidAt(f.x, f.y) && f.y < game.seaY);
  if (!canTouch) return;
  for (const f of game.flames) for (const p of game.players)
    if (p.alive && !p.status.burn && Math.abs(p.x - f.x) < 9 && Math.abs(p.y - f.y) < 12)
      applyElement(p, 'fire', game.players[f.by] || null);
}

// gelo que cai no mar vira uma plataforma temporária na superfície
export function spawnIcePlatform(x) {
  const { icePlatformW: w, icePlatformH: h } = MAP_FX;
  const x0 = clamp(Math.round(x - w / 2), 0, W - w), y0 = Math.round(game.seaY) - h + 2;
  addIce(x0, y0, w, h);
  game.icePlatforms.push({ x0, y0, w, h, left: MAP_FX.icePlatformTurns + 1 });
  emit('ice:platform', { x, y: game.seaY });
}

// a cada novo turno, chamas e plataformas perdem 1 turno de vida
export function expireMapFx() {
  for (const f of game.flames) f.left--;
  game.flames = game.flames.filter(f => f.left > 0);
  for (const ip of game.icePlatforms) if (--ip.left <= 0) { removeIce(ip.x0, ip.y0, ip.w, ip.h); emit('ice:melted', ip); }
  game.icePlatforms = game.icePlatforms.filter(ip => ip.left > 0);
}
