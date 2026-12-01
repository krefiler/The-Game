import { rgb } from './pixels.js';
import { TEAMS } from './palette.js';

// herói chibi (14x14, olhando para a direita): cabelo L/B/D, rosto F, cachecol S, túnica C/c, botas W/K
const UNIT = [
  '....ooooo.....',
  '...oLLLLLoo...',
  '..oLLBBBBLLo..',
  '..oLBBBBBBBBo.',
  '..oBBoFFFFFFo.',
  '..oBBFFFeFFeo.',
  '..oBDFFFeFFeo.',
  '...oDoFFFFFo..',
  '..ooSSSSSSSo..',
  '.oSSCCCCCCSSo.',
  '.oDCCcCCCCcDo.',
  '..occCCCCcco..',
  '..oWWooooWWo..',
  '..oKKo..oKKo..',
];
export const UNIT_H = UNIT.length;

const GRAVE = [
  '..oooo..',
  '.oSSSSo.',
  'oSSssSSo',
  'oSssssSo',
  'oSSssSSo',
  'oSSssSSo',
  'oSSSSSSo',
  'oooooooo',
];

const GRAVE_PAL = { o: [20, 20, 50], S: [150, 140, 176], s: [104, 92, 134] };
const UNIT_PAL = { o: [20, 20, 50], e: [20, 20, 50], F: [255, 214, 172], W: [132, 92, 74], K: [86, 58, 62] };

// gera o sprite virado para a direita (r) e para a esquerda (l)
function makeSprite(rows, pal) {
  const h = rows.length, w = rows[0].length;
  const mk = flip => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const k = c.getContext('2d');
    rows.forEach((r, y) => [...r].forEach((ch, x) => {
      const col = pal[ch]; if (!col) return;
      k.fillStyle = rgb(col); k.fillRect(flip ? w - 1 - x : x, y, 1, 1);
    }));
    return c;
  };
  return { r: mk(false), l: mk(true) };
}

export const SPR_GRAVE = makeSprite(GRAVE, GRAVE_PAL).r;
export const SPR_UNIT = TEAMS.map(t => makeSprite(UNIT, { ...UNIT_PAL, L: t.L, B: t.B, D: t.D, C: t.C, c: t.c, S: t.S }));
