import { game } from '../model/state.js';
import { BW, BH, bc, clock, hash, rgb } from './pixels.js';
import { SUN } from './background.js';
import { sb } from './terrainView.js';
import { camBX } from './camera.js';

// Mar tropical: turquesa claro na superfície até azul profundo, espuma na costa e brilhos que cintilam.
// A altura acompanha game.seaY (sobe na morte súbita).
const BANDS = [[0, [150, 236, 230]], [2, [86, 208, 218]], [5, [52, 168, 208]], [10, [38, 124, 186]], [16, [30, 88, 154]], [24, [24, 60, 122]]];

export function drawSea() {
  const t = clock.t, seaB = Math.round(game.seaY / 2);
  for (let i = 0; i < BANDS.length; i++) {
    const y0 = seaB + BANDS[i][0], y1 = i + 1 < BANDS.length ? seaB + BANDS[i + 1][0] : BH;
    bc.fillStyle = rgb(BANDS[i][1]); bc.fillRect(0, y0, BW, y1 - y0);
  }
  // transição pontilhada entre as faixas
  for (let i = 1; i < BANDS.length; i++) {
    const y = seaB + BANDS[i][0]; bc.fillStyle = rgb(BANDS[i - 1][1]);
    for (let x = (i & 1); x < BW; x += 2) bc.fillRect(x, y, 1, 1);
  }
  // linha da superfície ondulando
  for (let x = 0; x < BW; x++) {
    const s = Math.sin(x * 0.12 + t * 0.05) + Math.sin(x * 0.05 - t * 0.03) * .6;
    if (s > 0.6) { bc.fillStyle = '#effdff'; bc.fillRect(x, seaB - 1, 1, 1); }
    bc.fillStyle = s > -.3 ? '#d6f8f4' : '#a6ece8'; bc.fillRect(x, seaB, 1, 1);
  }
  // correntes claras deslizando
  bc.fillStyle = 'rgba(190,246,250,.55)';
  for (let i = 0; i < 46; i++) {
    const row = seaB + 3 + ((hash(i, 1) * (BH - seaB - 4)) | 0), len = 2 + ((hash(i, 4) * 6) | 0);
    const x = ((hash(i, 2) * BW + t * (0.15 + hash(i, 3) * 0.3)) % (BW + 10)) | 0;
    bc.fillRect(x - 5, row, len, 1);
  }
  // reflexo dourado do sol
  bc.fillStyle = 'rgb(255,226,150)';
  for (let row = seaB + 1; row < BH; row += 2) {
    const spread = 5 + (row - seaB) * 1.3, ph = Math.floor(t / 10);
    for (let k = 0; k < 2; k++) { const x = camBX() + SUN.x + (hash(row * 3 + k, ph) * 2 - 1) * spread; bc.fillRect(Math.round(x), row, 2 + ((hash(row, k + ph) * 4) | 0), 1); }
  }
  // espuma onde a terra encontra a água
  const ph = t >> 3;
  for (let x = 1; x < BW; x++) {
    if (sb(x, seaB - 1) === sb(x - 1, seaB - 1)) continue;
    for (let k = -5; k <= 5; k++) {
      const fx = x + k;
      if (hash(fx, ph) < .55 - Math.abs(k) * .08) { bc.fillStyle = hash(fx, ph + 9) < .5 ? '#ffffff' : '#c8f4f4'; bc.fillRect(fx, seaB + ((hash(fx, ph + 3) * 2) | 0), 1, 1); }
    }
  }
  // brilhos em forma de estrela
  for (let i = 0; i < 36; i++) {
    const x = (hash(i, 11) * BW) | 0, y = seaB + 3 + ((hash(i, 12) * (BH - seaB - 6)) | 0), v = Math.sin(t * 0.07 + hash(i, 13) * 6.28);
    if (v < 0.35) continue;
    bc.fillStyle = '#ffffff'; bc.fillRect(x, y, 1, 1);
    if (v > 0.85) { bc.fillStyle = 'rgba(255,255,255,.55)'; bc.fillRect(x - 1, y, 3, 1); bc.fillRect(x, y - 1, 1, 3); }
  }
}
