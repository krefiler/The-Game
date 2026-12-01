import { H, TURN_TIME, BANNER_TIME, LEVELS, DEFAULT_LOOK, P2_LOOK, SEA_DEPTH, SUDDEN_FROM, SEA_RISE, SEA_RISE_MAX, SEA_SPEED, DROP_FROM, DROP_EVERY } from '../config.js';
import { rnd, clamp, makeRng } from '../core/math.js';
import { emit } from '../core/events.js';
import { game, current } from './state.js';
import { chooseMap, buildMap, spawnX } from './maps.js';
import { makePlayer, dropToGround, physPlayer, snapshotPlayers } from './players.js';
import { stepShots } from './weapons.js';
import { makeDrop, addDrop, updateCrates, snapshotCrates } from './crates.js';
import { turnStartEffects, turnEndEffects, stepFlames, expireMapFx } from './elements.js';

// Partida: mundo, início, turnos e o passo de física de cada frame.

// sorteia o mapa (mapId força um, para testes) e monta o terreno; tudo sai da semente
export function newWorld(seed = (Math.random() * 1e9) | 0, mapId) {
  game.seed = seed;
  game.rng = makeRng(seed);
  game.map = chooseMap(game.rng, mapId);
  game.seaY0 = game.seaY = game.seaTarget = H - SEA_DEPTH;
  emit('world:new', { seed });     // a view ajusta o tamanho do mundo e gera céu/fundo com a mesma semente
  game.spawn = buildMap(game.rng, game.map, game.seaY0);
}

// setup (tudo opcional, um item por jogador):
//   loadouts = armas, names = nomes (contas), looks = visual, balanced = modo equilibrado (armaduras sem bônus),
//   mapId = força um mapa (testes); sem ele, o mapa é sorteado pela semente
export function startMatch(mode, seed, setup = {}) {
  const { loadouts = [[], []], names = [], looks = [], balanced = false, mapId } = setup;
  game.mode = mode;
  game.balanced = !!balanced;
  newWorld(seed, mapId);
  const r = game.rng;
  const cpu = mode === 'cpu';
  game.players = [
    makePlayer(names[0] || 'Jogador 1', 0, spawnX(r, game.spawn[0], game.seaY0), 1, false, loadouts[0], looks[0] || DEFAULT_LOOK, balanced),
    makePlayer(cpu ? 'CPU ' + LEVELS[game.cpuLevel].n : names[1] || 'Jogador 2', 1, spawnX(r, game.spawn[1], game.seaY0), -1, cpu, loadouts[1],
      cpu ? LEVELS[game.cpuLevel].look : looks[1] || P2_LOOK, balanced),
  ];
  game.players.forEach(dropToGround);
  Object.assign(game, {
    projectiles: [], pending: [], crates: [], flames: [], icePlatforms: [],
    winner: null, turnNo: 0, seaY: game.seaY0, seaTarget: game.seaY0,
    stats: game.players.map(() => ({ dmg: 0, seaKO: 0, combos: 0 })),
  });
  game.wind = Math.round(r(-5, 5));
  emit('match:start');
  beginTurn(r(0, 1) < .5 ? 0 : 1, clamp(Math.round(game.wind + r(-4, 4)), -10, 10));
}

// rodada = turno de um jogador; w = vento (sorteado se omitido); drop = caixa de suprimentos desta rodada
export function beginTurn(i, w, drop) {
  // fim do turno anterior: debuffs de quem jogou perdem 1 turno; chamas e gelo do mapa envelhecem
  if (game.turnNo > 0) { turnEndEffects(current()); expireMapFx(); }
  game.cur = i; game.turnNo++;
  game.players.forEach(q => { q.lastHitBy = null; });
  const p = current();
  p.stamina = p.staminaMax; p.moving = false;
  Object.assign(game, { timer: TURN_TIME, item: null, repoT: 0 });
  game.wind = w ?? clamp(Math.round(game.wind + rnd(-4, 4)), -10, 10);
  if (drop) addDrop(drop);
  // morte súbita: o mar sobe um pouco a cada rodada (anima durante o aviso de vez)
  const sd = game.turnNo - SUDDEN_FROM + 1;
  if (sd > 0) { game.seaTarget = game.seaY0 - Math.min(SEA_RISE_MAX, sd * SEA_RISE); emit('sea:rising', { first: sd === 1 }); }
  turnStartEffects(p);   // queimadura tira vida no início do turno de quem está queimando
  game.phase = 'banner'; game.bannerT = BANNER_TIME;
  emit('turn:begin', { p });
}

// fecha a rodada: decide vencedor ou passa a vez (só quem tem autoridade chama isto)
export function endTurn() {
  const alive = game.players.filter(q => q.alive);
  const ps = snapshotPlayers();
  if (alive.length <= 1) {
    game.phase = 'over'; game.winner = alive[0] || null;
    emit('match:over', { w: game.winner ? game.players.indexOf(game.winner) : -1, ps, stats: snapshotStats() });
    return;
  }
  let n = (game.cur + 1) % game.players.length;
  while (!game.players[n].alive) n = (n + 1) % game.players.length;
  const w = clamp(Math.round(game.wind + rnd(-4, 4)), -10, 10);
  const nt = game.turnNo + 1;
  const drop = nt >= DROP_FROM && (nt - DROP_FROM) % DROP_EVERY === 0 ? makeDrop(nt) : null;
  emit('turn:ended', { next: n, wind: w, ps, drop, crates: snapshotCrates(), stats: snapshotStats() });
  beginTurn(n, w, drop);
}

// estatísticas de XP (a máquina com autoridade vê tudo, então a dela vale no online)
export const snapshotStats = () => game.stats.map(s => ({ ...s }));
export function applyStats(list) { if (Array.isArray(list)) game.stats = list.map(s => ({ ...s })); }

// física de um frame: jogadores, tiros, caixas e mar subindo
export function stepWorld(canCollect) {
  game.players.forEach(physPlayer);
  stepShots();
  if (game.phase !== 'over') { updateCrates(canCollect); stepFlames(canCollect); }
  if (game.seaY > game.seaTarget) game.seaY = Math.max(game.seaTarget, game.seaY - SEA_SPEED);
}
