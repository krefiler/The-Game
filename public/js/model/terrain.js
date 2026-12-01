import { W, H } from '../config.js';
import { emit } from '../core/events.js';

// Terreno destrutível: um mapa de bits W x H (1 = chão).
// ice marca o chão que é gelo temporário (plataformas no mar), para poder derreter depois.
let solid = new Uint8Array(W * H);
let ice = new Uint8Array(W * H);

export const iceAt = (x, y) => {
  x = Math.floor(x); y = Math.floor(y);
  return x >= 0 && x < W && y >= 0 && y < H && ice[y * W + x] === 1;
};

// cria um retângulo de gelo sólido (só onde não há chão)
export function addIce(x0, y0, w, h) {
  x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0));
  const x1 = Math.min(W - 1, x0 + w), y1 = Math.min(H - 1, y0 + h);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * W + x;
    if (!solid[i]) { solid[i] = 1; ice[i] = 1; }
  }
  emit('terrain:changed', { x0, y0, x1, y1 });
}

// derrete o gelo do retângulo
export function removeIce(x0, y0, w, h) {
  x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0));
  const x1 = Math.min(W - 1, x0 + w), y1 = Math.min(H - 1, y0 + h);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * W + x;
    if (ice[i]) { ice[i] = 0; solid[i] = 0; }
  }
  emit('terrain:changed', { x0, y0, x1, y1 });
}

export function solidAt(x, y) {
  x = Math.floor(x); y = Math.floor(y);
  if (x < 0 || x >= W || y < 0 || y >= H) return false;
  return solid[y * W + x] === 1;
}

/* Montagem do mapa (usada por model/maps.js): zera o terreno no tamanho atual (W x H),
   preenche o chão a partir de uma altura por coluna e acrescenta ilhas flutuantes.
   No fim, finishTerrain avisa a view. */
export function clearTerrain() {
  solid = new Uint8Array(W * H);
  ice = new Uint8Array(W * H);
}

// ground(x) = altura (y) da superfície na coluna x; o chão vai dela até o fundo do mapa
export function fillGround(ground) {
  for (let x = 0; x < W; x++)
    for (let y = Math.max(0, ground(x) | 0); y < H; y++) solid[y * W + x] = 1;
}

// ilha flutuante: topo achatado e rocha afinando para baixo
export function fillIsland(cx, cy, rx, ry) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry * 2); y++) {
    const dy = y - cy;
    const half = dy < 0 ? rx * Math.sqrt(Math.max(0, 1 - (dy / ry) ** 2)) : rx * Math.max(0, 1 - dy / (ry * 2)) ** 0.7;
    for (let x = Math.floor(cx - half); x <= cx + half; x++)
      if (x >= 0 && x < W && y >= 0 && y < H) solid[y * W + x] = 1;
  }
}

export const finishTerrain = () => emit('terrain:reset');

// abre um buraco circular
export function carve(cx, cy, r) {
  const r2 = r * r;
  for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(H - 1, Math.ceil(cy + r)); y++)
    for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(W - 1, Math.ceil(cx + r)); x++) {
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy <= r2) { solid[y * W + x] = 0; ice[y * W + x] = 0; }
    }
  emit('terrain:carve', { x: cx, y: cy, r });
}

// primeira linha de chão de cima para baixo na coluna x (H se não houver)
export function surfaceY(x) {
  let y = 0;
  while (y < H && !solidAt(x, y)) y++;
  return y;
}

export function solidCount() {
  let n = 0;
  for (let i = 0; i < solid.length; i++) n += solid[i];
  return n;
}
