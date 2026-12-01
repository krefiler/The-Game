// Buffer de pixel art: o mundo é desenhado em 500x280 e ampliado 2x na tela.
export const BW = 500, BH = 280;

export const buf = document.createElement('canvas');
buf.width = BW; buf.height = BH;
export const bc = buf.getContext('2d');

// relógio das animações (avança 60x por segundo junto com o jogo)
export const clock = { t: 0 };

// ruído determinístico por pixel, com semente do mapa (texturas, flores, brilhos)
let hashSeed = 1;
export function setHashSeed(s) { hashSeed = s; }
export function hash(x, y) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + hashSeed) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// pontilhado ordenado (Bayer 4x4) para gradientes em pixel art
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
export const bay = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

export const rgb = a => `rgb(${a[0]},${a[1]},${a[2]})`;

export function fillCircle(cx, cy, r, style) {
  bc.fillStyle = style; cx = Math.round(cx); cy = Math.round(cy);
  for (let dy = -Math.floor(r); dy <= r; dy++) {
    const w = Math.floor(Math.sqrt(r * r - dy * dy));
    bc.fillRect(cx - w, cy + dy, w * 2 + 1, 1);
  }
}
