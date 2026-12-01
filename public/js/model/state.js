// Estado da partida (só dados). As regras que mudam este estado ficam nos outros módulos do model.
export const game = {
  mode: 'cpu',      // 'cpu' | '2p' | 'online'
  // 'login' | 'menu' | 'character' | 'diff' | 'loadout' | 'lobby' → telas fora da partida
  // 'banner' | 'aim' | 'charging' | 'flying' | 'settle' | 'over' → fases da partida
  phase: 'menu',
  seed: 1,
  rng: null,        // gerador com semente da partida atual
  map: null,        // mapa sorteado ({id, name, w, h} de config.MAPS)
  spawn: null,      // faixas de nascimento de cada time (0 a 1 da largura)
  players: [],
  cur: 0,           // índice do jogador da vez
  turnNo: 0,        // rodada atual (1 = primeira)
  wind: 0,
  timer: 0,         // segundos restantes da rodada
  power: 0, powerDir: 1,
  item: null,       // id da arma escolhida para o próximo tiro (null = tiro normal)
  bannerT: 0, settleT: 0, repoT: 0,
  projectiles: [], pending: [], crates: [],
  flames: [],       // chamas deixadas pelo fogo na grama
  icePlatforms: [], // plataformas de gelo no mar
  seaY0: 0, seaY: 0, seaTarget: 0,   // mar inicial do mapa, altura atual e alvo (morte súbita)
  winner: null,
  cpuLevel: 1,
  balanced: false,  // modo equilibrado (2 jogadores): armaduras sem bônus
  stats: [],        // por jogador: {dmg, seaKO, combos} — base do XP
};

// Sessão online (preenchida pelo controller de rede)
export const session = {
  me: -1,           // meu índice na partida online
  id: '',           // uuid da sessão
  counts: null,     // {online, queue, playing} vindos do servidor
  names: [],        // nomes das contas na partida online
  loadouts: [[], []], looks: [],  // arsenais e visuais validados pelo servidor
};

// Estado da interface (lido pela view, alterado pelos controllers)
export const ui = {
  showHelp: false,
  showTable: false, // tabela de força por distância (tecla T)
  menu: null,       // menu de pausa da partida (Esc): {cursor, confirm} ou null
  msg: '',          // aviso no menu (ex.: "o oponente saiu")
  loadout: null,    // tela de equipamento: {who, tab, cursor, picks, row, look, browse, next...}
  charEdit: null,   // tela própria de personagem: {row, look, browse}
  xpResult: null,   // resumo de XP do fim da partida
  user: null,       // nome da conta logada
  profile: null,    // {xp, level, into, need} do usuário logado
  cursor: 'default',// cursor do mouse sobre o canvas ('pointer' no que é clicável)
  look: { on: false, x: 0, y: 0 }, // vista livre (W A S D / botão direito): centro pedido pelo jogador; on = false → câmera automática
};

export const current = () => game.players[game.cur];
export const isOnline = () => game.mode === 'online';
export const remoteTurn = () => isOnline() && game.cur !== session.me;
// o jogador desta máquina: no online, o meu; contra a CPU, o jogador 1; no 2 jogadores local, quem está na vez.
// A barra de baixo, as réguas e o ângulo ajustável na vez do adversário são sempre dele.
export const localPlayer = () =>
  isOnline() ? game.players[session.me] : game.mode === 'cpu' ? game.players[0] : game.players[game.cur];
export const inMatch = () => !['login', 'menu', 'character', 'diff', 'loadout', 'lobby'].includes(game.phase);

// estatística da partida para o XP (dano causado, inimigos no mar, combinações)
export function addStat(p, key, n = 1) {
  const s = p && game.stats[game.players.indexOf(p)];
  if (s) s[key] += n;
}
