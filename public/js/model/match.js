import { TURN_TIME, BANNER_TIME, LEVELS, SEA_Y0, SUDDEN_FROM, SEA_RISE, SEA_MIN, SEA_SPEED, DROP_FROM, DROP_EVERY } from '../config.js';
import { rnd, clamp, makeRng } from '../core/math.js';
import { emit } from '../core/events.js';
import { game, current } from './state.js';
import { genTerrain } from './terrain.js';
import { makePlayer, dropToGround, physPlayer, snapshotPlayers } from './players.js';
import { stepShots } from './weapons.js';
import { makeDrop, addDrop, updateCrates, snapshotCrates } from './crates.js';

// Partida: mundo, início, turnos e o passo de física de cada frame.

export function newWorld(seed = (Math.random() * 1e9) | 0) {
  game.seed = seed;
  game.rng = makeRng(seed);
  emit('world:new', { seed });     // a view gera céu/fundo com a mesma semente
  genTerrain(game.rng);
}

export function startMatch(mode, seed) {
  game.mode = mode;
  newWorld(seed);
  const r = game.rng;
  game.players = [
    makePlayer('Jogador 1', 0, r(70, 170), 1, false),
    makePlayer(mode === 'cpu' ? 'CPU ' + LEVELS[game.cpuLevel].n : 'Jogador 2', 1, r(830, 930), -1, mode === 'cpu'),
  ];
  game.players.forEach(dropToGround);
  Object.assign(game, { projectiles: [], pending: [], crates: [], winner: null, turnNo: 0, seaY: SEA_Y0, seaTarget: SEA_Y0 });
  game.wind = Math.round(r(-5, 5));
  emit('match:start');
  beginTurn(r(0, 1) < .5 ? 0 : 1, clamp(Math.round(game.wind + r(-4, 4)), -10, 10));
}

// rodada = turno de um jogador; w = vento (sorteado se omitido); drop = caixa de suprimentos desta rodada
export function beginTurn(i, w, drop) {
  game.cur = i; game.turnNo++;
  const p = current();
  p.stamina = 100; p.moving = false;
  Object.assign(game, { timer: TURN_TIME, item: null, repoT: 0 });
  game.wind = w ?? clamp(Math.round(game.wind + rnd(-4, 4)), -10, 10);
  if (drop) addDrop(drop);
  // morte súbita: o mar sobe um pouco a cada rodada (anima durante o aviso de vez)
  const sd = game.turnNo - SUDDEN_FROM + 1;
  if (sd > 0) { game.seaTarget = Math.max(SEA_MIN, SEA_Y0 - sd * SEA_RISE); emit('sea:rising', { first: sd === 1 }); }
  game.phase = 'banner'; game.bannerT = BANNER_TIME;
}

// fecha a rodada: decide vencedor ou passa a vez (só quem tem autoridade chama isto)
export function endTurn() {
  const alive = game.players.filter(q => q.alive);
  const ps = snapshotPlayers();
  if (alive.length <= 1) {
    game.phase = 'over'; game.winner = alive[0] || null;
    emit('match:over', { w: game.winner ? game.players.indexOf(game.winner) : -1, ps });
    return;
  }
  let n = (game.cur + 1) % game.players.length;
  while (!game.players[n].alive) n = (n + 1) % game.players.length;
  const w = clamp(Math.round(game.wind + rnd(-4, 4)), -10, 10);
  const nt = game.turnNo + 1;
  const drop = nt >= DROP_FROM && (nt - DROP_FROM) % DROP_EVERY === 0 ? makeDrop(nt) : null;
  emit('turn:ended', { next: n, wind: w, ps, drop, crates: snapshotCrates() });
  beginTurn(n, w, drop);
}

// física de um frame: jogadores, tiros, caixas e mar subindo
export function stepWorld(canCollect) {
  game.players.forEach(physPlayer);
  stepShots();
  if (game.phase !== 'over') updateCrates(canCollect);
  if (game.seaY > game.seaTarget) game.seaY = Math.max(game.seaTarget, game.seaY - SEA_SPEED);
}
