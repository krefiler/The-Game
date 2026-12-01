import { W, GRAVITY, VMAX, WIND_K, SUB, REPO_TIME, SHOT, SHARDS, BODY_Y, HIT_R, MUZZLE_Y } from '../config.js';
import { clamp } from '../core/math.js';
import { emit } from '../core/events.js';
import { game } from './state.js';
import { solidAt, carve } from './terrain.js';
import { hurt, realAngle } from './players.js';
import { applyElement, spawnFlames, spawnIcePlatform } from './elements.js';

export function muzzle(p, ang) {
  const a = ang * Math.PI / 180;
  return { x: p.x + Math.cos(a) * p.dir * 20, y: p.y - MUZZLE_Y - Math.sin(a) * 20 };
}
export function launchVel(p, ang, pow) {
  const a = ang * Math.PI / 180, v = pow / 100 * VMAX;
  return { vx: Math.cos(a) * v * p.dir, vy: -Math.sin(a) * v };
}

// dispara a arma escolhida (game.item) com a força pow; a fase passa a 'flying'
export function fire(p, pow) {
  emit('shot:fired', { p, x: p.x, y: p.y, dir: p.dir, angle: p.angle, pow, item: game.item });
  // o tiro sai no ângulo real (mira + inclinação do chão); é ele que fica marcado como último ângulo no HUD
  const ang = realAngle(p);
  p.lastPower = pow; p.lastAngle = ang; p.trail = [];
  // arma não equipada ou sem munição (ex.: mensagem inválida da rede) vira tiro normal
  const kind = game.item && p.items[game.item] > 0 ? game.item : null;
  if (kind) p.items[kind]--;
  // origem congelada no momento do disparo: o 2º tiro do duplo sai daqui mesmo que o jogador se reposicione
  const o0 = { x: p.x, y: p.y, dir: p.dir };
  game.repoT = REPO_TIME;
  const shoot = (off, o) => {
    const m = muzzle(o0, ang + off), v = launchVel(o0, ang + off, pow);
    game.projectiles.push({ x: m.x, y: m.y, vx: v.vx, vy: v.vy, age: 0, owner: p, tr: [], ...o });
    emit('shot:launched', { x: m.x, y: m.y, vx: v.vx, vy: v.vy });
  };
  const { normal, triple, bomb, grenade, drill, frag, fire: fireS, ice, lightning } = SHOT;
  switch (kind) {
    case 'triple': {
      const t = { r: triple.r, dmg: triple.dmg };
      shoot(-triple.spread, t); shoot(0, { ...t, trail: true }); shoot(triple.spread, t);
      break;
    }
    case 'double': shoot(0, { ...normal, trail: true }); game.pending.push({ t: SHOT.doubleDelay, fn: () => shoot(0, normal) }); break;
    case 'bomb': shoot(0, { r: bomb.r, dmg: bomb.dmg, big: true, trail: true }); break;
    case 'grenade': shoot(0, { r: grenade.r, dmg: grenade.dmg, kind: 'grenade', fuse: grenade.fuse, trail: true }); break;
    case 'drill': shoot(0, { r: drill.r, dmg: drill.dmg, kind: 'drill', trail: true }); break;
    case 'tele': shoot(0, { kind: 'tele', trail: true }); break;
    case 'frag': shoot(0, { r: frag.r, dmg: frag.dmg, kind: 'frag', trail: true }); break;
    case 'fire': shoot(0, { r: fireS.r, dmg: fireS.dmg, kind: 'fire', element: 'fire', trail: true }); break;
    case 'ice': shoot(0, { r: ice.r, dmg: ice.dmg, kind: 'ice', element: 'ice', trail: true }); break;
    case 'lightning': shoot(0, { r: lightning.r, dmg: lightning.dmg, kind: 'lightning', element: 'shock', trail: true }); break;
    default: shoot(0, { ...normal, trail: true });
  }
  game.item = null; game.phase = 'flying';
}

// avança todos os tiros 1 frame (inclusive o 2º tiro do duplo, que espera em game.pending)
export function stepShots() {
  game.pending.forEach(x => { if (--x.t <= 0) { x.fn(); x.done = true; } });
  game.pending = game.pending.filter(x => !x.done);
  game.projectiles.forEach(stepProj);
  game.projectiles = game.projectiles.filter(b => !b.dead);
}
export const shotsActive = () => game.projectiles.length > 0 || game.pending.length > 0;

function hitPlayer(b) {
  for (const p of game.players) {
    if (!p.alive || (p === b.owner && b.age < 15)) continue;
    const dx = b.x - p.x, dy = b.y - (p.y - BODY_Y);
    if (dx * dx + dy * dy < HIT_R * HIT_R) return true;
  }
  return false;
}

function stepProj(b) {
  if (b.drilling) return stepDrill(b);
  for (let s = 0; s < SUB; s++) {
    const px = b.x, py = b.y;
    b.vx += game.wind * WIND_K / SUB; b.vy += GRAVITY / SUB; b.x += b.vx / SUB; b.y += b.vy / SUB;
    if (b.x < -300 || b.x > W + 300) { b.dead = true; return; }
    if (b.y > game.seaY) {
      emit('water:splash', { x: b.x, big: false }); b.dead = true;
      if (b.kind === 'ice' && b.x >= 0 && b.x <= W) spawnIcePlatform(b.x);   // gelo no mar vira plataforma
      return;
    }
    if (b.kind !== 'grenade' && hitPlayer(b)) { impact(b, true); return; }   // a granada não para em jogador
    if (solidAt(b.x, b.y)) {
      if (b.kind === 'grenade') { bounce(b, px, py); continue; }
      impact(b, false); return;
    }
  }
  if (b.kind === 'grenade' && --b.fuse <= 0) { explode(b); return; }
  b.age++;
  b.tr.push([b.x, b.y]); if (b.tr.length > 10) b.tr.shift();
  if (b.trail) b.owner.trail.push([b.x, b.y]);
}

function bounce(b, px, py) {
  b.x = px; b.y = py;
  const hx = solidAt(px + b.vx / SUB, py), hy = solidAt(px, py + b.vy / SUB);
  if (hx) b.vx *= -0.5;
  if (hy) b.vy *= -0.45;
  if (!hx && !hy) { b.vx *= -0.5; b.vy *= -0.45; }
  b.vx *= 0.9;
}

// o que acontece quando o projétil encosta em algo
function impact(b, onPlayer) {
  if (b.kind === 'drill' && !onPlayer) {
    const sp = Math.hypot(b.vx, b.vy) || 1;
    b.drilling = true; b.dx = b.vx / sp; b.dy = b.vy / sp; b.left = SHOT.drill.len; b.trail = false;
    return;
  }
  if (b.kind === 'tele') { teleport(b); return; }
  explode(b);
  if (b.kind === 'frag') for (const [a, v] of SHARDS) {
    const r = a * Math.PI / 180;
    game.projectiles.push({ x: b.x, y: b.y - 3, vx: Math.cos(r) * v, vy: Math.sin(r) * v, age: 15, owner: b.owner, tr: [], r: SHOT.shard.r, dmg: SHOT.shard.dmg, kind: 'shard' });
  }
}

// broca: avança em linha reta cavando um túnel; explode ao acabar o percurso, ao sair da terra ou ao tocar alguém
function stepDrill(b) {
  const len = SHOT.drill.len;
  for (let s = 0; s < 3; s++) {
    b.x += b.dx; b.y += b.dy; b.left--;
    if (b.y > game.seaY) { emit('water:splash', { x: b.x, big: false }); b.dead = true; return; }
    if (hitPlayer(b) || b.left <= 0 || (!solidAt(b.x, b.y) && b.left < len - 10)) { explode(b); return; }
  }
  b.age++;
  if (b.age % 2 === 0) { carve(b.x, b.y, SHOT.drill.tunnel); emit('shot:drilled', { x: b.x, y: b.y }); }
  b.tr.push([b.x, b.y]); if (b.tr.length > 10) b.tr.shift();
}

function teleport(b) {
  b.dead = true;
  const p = b.owner;
  if (!p.alive) return;
  const x = clamp(b.x, 8, W - 8);
  let y = Math.floor(b.y);
  while (y > 0 && (solidAt(x, y) || solidAt(x, y - 16))) y--;
  const from = { x: p.x, y: p.y };
  p.x = x; p.y = y; p.vx = 0; p.vy = 0;
  emit('player:teleported', { p, from, to: { x, y } });
}

// explosão: abre cratera e causa dano (que cai com a distância); não empurra ninguém
function explode(b) {
  b.dead = true;
  carve(b.x, b.y, b.r);
  emit('shot:exploded', { x: b.x, y: b.y, r: b.r, big: !!b.big, element: b.element || null });
  for (const p of game.players) {
    if (!p.alive) continue;
    const d = Math.hypot(p.x - b.x, (p.y - BODY_Y) - b.y), reach = b.r + 12;
    if (d >= reach) continue;
    p.lastHitBy = b.owner;
    hurt(p, Math.round(b.dmg * (b.owner.atkMul || 1) * (1 - 0.7 * d / reach)), false, b.owner, true);   // atkMul: bônus do arco
    if (p.alive && b.element) applyElement(p, b.element, b.owner);
  }
  if (b.element === 'fire') spawnFlames(b.x, b.y, b.r, b.owner);   // fogo queima a grama em volta
}
