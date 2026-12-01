import { W, H } from '../config.js';
import { emit } from '../core/events.js';

// Terreno destrutível: um mapa de bits W x H (1 = chão).
let solid = new Uint8Array(W * H);

export function solidAt(x, y) {
  x = Math.floor(x); y = Math.floor(y);
  if (x < 0 || x >= W || y < 0 || y >= H) return false;
  return solid[y * W + x] === 1;
}

// colinas onduladas + 2 ilhas flutuantes
export function genTerrain(rng) {
  solid = new Uint8Array(W * H);
  const p1 = rng(0, 6.28), p2 = rng(0, 6.28), p3 = rng(0, 6.28);
  for (let x = 0; x < W; x++) {
    const h = H * 0.6 + Math.sin(x * 0.0063 + p1) * 70 + Math.sin(x * 0.017 + p2) * 28 + Math.sin(x * 0.045 + p3) * 7;
    for (let y = Math.max(0, h | 0); y < H; y++) solid[y * W + x] = 1;
  }
  for (let i = 0; i < 2; i++) {
    const cx = rng(330, 670), cy = rng(160, 250), rx = rng(50, 90), ry = rng(12, 18);
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1 && x >= 0 && x < W && y >= 0 && y < H) solid[y * W + x] = 1;
    }
  }
  emit('terrain:reset');
}

// abre um buraco circular
export function carve(cx, cy, r) {
  const r2 = r * r;
  for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(H - 1, Math.ceil(cy + r)); y++)
    for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(W - 1, Math.ceil(cx + r)); x++) {
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy <= r2) solid[y * W + x] = 0;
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
