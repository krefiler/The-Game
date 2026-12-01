import { rgb } from './pixels.js';

// Sprites fixos. O personagem é montado em camadas em character.js.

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

function makeSprite(rows, pal) {
  const h = rows.length, w = rows[0].length;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const k = c.getContext('2d');
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    const col = pal[ch]; if (!col) return;
    k.fillStyle = rgb(col); k.fillRect(x, y, 1, 1);
  }));
  return c;
}

export const SPR_GRAVE = makeSprite(GRAVE, GRAVE_PAL);
