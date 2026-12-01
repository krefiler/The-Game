import { SEA_Y0 } from '../config.js';

// Estado da partida (só dados). As regras que mudam este estado ficam nos outros módulos do model.
export const game = {
  mode: 'cpu',      // 'cpu' | '2p' | 'online'
  // 'menu' | 'diff' | 'lobby'                  → telas fora da partida
  // 'banner' | 'aim' | 'charging' | 'flying' | 'settle' | 'over' → fases da partida
  phase: 'menu',
  seed: 1,
  rng: null,        // gerador com semente da partida atual
  players: [],
  cur: 0,           // índice do jogador da vez
  turnNo: 0,        // rodada atual (1 = primeira)
  wind: 0,
  timer: 0,         // segundos restantes da rodada
  power: 0, powerDir: 1,
  item: null,       // arma escolhida para o próximo tiro
  bannerT: 0, settleT: 0, repoT: 0,
  projectiles: [], pending: [], crates: [],
  seaY: SEA_Y0, seaTarget: SEA_Y0,
  winner: null,
  cpuLevel: 1,
};

// Sessão online (preenchida pelo controller de rede)
export const session = {
  me: -1,           // meu índice na partida online
  id: '',           // uuid da sessão
  counts: null,     // {online, queue, playing} vindos do servidor
};

// Estado da interface (lido pela view, alterado pelos controllers)
export const ui = {
  showHelp: false,
  msg: '',          // aviso no menu (ex.: "o oponente saiu")
};

export const current = () => game.players[game.cur];
export const isOnline = () => game.mode === 'online';
export const remoteTurn = () => isOnline() && game.cur !== session.me;
export const inMatch = () => !['menu', 'diff', 'lobby'].includes(game.phase);
