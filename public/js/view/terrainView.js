import { on } from '../core/events.js';
import { solidAt, iceAt } from '../model/terrain.js';
import { BW, BH, VW, VH, bc, bay, hash } from './pixels.js';
import { TC } from './palette.js';
import { scene } from './background.js';

// Textura do terreno: pintada pixel a pixel a partir do mapa do model; só a região de cada cratera é repintada.
const tex = document.createElement('canvas'); tex.width = BW; tex.height = BH;
const tctx = tex.getContext('2d');
let burnt = new Uint8Array(BW * BH);   // marcas de queimado das explosões (só visual)

export const sb = (bx, by) => solidAt(bx * 2, by * 2);   // chão no pixel do buffer

// Cores do terreno conforme o cenário, para combinar com o fundo e com a luz dos heróis:
// - a grama vira a cor do chão do cenário (grama, neve, rocha...); nos cenários só de céu fica a grama padrão;
// - a terra é tingida pela sombra do cenário e recebe um pouco da luz do céu (como os heróis em sprites.js).
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const INK = [20, 16, 40];
const DIRT = ['dirtTop', 'dirt', 'speck', 'dirtLight', 'dirtShadow', 'stone', 'deep', 'deeper', 'scorch', 'scorchTop'];
let P = TC;
function scenePalette() {
  const g = scene.ground, light = scene.light || [255, 255, 255], shade = scene.shade || INK;
  const out = { ...TC };
  if (g) {
    const top = g.top, dark = mix(g.dark, INK, .35);
    Object.assign(out, { grassTip: mix(top, [255, 255, 255], .42), grassHi: mix(top, [255, 255, 255], .2), grass: top,
      grassDk: mix(top, dark, .7), vine: mix(top, dark, .5), vineHi: mix(top, [255, 255, 255], .2) });
  } else {
    for (const k of ['grassTip', 'grassHi', 'grass', 'grassDk', 'vine', 'vineHi']) out[k] = mix(TC[k], light, .14);
  }
  for (const k of DIRT) out[k] = mix(mix(TC[k], g ? g.dark : shade, .4), light, .1);
  out.under = mix(shade, [10, 8, 22], .6);   // a sombra embaixo das saliências, igual ao contorno dos heróis
  return out;
}

function terrainColor(bx, by) {
  const h = hash(bx, by);
  if (iceAt(bx * 2, by * 2)) {   // plataforma de gelo: borda clara, miolo translúcido com reflexos
    if (!sb(bx, by - 1)) return [236, 252, 255];
    if (!sb(bx, by + 1)) return [92, 168, 214];
    return h < .12 ? [214, 246, 255] : (bx + by) % 7 === 0 ? [176, 230, 246] : [140, 210, 238];
  }
  if (sb(bx, by)) {
    let dep = 0; while (dep < 44 && sb(bx, by - dep - 1)) dep++;
    const burn = burnt[by * BW + bx];
    if (by < BH - 1 && !sb(bx, by + 1)) return P.under;
    if (dep === 0) return burn ? P.scorchTop : P.grassHi;
    if (dep <= 2) return burn ? P.scorch : P.grass;
    if (dep === 3) return burn ? P.dirtShadow : P.grassDk;
    if (!sb(bx + 1, by)) return P.dirtLight;
    if (!sb(bx - 1, by)) return P.dirtShadow;
    if (dep <= 5) return P.dirtTop;
    if (dep === 6) return bay(bx, by) < .5 ? P.dirtTop : P.dirt;
    if (hash(bx >> 2, (by + ((bx >> 2) & 1) * 2) >> 2) < 0.015) return (bx & 3) === 0 || (by & 3) === 0 ? P.deep : P.stone;
    if (hash(bx >> 1, by >> 1) < 0.022) return P.speck;
    const band = (by + Math.round(Math.sin(bx * 0.05) * 3)) % 14;
    if (dep > 24 && bay(bx, by) < Math.min(1, (dep - 24) / 18)) return band < 2 ? P.dirtShadow : P.deeper; // escurece com a profundidade
    return band < 2 && bay(bx, by) < .5 ? P.deep : P.dirt;
  }
  if (sb(bx, by + 1) && !burnt[(by + 1) * BW + bx]) {
    if (h < 0.025) return P.flowerA;
    if (h < 0.04) return P.flowerB;
    if (h < 0.05) return P.flowerC;
    if (h < 0.36) return P.grassHi;
  }
  if (!sb(bx, by + 1) && sb(bx, by + 2) && !burnt[(by + 2) * BW + bx] && hash(bx, by + 1) < 0.36 && h < 0.4) return P.grassTip;
  // trepadeiras penduradas sob saliências
  if (hash(bx, 77) < 0.16) {
    const len = 2 + ((hash(bx, 78) * 7) | 0);
    for (let k = 1; k <= len; k++) if (sb(bx, by - k)) { if (!burnt[(by - k) * BW + bx]) return k % 3 === 0 ? P.vineHi : P.vine; break; }
  }
  return null;
}

function paintTerrain(x0, y0, x1, y1) {
  x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(BW - 1, x1); y1 = Math.min(BH - 1, y1);
  const w = x1 - x0 + 1, h = y1 - y0 + 1; if (w <= 0 || h <= 0) return;
  const img = tctx.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = terrainColor(x0 + x, y0 + y); if (!c) continue;
    const o = (y * w + x) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
  }
  tctx.putImageData(img, x0, y0);
}

on('terrain:reset', () => {
  if (tex.width !== BW || tex.height !== BH) { tex.width = BW; tex.height = BH; }   // mapa de outro tamanho
  burnt = new Uint8Array(BW * BH);
  P = scenePalette();
  tctx.clearRect(0, 0, BW, BH);
  paintTerrain(0, 0, BW - 1, BH - 1);
});

on('terrain:carve', ({ x: cx, y: cy, r }) => {
  const bx = cx / 2, by = cy / 2, br = r / 2 + 3;
  for (let y = Math.floor(by - br); y <= by + br; y++) for (let x = Math.floor(bx - br); x <= bx + br; x++) {
    if (x < 0 || y < 0 || x >= BW || y >= BH) continue;
    if ((x - bx) ** 2 + (y - by) ** 2 <= br * br) burnt[y * BW + x] = 1;
  }
  paintTerrain(Math.floor(bx - r / 2) - 3, Math.floor(by - r / 2) - 4, Math.ceil(bx + r / 2) + 3, Math.ceil(by + r / 2) + 17);
});

// gelo criado/derretido: repinta a região (limpa antes, porque pixels podem ter virado vazio)
on('terrain:changed', ({ x0, y0, x1, y1 }) => {
  const bx0 = Math.floor(x0 / 2) - 2, by0 = Math.floor(y0 / 2) - 8, bx1 = Math.ceil(x1 / 2) + 2, by1 = Math.ceil(y1 / 2) + 2;
  tctx.clearRect(bx0, by0, bx1 - bx0 + 1, by1 - by0 + 1);
  paintTerrain(bx0, by0, bx1, by1);
});

// fogo queima a grama (marca de queimado sem abrir buraco)
on('terrain:scorch', ({ x, y }) => {
  const bx = Math.round(x / 2), by = Math.round(y / 2);
  for (let dy = -2; dy <= 3; dy++) for (let dx = -4; dx <= 4; dx++) {
    const px = bx + dx, py = by + dy;
    if (px >= 0 && py >= 0 && px < BW && py < BH) burnt[py * BW + px] = 1;
  }
  paintTerrain(bx - 5, by - 4, bx + 5, by + 6);
});

// desenha só o pedaço que a câmera vê (ox, oy = canto da câmera no buffer)
export function drawTerrain(ox, oy) {
  const w = Math.min(VW, BW - ox), h = Math.min(VH, BH - oy);
  if (w > 0 && h > 0) bc.drawImage(tex, ox, oy, w, h, ox, oy, w, h);
}
