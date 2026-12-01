// Regras e números ajustáveis do jogo.
// Unidades do "mundo": 1000x560 px lógicos, 60 atualizações por segundo.

export const W = 1000, H = 560;
export const FPS = 60;

// física dos tiros
export const GRAVITY = 0.25, VMAX = 17, WIND_K = 0.0045, SUB = 6;

// turnos
export const TURN_TIME = 25;     // segundos por rodada
export const BANNER_TIME = 60;   // frames do aviso "Vez de ..."
export const REPO_TIME = 120;    // frames (2 s) para se reposicionar após atirar

// suprimentos: caem na rodada DROP_FROM e depois a cada DROP_EVERY rodadas
export const DROP_FROM = 8, DROP_EVERY = 3;

// mar e morte súbita: a partir de SUDDEN_FROM o mar sobe SEA_RISE px por rodada
export const SEA_Y0 = 462, SUDDEN_FROM = 16, SEA_RISE = 14, SEA_MIN = 140, SEA_SPEED = 0.3;

// queda e empurrão
export const FALL_SAFE = 7, FALL_DMG = 6;  // acima desta velocidade de impacto, FALL_DMG de dano por unidade
export const KNOCK = 0.21;                 // força do empurrão por ponto de dano da arma

// CPU: chance de a CPU mirar um tiro certeiro em cada nível (não é mostrada ao jogador)
export const LEVELS = [
  { n: 'Fácil', hit: .20 }, { n: 'Médio', hit: .35 }, { n: 'Difícil', hit: .55 }, { n: 'Expert', hit: .80 },
];

// armas (tecla = número do item)
export const ITEMS = { 1: 'Triplo', 2: 'Duplo', 3: 'Bomba', 4: 'Granada', 5: 'Broca', 6: 'Teleporte', 7: 'Fragmentação' };
export const ITEM_KEYS = [1, 2, 3, 4, 5, 6, 7];
export const START_ITEMS = { 1: 2, 2: 2, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1 };
export const CPU_ITEMS = [1, 2, 3, 7];  // só armas que caem onde a mira calculou

export const SHOT = {
  normal: { r: 28, dmg: 38 },
  triple: { r: 20, dmg: 22, spread: 6 },
  doubleDelay: 25,                         // frames entre os dois tiros do duplo
  bomb: { r: 46, dmg: 55 },
  grenade: { r: 32, dmg: 42, fuse: 150 },  // explode 2,5 s depois do disparo
  drill: { r: 30, dmg: 40, len: 80, tunnel: 8 },
  frag: { r: 24, dmg: 26 },
  shard: { r: 16, dmg: 14 },
};
// fragmentos: ângulos e velocidades fixos (sem sorteio) para o online simular igual nas duas máquinas
export const SHARDS = [[-150, 3.4], [-120, 4.2], [-90, 4.8], [-60, 4.2], [-30, 3.4]];
