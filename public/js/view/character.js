import { lookOption } from '../config.js';
import { TEAMS } from './palette.js';

/* Personagem em camadas, no estilo dos heróis de RPG em pixel art (referência de estilo, não cópia):
   corpo de 20x26 olhando para a direita, cabelo volumoso com brilho, jaqueta aberta sobre a camisa,
   cachecol na cor do time, calça clara e botas com brilho; passada de corrida em dois quadros.
   Ordem: asas e capa (atrás) → corpo e pernas → armadura → cabelo. As camadas não têm contorno;
   o contorno escuro é gerado em volta do conjunto, então qualquer combinação fica fechada.
   O sprite final tem 28x28: o corpo fica deslocado (OX, OY) para caber asas, rabo de cavalo e contorno. */

export const SPR_W = 28, SPR_H = 28;
const OX = 6, OY = 1;
export const FEET_ROW = 26;                     // linha logo abaixo dos pés no sprite
export const ANCHOR = { r: 16, l: 11 };         // coluna do centro do corpo (virado à direita / à esquerda)
const OUTLINE = [20, 20, 50];

// corpo 20x26: F pele, f pele na sombra, w brilho do olho, e olho, m boca, S/s cachecol (cor do time),
// T/t camisa, J/j jaqueta, b cinto, g fivela, P/p calça, B/n/N bota (cor, sombra, brilho)
const BODY = [
  '....................',
  '....................',
  '....................',
  '.......FFFFFF.......',
  '......FFFFFFFF......',
  '.....FFFFFFFFFF.....',
  '.....FFFFFFFFFFF....',
  '.....fFFFFFFFFFF....',
  '.....fFFFFwFFFwF....',
  '.....fFFFFeFFFeF....',
  '.....fFFFFeFFFeF....',
  '......fFFFFFFmF.....',
  '.......ffFFFFF......',
  '........ffff........',
  '......sSSSSSSs......',
  '.....JJsSSSSsJJ.....',
  '....JJJTTSSTTJJJ....',
  '....JjJTTSTTTJjJ....',
  '....jjJTTTTTTJjj....',
  '....FFjbbbgbbjFF....',
  '......PPPPPPPP......',
];
// pernas: parado e dois quadros de passada
const LEGS = {
  stand: [
    '......PPp..PPP......',
    '......PPp..PPP......',
    '......PPp..PPP......',
    '......BBn..BBBN.....',
    '.....BBBn..BBBBN....',
  ],
  walk1: [
    '......PPp..PPP......',
    '.....PPp...PPP......',
    '.....PPp....PPP.....',
    '....BBn.....BBBN....',
    '....BBn.....BBBBN...',
  ],
  walk2: [
    '......PPPpPPP.......',
    '......PPp.PPP.......',
    '.....PPp..PPP.......',
    '.....BBn..BBBN......',
    '....BBBn..BBBBN.....',
  ],
};
// cabelo: H cor, h sombra, K brilho (o elemental tem dois quadros)
const HAIR = {
  short: [
    [
      '....................',
      '.......HHHH.........',
      '.....HHHHHHHH.......',
      '....HHHHHHKKHH......',
      '...hHHHHHHHHKHH.....',
      '...hHHHHHHHHHHHH....',
      '...hhHHHHHHHHHHH....',
      '...hhHhHHHhHHHH.....',
      '....hh..H...H.......',
      '....h...............',
    ],
  ],
  spiky: [
    [
      '........HH..H.......',
      '....H..HHHHHH.H.....',
      '...HHHHHHHKKHHHH....',
      '..HHHHHHHHHKKHHHH...',
      '.hhHHHHHHHHHHKHHHH..',
      'hhhHHHHHHHHHHHHHH...',
      '.hhhHHHHHHHHHHHHH...',
      '..hhhHHH.HHH.HH.....',
      '...hh.H.............',
      '....h...............',
    ],
  ],
  mohawk: [
    [
      '..........H.........',
      '.........HHH........',
      '........HHHKH.......',
      '.......HHHHKHH......',
      '.......hHHHHHh......',
      '........hhhhh.......',
    ],
  ],
  long: [
    [
      '........HHH.........',
      '......HHHHHHH.......',
      '....HHHHHHHKKHH.....',
      '...HHHHHHHHHKKHH....',
      '..hHHHHHHHHHHHKHH...',
      '..hHHHHHHHHHHHHHH...',
      '..hhHHHHHHHHHHHHH...',
      '..hhHHhHHHhHHHHH....',
      '..hhHH..H...HH......',
      '..hhHH..............',
      '..hhHH..............',
      '..hhhH..............',
      '...hhH..............',
      '...hhh..............',
      '....h...............',
    ],
  ],
  ponytail: [
    [
      '....................',
      '.......HHHH.........',
      '.....HHHHHHHH.......',
      '....HHHHHHKKHH......',
      '...hHHHHHHHHKHH.....',
      '.hHHHHHHHHHHHHHH....',
      'HHhhHHHHHHHHHHHH....',
      'HHhhHhHHHhHHHH......',
      'Hh..hh..H...........',
      'hHh.................',
      '.hH.................',
      '.hh.................',
    ],
  ],
  elemental: [
    [
      '......H....H...H....',
      '.....HH...HH..HH....',
      '....HKH..HKH.HKH....',
      '....HHHHHHHHKKHHH...',
      '...hHHHHHHHHHKHHH...',
      '...hHHHHHHHHHHHHH...',
      '...hhHHHHHHHHHHHh...',
      '...hhHhHHHhHHHH.....',
      '....hh..H...........',
    ],
    [
      '.......H....H...H...',
      '......HH...HH..HH...',
      '.....HKH..HKH.HKH...',
      '....HHHHHHHHKKHHH...',
      '...hHHHHHHHHHKHHH...',
      '...hHHHHHHHHHHHHH...',
      '...hhHHHHHHHHHHHh...',
      '...hhHhHHHhHHHH.....',
      '....hh..H...........',
    ],
  ],
};
// armadura (a partir da linha `from`): A cor, a sombra, g detalhe; F mantém as mãos
const ARMOR_ROWS = {
  leather: { from: 15, rows: [
    '.....aAAgAAgAAa.....',
    '....aAAAgAAgAAAa....',
    '....aAAAAAAAAAAa....',
    '....aaAAAAAAAAaa....',
    '....FFgggggggggFF...',
  ] },
  iron: { from: 14, rows: [
    '..aAAa..ggg...aAAa..',
    '..aAAAaAAAAAAaAAAa..',
    '..aaAAaAAgAAAaAAaa..',
    '....aaAAAAAAAAaa....',
    '....aaaAAAAAAaaa....',
    '....FFaaaaaaaaFF....',
  ] },
  gold: { from: 14, rows: [
    '..gAAg..ggg...gAAg..',
    '..gAAAgAAAAAAgAAAg..',
    '..aaAAgAAgAAAgAAaa..',
    '....aaAAAgAAAAaa....',
    '....aagAAAAAAgaa....',
    '....FFgggggggggFF...',
  ] },
  arcane: { from: 15, rows: [
    '.....AAAgAAgAAA.....',
    '....AAAAAgAAAAAA....',
    '....aAAAAAAAAAAa....',
    '....aaAAAgAAAAaa....',
    '....FFgggggggggFF...',
    '......AAAAAAAA......',
    '......aAAaaAAa......',
  ] },
  legend: { from: 13, rows: [
    '.......gggggg.......',
    '..gAAg.gAAAAg.gAAg..',
    '.gAAAAgAAAAAAgAAAAg.',
    '.gaAAAgAAgAAAgAAAag.',
    '..gaaAAAAgAAAAAaag..',
    '....aaAAAAAAAAaa....',
    '....FFgggggggggFF...',
  ] },
};
// capa na cor do time, atrás do corpo (lado das costas)
const CAPE = { from: 14, rows: [
  '.....C..............',
  '....CC..............',
  '....CCC.............',
  '...CCCC.............',
  '...CCCc.............',
  '..CCCCc.............',
  '..CCCc..............',
  '..CCcc..............',
  '..Ccc...............',
] };
// asas atrás das costas: W cor, w sombra (as de chamas têm dois quadros)
const WINGS_ROWS = {
  feathers: { from: 7, dx: -3, frames: [
    [
      '..W.................',
      '.WWW................',
      'WWWWW...............',
      'WWWWWW..............',
      'wWWWWWW.............',
      '.wWWWWW.............',
      '..wWWWW.............',
      '...wwWW.............',
      '....ww..............',
    ],
  ] },
  bat: { from: 7, dx: -3, frames: [
    [
      '.W..W...............',
      'WWWWWW..............',
      'WwWwWWW.............',
      'W.W.WWWW............',
      '....wWWW............',
      '......WW............',
    ],
  ] },
  flame: { from: 5, dx: -3, frames: [
    [
      '...W................',
      '..WW................',
      '.WwW................',
      '.WwWW...............',
      'WWwwWW..............',
      'WwwWWWW.............',
      '.WwwWWW.............',
      '..WwWWW.............',
      '...WWW..............',
    ],
    [
      '..W.................',
      '...WW...............',
      '..WWw...............',
      '.WWwW...............',
      'WWwwWW..............',
      'WWwwWWW.............',
      '.wWwWWW.............',
      '..wWWWW.............',
      '...WW...............',
    ],
  ] },
};

// cores das armaduras
const ARMOR_PAL = {
  leather: { A: [156, 100, 62], a: [112, 70, 46], g: [214, 170, 96] },
  iron: { A: [178, 186, 202], a: [120, 128, 150], g: [232, 238, 248] },
  gold: { A: [240, 196, 80], a: [190, 138, 48], g: [255, 244, 190] },
  arcane: { A: [104, 80, 190], a: [70, 52, 140], g: [126, 232, 224] },
  legend: { A: [245, 240, 230], a: [200, 170, 90], g: [255, 214, 90] },
};
const WING_PAL = {
  feathers: { W: [245, 245, 255], w: [190, 200, 226] },
  bat: { W: [96, 64, 128], w: [62, 42, 92] },
  flame: { W: [255, 150, 50], w: [255, 222, 96] },
};
// roupa base (igual para todos; a identidade do time fica no cachecol, na capa, na barra de vida e na seta)
const CLOTHES = {
  T: [168, 58, 66], t: [118, 40, 52], J: [60, 80, 138], j: [40, 52, 98], b: [110, 70, 50], g: [230, 190, 100],
  P: [222, 206, 176], p: [170, 152, 126], B: [56, 72, 128], n: [38, 48, 92], N: [118, 146, 214],
};

const shade = (c, k) => c.map(v => Math.round(v * k));
const light = (c, k) => c.map(v => Math.min(255, Math.round(v + (255 - v) * k)));
const hex2rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

// o visual tem animação? (cabelo ou cor elemental, asas de chamas)
export const isAnimated = look => look.hairStyle === 'elemental' || !!lookOption('hairColor', look.hairColor).c2 || look.wings === 'flame';

// legs: 'stand' | 'walk1' | 'walk2'
function build(look, team, frame, legs) {
  const grid = new Array(SPR_W * SPR_H).fill(null);
  const put = (rows, from, dx, pal) => rows.forEach((r, i) => [...r].forEach((ch, x) => {
    const c = pal[ch]; if (!c) return;
    const gx = x + OX + dx, gy = i + from + OY;
    if (gx >= 0 && gx < SPR_W && gy >= 0 && gy < SPR_H) grid[gy * SPR_W + gx] = c;
  }));
  const skin = lookOption('skin', look.skin).c;
  const hc = lookOption('hairColor', look.hairColor), hair = hc.c2 && frame % 2 ? hc.c2 : hc.c;
  const teamMain = hex2rgb(TEAMS[team].main);

  const Wg = WINGS_ROWS[look.wings];
  if (Wg) put(Wg.frames[frame % Wg.frames.length], Wg.from, Wg.dx, WING_PAL[look.wings]);
  if (look.cape === 'cape') put(CAPE.rows, CAPE.from, 0, { C: teamMain, c: shade(teamMain, .7) });
  const bodyPal = {
    ...CLOTHES, F: skin, f: shade(skin, .8), w: [255, 255, 255], e: OUTLINE, m: shade(skin, .65),
    S: teamMain, s: shade(teamMain, .7),
  };
  put(BODY, 0, 0, bodyPal);
  put(LEGS[legs] || LEGS.stand, BODY.length, 0, bodyPal);
  const A = ARMOR_ROWS[look.armor];
  if (A) put(A.rows, A.from, 0, { ...ARMOR_PAL[look.armor], F: skin, f: shade(skin, .8) });
  const H = HAIR[look.hairStyle] || HAIR.short;
  put(H[frame % H.length], 0, 0, { H: hair, h: shade(hair, .7), K: light(hair, .45) });

  // contorno automático: pixel vazio encostado (4 vizinhos) em pixel preenchido
  const out = grid.slice();
  for (let y = 0; y < SPR_H; y++) for (let x = 0; x < SPR_W; x++) {
    if (grid[y * SPR_W + x]) continue;
    const n = (dx, dy) => { const X = x + dx, Y = y + dy; return X >= 0 && X < SPR_W && Y >= 0 && Y < SPR_H && grid[Y * SPR_W + X]; };
    if (n(1, 0) || n(-1, 0) || n(0, 1) || n(0, -1)) out[y * SPR_W + x] = OUTLINE;
  }
  const mk = flip => {
    const c = document.createElement('canvas'); c.width = SPR_W; c.height = SPR_H;
    const k = c.getContext('2d'), img = k.createImageData(SPR_W, SPR_H);
    out.forEach((col, i) => {
      if (!col) return;
      const x = i % SPR_W, y = (i / SPR_W) | 0, o = (y * SPR_W + (flip ? SPR_W - 1 - x : x)) * 4;
      img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
    });
    k.putImageData(img, 0, 0);
    return c;
  };
  return { r: mk(false), l: mk(true) };
}

// cache: o mesmo visual não é montado de novo a cada quadro
const cache = new Map();
export function characterSprite(look, team, frame = 0, legs = 'stand') {
  const f = isAnimated(look) ? frame % 2 : 0;
  const key = JSON.stringify(look) + team + f + legs;
  let s = cache.get(key);
  if (!s) { s = build(look, team, f, legs); cache.set(key, s); if (cache.size > 300) cache.delete(cache.keys().next().value); }
  return s;
}

// cores da aura (a arco-íris muda de cor com o tempo)
export function auraColor(aura, t) {
  if (aura === 'simple') return [200, 240, 255];
  if (aura === 'fire') return [255, 140, 60];
  if (aura === 'ice') return [140, 210, 255];
  if (aura === 'shock') return [255, 230, 90];
  if (aura === 'rainbow') return hsl((t * 3) % 360);
  return null;
}
function hsl(h) {
  const f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (0.6 - 0.4 * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return [f(0), f(8), f(4)];
}
