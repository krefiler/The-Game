import { W, BODY_Y } from '../config.js';
import { rnd } from '../core/math.js';
import { emit } from '../core/events.js';
import { game } from './state.js';
import { solidAt, surfaceY } from './terrain.js';

// Suprimentos: caixa cai de paraquedas num ponto de terra; quem encostar ganha +1 munição
// de uma das armas equipadas (slot sorteado na criação, para o online dar o mesmo resultado).

// sorteia o próximo drop (só a máquina com autoridade sorteia; no online o resultado vai na mensagem de turno)
export function makeDrop(id) {
  for (let i = 0; i < 60; i++) {
    const x = Math.round(rnd(60, W - 60));
    if (surfaceY(x) < game.seaY - 6) return { id, x, slot: Math.random() * 3 | 0 };
  }
  return null;
}

export function addDrop(drop) {
  game.crates.push({ ...drop, y: -12, landed: false });
  emit('crate:dropped', { x: drop.x });
}

// canCollect: esta máquina decide as coletas (local sempre; online, só a do jogador da vez)
export function updateCrates(canCollect) {
  for (const c of game.crates) {
    if (c.y > game.seaY) { emit('water:splash', { x: c.x, big: false }); c.dead = true; continue; }  // afunda
    if (solidAt(c.x, c.y + 1)) { c.landed = true; continue; }
    c.landed = false; c.y += c.y < 0 ? 2 : 1.2;
  }
  game.crates = game.crates.filter(c => !c.dead);
  if (!canCollect) return;
  for (const c of game.crates) game.players.forEach((p, i) => {
    if (!c.dead && p.alive && Math.abs(p.x - c.x) < 16 && Math.abs((p.y - BODY_Y) - (c.y - 6)) < 26) collect(c.id, i, true);
  });
}

// local = coletado nesta máquina (a rede avisa o oponente); false = veio do oponente
export function collect(id, pi, local = false) {
  const c = game.crates.find(c => c.id === id);
  if (!c) return;
  c.dead = true;
  game.crates = game.crates.filter(q => q !== c);
  const p = game.players[pi];
  const w = p.loadout.length ? p.loadout[c.slot % p.loadout.length] : null;  // sem armas equipadas: a caixa só some
  if (w) p.items[w]++;
  emit('crate:collected', { id, pi, p, weapon: w, local });
}

export const snapshotCrates = () => game.crates.map(c => ({ id: c.id, x: c.x, y: c.y, slot: c.slot, landed: c.landed }));
export function setCrates(list) { game.crates = list.map(c => ({ ...c })); }
