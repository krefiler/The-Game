/* Direção de arte: inspirada no pixel art de Sea of Stars (Sabotage Studio) — pôr do sol dourado sobre
   um mar tropical turquesa, falésias de topo plano na névoa, céu índigo estrelado, luz quente e contornos
   azul-noite. Tudo desenhado no código; nenhum sprite ou personagem do jogo original é usado. */

export const FONT = '"Silkscreen", ui-monospace, monospace';

// cores da interface
export const UI = {
  ink: '#0b1030',        // contorno/fundo escuro
  outline: '#141432',    // contorno dos sprites
  text: '#fff6e0', muted: '#a8bce6', gold: '#f2cf7a', teal: '#7ee8e0',
  dim: '#3c4a86', empty: '#24305e', green: '#7ee06a', yellow: '#ffd86a', red: '#ff6b7a', pink: '#ff9ec0',
};

// time Sol (dourado) e time Lua (azul-lavanda); shot = cores do projétil de cada time
export const TEAMS = [
  { main: '#ffc85a', L: [255, 234, 150], B: [246, 178, 64], D: [190, 104, 48], C: [255, 240, 210], c: [222, 186, 150], S: [232, 80, 80],
    shot: { trail: [[150, 60, 90], [214, 92, 70], [255, 146, 64], [255, 196, 96], [255, 236, 170]], core: '#ffb050', big: '#ff8a4a', glow: [255, 150, 70] } },
  { main: '#a9b8ff', L: [210, 220, 255], B: [130, 140, 238], D: [80, 74, 180], C: [96, 100, 186], c: [62, 62, 142], S: [120, 230, 222],
    shot: { trail: [[60, 56, 140], [86, 100, 206], [110, 160, 236], [160, 214, 255], [226, 244, 255]], core: '#8fcfff', big: '#7a8cff', glow: [120, 170, 255] } },
];

// terreno: grama verde-viva com pontas amarelo-limão, falésia terracota com sombras arroxeadas
export const TC = {
  grassTip: [214, 246, 118], grassHi: [160, 224, 82], grass: [90, 182, 74], grassDk: [40, 122, 86],
  dirtTop: [220, 156, 100], dirt: [170, 104, 86], speck: [194, 130, 96], dirtLight: [246, 192, 124], dirtShadow: [98, 58, 96],
  stone: [196, 130, 106], deep: [132, 78, 94], deeper: [110, 62, 86], under: [38, 30, 74], scorch: [84, 58, 74], scorchTop: [122, 86, 76],
  flowerA: [255, 128, 170], flowerB: [255, 234, 120], flowerC: [236, 246, 255], vine: [52, 140, 92], vineHi: [124, 208, 96],
};
