import { W, H, SCREEN_W, SCREEN_H, RULER } from '../config.js';
import { on } from '../core/events.js';
import { game, current, inMatch, localPlayer } from '../model/state.js';
import { solidAt, iceAt } from '../model/terrain.js';
import { clock } from './pixels.js';
import { TEAMS, UI } from './palette.js';
import { ctx, txt, panel } from './screen.js';
import { cam, camBX } from './camera.js';

/* Mini mapa (canto superior direito): o mapa inteiro em miniatura, com jogadores, caixas, tiros
   e o retângulo do que aparece na tela. Embaixo, a régua de distância de 1 a 10 sai do jogador da vez
   para o lado em que ele está virado (1 unidade = RULER.unit px; 10 = uma tela de largura).
   No alto, a distância horizontal até o inimigo, na mesma unidade. */

const PX = 736, PY = 64, PW = 252;   // painel
const MW = PW - 24;                    // largura do mini mapa
const mmc = document.createElement('canvas');
const mctx = mmc.getContext('2d');
let dirty = true;

const mh = () => Math.round(MW * H / W);   // altura do mini mapa (segue a proporção do mapa)

for (const ev of ['terrain:reset', 'terrain:carve', 'terrain:changed']) on(ev, () => { dirty = true; });

// silhueta do terreno: grama na borda de cima, terra no resto, gelo em azul claro
function rebuild() {
  dirty = false;
  const w = MW, h = mh();
  if (mmc.width !== w || mmc.height !== h) { mmc.width = w; mmc.height = h; }
  const img = mctx.createImageData(w, h), d = img.data, sx = W / w, sy = H / h;
  for (let x = 0; x < w; x++) {
    const wx = (x + .5) * sx;
    let above = false;
    for (let y = 0; y < h; y++) {
      const wy = (y + .5) * sy;
      if (!solidAt(wx, wy)) { above = false; continue; }
      const c = iceAt(wx, wy) ? [191, 240, 255] : !above ? [160, 224, 82] : [170, 104, 86];
      const o = (y * w + x) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
      above = true;
    }
  }
  mctx.putImageData(img, 0, 0);
}

// inimigo vivo mais perto do jogador p
function nearestEnemy(p) {
  let best = null;
  for (const q of game.players) if (q !== p && q.alive && (!best || Math.abs(q.x - p.x) < Math.abs(best.x - p.x))) best = q;
  return best;
}

const fmt = v => v.toFixed(1).replace('.', ',');
// desnível até o alvo, em unidades da régua: positivo = alvo mais baixo que o atirador
export const heightTo = (p, foe) => (foe.y - p.y) / RULER.unit;
const heightLabel = hd => Math.abs(hd) < 0.05 ? 'mesma altura' : `alvo ${fmt(Math.abs(hd))} ${hd > 0 ? 'abaixo' : 'acima'}`;

export function drawMinimap() {
  if (dirty) rebuild();
  const h = mh(), x0 = PX + 12, y0 = PY + 30, ph = h + 80;
  const k = MW / W, mx = x => x0 + x * k, my = y => y0 + y * (h / H);
  const p = localPlayer() || current();   // medidas sempre a partir do meu jogador

  panel(PX, PY, PW, ph);
  txt(game.map?.name || '', PX + 14, PY + 17, 10, UI.gold);
  const foe = p && p.alive ? nearestEnemy(p) : null;
  if (foe) {
    txt('ALVO ' + fmt(Math.abs(foe.x - p.x) / RULER.unit), PX + PW - 14, PY + 17, 10, UI.teal, 'right');
    // desnível (entra na fórmula da força 95: + desnível × distância ÷ HEIGHT_DIV; na tabela, muda a linha)
    const hd = heightTo(p, foe);
    txt('desnível ' + (hd > 0.05 ? '+' : hd < -0.05 ? '−' : '') + fmt(Math.abs(hd)) + '  ·  ' + heightLabel(hd), PX + PW / 2, PY + ph - 14, 8, UI.muted, 'center');
  }

  // céu, terreno e mar
  ctx.fillStyle = '#1c2a6a'; ctx.fillRect(x0, y0, MW, h);
  ctx.drawImage(mmc, x0, y0);
  const sy = Math.round(my(game.seaY));
  if (sy < y0 + h) {
    ctx.fillStyle = 'rgba(52,168,208,.85)'; ctx.fillRect(x0, sy, MW, y0 + h - sy);
    ctx.fillStyle = '#bff4f0'; ctx.fillRect(x0, sy, MW, 1);
  }

  // o que a tela mostra agora
  ctx.strokeStyle = 'rgba(255,246,224,.75)'; ctx.lineWidth = 1;
  ctx.strokeRect(Math.round(mx(cam.x)) + .5, Math.round(my(cam.y)) + .5, Math.round(SCREEN_W * k) - 1, Math.round(SCREEN_H * (h / H)) - 1);

  // caixas, tiros e jogadores
  for (const c of game.crates) { ctx.fillStyle = '#c8864a'; ctx.fillRect(Math.round(mx(c.x)) - 2, Math.round(my(c.y)) - 4, 4, 4); }
  for (const b of game.projectiles) { ctx.fillStyle = '#fff6d8'; ctx.fillRect(Math.round(mx(b.x)) - 1, Math.max(y0, Math.round(my(b.y))) - 1, 3, 3); }
  for (const q of game.players) {
    if (!q.alive) continue;
    const px = Math.round(mx(q.x)), py = Math.round(my(q.y - 9));
    const blink = q === p && Math.floor(clock.t / 20) % 2;
    ctx.fillStyle = UI.ink; ctx.fillRect(px - 4, py - 4, 8, 8);
    ctx.fillStyle = blink ? '#ffffff' : TEAMS[q.team].main; ctx.fillRect(px - 3, py - 3, 6, 6);
  }

  drawRuler(p, foe, x0, y0, h, mx);
}

// ponto do mundo sob (sx, sy) da tela, se cair no mini mapa (clamp: aceita fora, preso à borda — para arrastar)
export function minimapToWorld(sx, sy, clampIt = false) {
  if (!inMatch() || game.phase === 'over') return null;
  const h = mh(), x0 = PX + 12, y0 = PY + 30;
  let u = (sx - x0) / MW, v = (sy - y0) / h;
  if (!clampIt && (u < 0 || u > 1 || v < 0 || v > 1)) return null;
  u = Math.max(0, Math.min(1, u)); v = Math.max(0, Math.min(1, v));
  return { x: u * W, y: v * H };
}

/* Régua na tela (logo acima da barra de baixo): marcas a cada RULER.unit px a partir do jogador da vez,
   para o lado em que ele está virado. Ela anda junto com o mapa: arraste a tela (ou W A S D) até o inimigo
   e leia a distância. O inimigo ganha uma marca com a distância exata. */
export function drawScreenRuler() {
  const p = localPlayer() || current();   // medidas sempre a partir do meu jogador
  if (!p || !p.alive) return;
  const ox = camBX() * 2, y = 484, dir = p.dir || 1, sx = wx => Math.round(wx - ox);
  const a = sx(p.x), b = sx(Math.max(0, Math.min(W, p.x + dir * RULER.screenMarks * RULER.unit)));
  const l = Math.max(0, Math.min(a, b)), r = Math.min(SCREEN_W, Math.max(a, b));
  if (r > l) { ctx.fillStyle = UI.ink; ctx.fillRect(l, y - 2, r - l, 6); ctx.fillStyle = UI.gold; ctx.fillRect(l, y, r - l, 2); }
  if (a >= 0 && a <= SCREEN_W) { ctx.fillStyle = UI.ink; ctx.fillRect(a - 3, y - 12, 6, 18); ctx.fillStyle = UI.text; ctx.fillRect(a - 1, y - 10, 2, 14); }
  for (let i = 1; i <= RULER.screenMarks; i++) {
    const wx = p.x + dir * i * RULER.unit;
    if (wx < 0 || wx > W) break;
    const x = sx(wx); if (x < -10 || x > SCREEN_W + 10) continue;
    const big = i % 5 === 0;
    ctx.fillStyle = UI.ink; ctx.fillRect(x - (big ? 3 : 2), y - (big ? 12 : 8), big ? 6 : 4, big ? 18 : 12);
    ctx.fillStyle = big ? UI.yellow : UI.gold; ctx.fillRect(x - (big ? 1 : 0), y - (big ? 10 : 6), big ? 2 : 1, big ? 14 : 8);
    txt(String(i), x, y - 20, big ? 14 : 12, big ? UI.yellow : UI.text, 'center');
  }
  const foe = nearestEnemy(p);
  if (foe) {
    const fx = sx(foe.x);
    if (fx >= 0 && fx <= SCREEN_W) {
      const c = TEAMS[foe.team].main;
      ctx.fillStyle = UI.ink; ctx.fillRect(fx - 8, y - 46, 16, 6); ctx.fillRect(fx - 6, y - 40, 12, 4); ctx.fillRect(fx - 4, y - 36, 8, 4);
      ctx.fillStyle = c; ctx.fillRect(fx - 6, y - 44, 12, 4); ctx.fillRect(fx - 4, y - 40, 8, 2); ctx.fillRect(fx - 2, y - 38, 4, 2);
      txt(fmt(Math.abs(foe.x - p.x) / RULER.unit), fx, y - 72, 14, c, 'center');
      const hd = heightTo(p, foe);
      if (Math.abs(hd) >= 0.05) txt((hd > 0 ? 'abaixo ' : 'acima ') + fmt(Math.abs(hd)), fx, y - 56, 10, c, 'center');
    }
  }
}

// régua de 1 a 10 a partir do jogador da vez, para o lado em que ele está virado
function drawRuler(p, foe, x0, y0, h, mx) {
  const ry = y0 + h + 4;
  ctx.fillStyle = UI.ink; ctx.fillRect(x0, ry, MW, 4);
  if (!p || !p.alive) return;
  const dir = p.dir || 1, ox = Math.round(mx(p.x));
  const end = Math.round(mx(Math.max(0, Math.min(W, p.x + dir * RULER.marks * RULER.unit))));
  ctx.fillStyle = UI.gold; ctx.fillRect(Math.min(ox, end), ry + 1, Math.abs(end - ox) + 1, 2);
  ctx.fillStyle = UI.text; ctx.fillRect(ox - 1, ry - 3, 2, 8);   // zero = o jogador
  for (let i = 1; i <= RULER.marks; i++) {
    const wx = p.x + dir * i * RULER.unit;
    if (wx < 0 || wx > W) break;
    const x = Math.round(mx(wx)), big = i % 5 === 0;
    ctx.fillStyle = 'rgba(255,216,106,.22)'; ctx.fillRect(x, y0, 1, h);   // linha-guia sobre o mapa
    ctx.fillStyle = big ? UI.yellow : UI.gold; ctx.fillRect(x - (big ? 1 : 0), ry - (big ? 2 : 0), big ? 2 : 1, big ? 8 : 5);
    txt(String(i), x, ry + 16, 8, big ? UI.yellow : UI.text, 'center');
  }
  // posição do inimigo na régua
  if (foe) {
    const fx = Math.round(mx(foe.x));
    ctx.fillStyle = UI.ink; ctx.fillRect(fx - 4, ry - 6, 8, 4); ctx.fillRect(fx - 2, ry - 2, 4, 2);
    ctx.fillStyle = TEAMS[foe.team].main; ctx.fillRect(fx - 3, ry - 5, 6, 2); ctx.fillRect(fx - 1, ry - 3, 2, 2);
  }
}
