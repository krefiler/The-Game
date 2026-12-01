import { makeRng } from '../core/math.js';
import { VW, VH, bc, clock, bay, hash, rgb } from './pixels.js';
import { camBX, camBY } from './camera.js';

// Fundo: céu, sol, lua, ilhas distantes, oceano distante, estrelas, nuvens e vaga-lumes.
export const HZ = 176;                         // linha do horizonte no buffer
export const SUN = { x: 330, y: HZ - 58, r: 20 };  // sol de fim de tarde, acima da linha média do terreno

let bgc = null, stars = [], clouds = [], motes = [];

export function genBackground(seed) {
  const rng = makeRng(seed ^ 0x5bd1e995);   // fluxo próprio, separado do terreno
  bgc = document.createElement('canvas'); bgc.width = VW; bgc.height = VH;
  const c = bgc.getContext('2d'), img = c.createImageData(VW, VH), d = img.data;
  const put = (x, y, col) => { if (x < 0 || y < 0 || x >= VW || y >= VH) return; const o = (y * VW + x) * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255; };
  const mix = (x, y, col, a) => { if (x < 0 || y < 0 || x >= VW || y >= VH) return; const o = (y * VW + x) * 4; for (let k = 0; k < 3; k++) d[o + k] = Math.round(d[o + k] + (col[k] - d[o + k]) * a); d[o + 3] = 255; };
  const grad = (y0, y1, stops) => {
    for (let y = y0; y < y1; y++) {
      const t = (y - y0) / Math.max(1, y1 - y0 - 1) * (stops.length - 1), i = Math.floor(t), f = t - i;
      for (let x = 0; x < VW; x++) put(x, y, stops[Math.min(stops.length - 1, i + (f > bay(x, y) ? 1 : 0))]);
    }
  };

  // céu: índigo estrelado no alto até o dourado do horizonte
  grad(0, HZ, [[16, 18, 62], [22, 30, 90], [34, 48, 124], [54, 76, 160], [88, 104, 192], [138, 128, 206], [192, 146, 194], [232, 166, 170], [252, 196, 156], [255, 224, 170]]);
  // brilho largo do sol (achatado, como névoa quente)
  for (let y = 0; y < HZ; y++) for (let x = SUN.x - 150; x < SUN.x + 150; x++) {
    const r = Math.hypot(x - SUN.x, (y - SUN.y) * 1.6);
    if (r < 150) mix(x, y, [255, 216, 166], .42 * (1 - r / 150) ** 2);
  }
  // raios de luz saindo do sol
  for (const ang of [-2.7, -2.35, -2.0, -1.2, -.82, -.45]) for (let r = 26; r < 230; r++) for (let w = -4; w <= 4; w++) {
    const x = Math.round(SUN.x + Math.cos(ang) * r - Math.sin(ang) * w), y = Math.round(SUN.y + Math.sin(ang) * r + Math.cos(ang) * w);
    if (y < HZ && bay(x, y) < .5) mix(x, y, [255, 240, 210], .10 * (1 - r / 230) * (1 - Math.abs(w) / 5));
  }
  // sol
  for (let y = SUN.y - SUN.r - 2; y < HZ; y++) for (let x = SUN.x - SUN.r - 2; x <= SUN.x + SUN.r + 2; x++) {
    const r = Math.hypot(x - SUN.x, y - SUN.y);
    if (r < SUN.r - 6) put(x, y, [255, 252, 232]); else if (r < SUN.r - 2) put(x, y, [255, 238, 176]); else if (r < SUN.r) put(x, y, [255, 208, 124]);
  }
  // faixas finas de nuvem cruzando o sol
  for (const [yy, len, col] of [[SUN.y - 13, 46, [246, 176, 158]], [SUN.y - 5, 74, [236, 158, 160]], [SUN.y + 2, 56, [226, 146, 166]]])
    for (let x = SUN.x - len; x < SUN.x + len; x++) {
      if (hash(x, yy) < .9) put(x, yy, col);
      if (Math.abs(x - SUN.x) < len * .7) put(x, yy + 1, [206, 136, 170]);
    }
  // lua crescente com halo
  const M = { x: 84, y: 36, r: 11 };
  for (let y = M.y - 22; y < M.y + 22; y++) for (let x = M.x - 22; x < M.x + 22; x++) {
    const d1 = Math.hypot(x - M.x, y - M.y), d2 = Math.hypot(x - M.x - 5, y - M.y + 3);
    if (d1 < M.r && d2 >= M.r - 1) put(x, y, d1 > M.r - 2 ? [190, 206, 250] : [240, 246, 255]);
    else if (d1 >= M.r && d1 < M.r + 9) mix(x, y, [150, 176, 240], .22 * (1 - (d1 - M.r) / 9));
  }

  // ilhas/falésias de topo plano na névoa (duas camadas; a face voltada para o sol recebe luz)
  const isl = [
    { amp: 52, thr: .35, f: [.010, .027, .07], col: [150, 142, 204], rim: [240, 206, 206], dark: [134, 126, 190], haze: [214, 186, 206] },
    { amp: 30, thr: .55, f: [.016, .039, .09], col: [104, 100, 170], rim: [226, 176, 190], dark: [90, 86, 154], haze: [176, 156, 196] }];
  for (const L of isl) {
    const ph = [rng(0, 6), rng(0, 6), rng(0, 6)];
    const v = x => Math.sin(x * L.f[0] + ph[0]) + Math.sin(x * L.f[1] + ph[1]) * .6 + Math.sin(x * L.f[2] + ph[2]) * .25;
    // perto do sol as falésias ficam baixas, para ele aparecer
    const top = x => { const a = (v(x) - L.thr) * Math.min(1, Math.abs(x - SUN.x) / 70); return a <= 0 ? HZ : Math.round(HZ - Math.min(L.amp, a * L.amp * 2.4)); };
    for (let x = 0; x < VW; x++) {
      const t = top(x); if (t >= HZ) continue;
      const toward = x < SUN.x ? 1 : -1;
      for (let y = t; y < HZ; y++) {
        let col = L.col;
        if (y <= t + 1 || top(x + toward) > y + 1) col = L.rim;
        else if ((y - t) % 8 === 4 && bay(x, y) < .5) col = L.dark;
        if (y > HZ - 8 && bay(x, y) < (y - (HZ - 8)) / 8) col = L.haze;
        put(x, y, col);
      }
    }
  }
  // oceano distante (atrás do terreno), com reflexo do sol e linhas de brilho
  grad(HZ, VH, [[206, 222, 230], [150, 196, 224], [104, 160, 210], [72, 124, 190], [52, 94, 166], [44, 80, 150]]);
  for (let y = HZ + 1; y < VH; y += 2) {
    const spread = 4 + (y - HZ) * 1.7;
    for (let k = 0; k < 3; k++) { const x = Math.round(SUN.x + rng(-1, 1) * spread), len = 2 + (rng(0, 5) | 0); for (let j = 0; j < len; j++) put(x + j, y, [255, 238, 184]); }
  }
  for (let i = 0; i < 90; i++) { const x = rng(0, VW) | 0, y = (HZ + 2 + rng(0, VH - HZ - 2)) | 0, len = 2 + (rng(0, 7) | 0); for (let j = 0; j < len; j++) mix(x + j, y, [236, 248, 255], .55); }
  c.putImageData(img, 0, 0);

  stars = [];
  for (let i = 0; i < 120; i++) {
    const x = rng(0, VW) | 0, y = (rng(0, 1) ** 1.6 * 110) | 0;
    if (Math.hypot(x - M.x, y - M.y) < 22 || Math.hypot(x - SUN.x, y - SUN.y) < 90) continue;
    stars.push({ x, y, ph: rng(0, 6.28), big: rng(0, 1) < .1, teal: rng(0, 1) < .3 });
  }
  // nuvens cúmulo fofas, iluminadas por cima e com sombra lilás embaixo
  clouds = [];
  for (let i = 0; i < 6; i++) {
    const w = rng(56, 118) | 0, h = rng(18, 32) | 0, cc = document.createElement('canvas'); cc.width = w; cc.height = h;
    const k = cc.getContext('2d');
    const circ = [], n = 5 + (rng(0, 1) * 4 | 0);
    for (let j = 0; j < n; j++) { const r = rng(h * .3, h * .55); circ.push({ x: rng(r, w - r), y: h - r - rng(0, h * .3), r }); }
    const ins = (x, y) => y >= 0 && y < h - 2 && circ.some(o => (x - o.x) ** 2 + (y - o.y) ** 2 < o.r * o.r);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (ins(x, y)) {
      const col = !ins(x, y - 2) ? [255, 248, 232] : !ins(x, y - 4) ? [255, 224, 204] : (!ins(x, y + 3) || y > h - 6) ? [164, 142, 206] : !ins(x, y + 6) ? [208, 168, 204] : [244, 198, 198];
      k.fillStyle = rgb(col); k.fillRect(x, y, 1, 1);
    }
    clouds.push({ c: cc, x: rng(-w, VW), y: rng(10, 104) | 0, s: rng(.4, 1), w });
  }
  motes = [];
  for (let i = 0; i < 18; i++) motes.push({ x: rng(0, VW), y: rng(110, 250), ph: rng(0, 6.28) });
}

// nuvens e vaga-lumes seguem o vento
export function animateBackground(wind) {
  const t = clock.t;
  for (const c of clouds) { c.x += (wind * 0.014 + 0.02) * c.s; if (c.x > VW + 4) c.x = -c.w; if (c.x < -c.w - 4) c.x = VW; }
  for (const m of motes) {
    m.x += wind * 0.02 + Math.sin(t * 0.02 + m.ph) * 0.15; m.y += Math.sin(t * 0.013 + m.ph * 2) * 0.12;
    if (m.x > VW) m.x = 0; if (m.x < 0) m.x = VW;
  }
}

// o céu fica parado na tela: é desenhado no canto da câmera, por baixo do mundo
export function drawSky() {
  const t = clock.t, ox = camBX(), oy = camBY();
  bc.save(); bc.translate(ox, oy);
  bc.drawImage(bgc, 0, 0);
  for (const s of stars) {
    const v = Math.sin(t * 0.05 + s.ph); if (v < -0.6) continue;
    bc.fillStyle = v > 0.6 ? (s.teal ? '#bff4ff' : '#fff6e0') : '#9aa6dc'; bc.fillRect(s.x, s.y, 1, 1);
    if (s.big && v > 0.6) {
      bc.fillStyle = 'rgba(255,246,224,.55)'; bc.fillRect(s.x - 1, s.y, 3, 1); bc.fillRect(s.x, s.y - 1, 1, 3);
      if (v > 0.9) { bc.fillStyle = 'rgba(255,246,224,.25)'; bc.fillRect(s.x - 2, s.y, 5, 1); bc.fillRect(s.x, s.y - 2, 1, 5); }
    }
  }
  for (const c of clouds) bc.drawImage(c.c, Math.round(c.x), c.y);
  bc.restore();
}

// vaga-lumes (desenhados em modo 'lighter', por cima de tudo, presos à tela como o céu)
export function drawMotes() {
  const t = clock.t, ox = camBX(), oy = camBY();
  for (const m of motes) {
    const v = (Math.sin(t * 0.08 + m.ph) + 1) / 2; if (v < .2) continue;
    const x = Math.round(m.x) + ox, y = Math.round(m.y) + oy;
    bc.fillStyle = `rgba(255,236,150,${v})`; bc.fillRect(x, y, 1, 1);
    bc.fillStyle = `rgba(255,200,110,${v * .35})`; bc.fillRect(x - 1, y, 3, 1); bc.fillRect(x, y - 1, 1, 3);
  }
}
