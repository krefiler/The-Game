import { W, H, SCREEN_W, SCREEN_H } from '../config.js';
import { rnd } from '../core/math.js';
import { on } from '../core/events.js';
import { game, ui, inMatch } from '../model/state.js';
import { VW, VH, buf, bc, clock, setHashSeed, resizeBuffer } from './pixels.js';
import { UI, TEAMS } from './palette.js';
import { genBackground, animateBackground, drawSky, preloadScenes } from './background.js';
import { drawTerrain } from './terrainView.js';
import { drawSea } from './sea.js';
import { drawTrails, drawCrate, drawUnit, drawProjectile, drawProjectileGlow, drawFlames } from './entities.js';
import { fx, updateFx, drawEffects, drawEffectGlow, drawTexts, statusParticles } from './fx.js';
import { canvas, ctx, initScreen, txt } from './screen.js';
import { drawOverlay } from './hud.js';
import { preloadHeroes } from './sprites.js';
import { soundTick } from './sound.js';
import { updateCamera, snapCamera, camBX, camBY } from './camera.js';

// View principal: monta o quadro a partir do estado do model. Não altera regras do jogo.

// mapa novo: buffer no tamanho do mapa, céu com a mesma semente e câmera no lugar
on('world:new', ({ seed }) => { resizeBuffer(W, H); setHashSeed(seed); genBackground(seed); snapCamera(); });
on('match:start', () => { snapCamera(); canvas?.focus(); });

export function initView(c) {
  initScreen(c);
  preloadHeroes();
  preloadScenes();
  c.addEventListener('pointerdown', () => c.focus());
  c.focus();
}

// animações da view (60x por segundo, junto com o jogo)
export function tickView() {
  clock.t++;
  animateBackground(game.wind);
  if (inMatch()) game.players.forEach(p => statusParticles(p, clock.t));
  updateFx();
  updateCamera();
  soundTick();
}

function drawWorld() {
  bc.imageSmoothingEnabled = false;
  drawSky();
  drawTerrain(camBX(), camBY());
  if (inMatch()) {
    drawTrails();
    drawFlames();
    game.crates.forEach(drawCrate);
    game.players.forEach(drawUnit);
    game.projectiles.forEach(drawProjectile);
  }
  drawEffects();
  drawSea();
  bc.globalCompositeOperation = 'lighter';
  if (inMatch()) game.projectiles.forEach(drawProjectileGlow);
  drawEffectGlow();
  bc.globalCompositeOperation = 'source-over';
}

// tiro acima da tela: setinha na borda de cima, na cor do time, para não perder o tiro de vista
function drawOffscreenShots() {
  const ox = camBX() * 2, oy = camBY() * 2;
  for (const b of game.projectiles) {
    const x = Math.round((b.x - ox) / 2) * 2;
    if (b.y >= oy || x < 8 || x > SCREEN_W - 8) continue;
    ctx.fillStyle = UI.ink; ctx.fillRect(x - 8, 2, 16, 6); ctx.fillRect(x - 6, 8, 12, 4); ctx.fillRect(x - 4, 12, 8, 4);
    ctx.fillStyle = TEAMS[b.owner.team].main; ctx.fillRect(x - 6, 4, 12, 4); ctx.fillRect(x - 4, 8, 8, 2); ctx.fillRect(x - 2, 10, 4, 2);
  }
}

export function render() {
  drawWorld();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = UI.ink; ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  const s = fx.shake, sx = s ? Math.round(rnd(-s, s)) * 2 : 0, sy = s ? Math.round(rnd(-s, s)) * 2 : 0;
  ctx.drawImage(buf, camBX(), camBY(), VW, VH, sx, sy, SCREEN_W, SCREEN_H);
  drawTexts(txt, ctx, camBX() * 2, camBY() * 2);
  if (inMatch()) drawOffscreenShots();
  drawOverlay();
  canvas.style.cursor = ui.cursor || 'default';
  if (document.activeElement !== canvas && game.phase !== 'login') txt('clique no jogo para usar o teclado', 500, 470, 16, UI.yellow, 'center');
}
