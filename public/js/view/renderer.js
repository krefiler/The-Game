import { W, H } from '../config.js';
import { rnd } from '../core/math.js';
import { on } from '../core/events.js';
import { game, ui, inMatch } from '../model/state.js';
import { BW, BH, buf, bc, clock, setHashSeed } from './pixels.js';
import { UI } from './palette.js';
import { genBackground, animateBackground, drawSky, drawMotes } from './background.js';
import { drawTerrain } from './terrainView.js';
import { drawSea } from './sea.js';
import { drawTrails, drawCrate, drawUnit, drawProjectile, drawProjectileGlow, drawFlames } from './entities.js';
import { fx, updateFx, drawEffects, drawEffectGlow, drawTexts, statusParticles } from './fx.js';
import { canvas, ctx, initScreen, txt } from './screen.js';
import { drawOverlay } from './hud.js';

// View principal: monta o quadro a partir do estado do model. Não altera regras do jogo.

on('world:new', ({ seed }) => { setHashSeed(seed); genBackground(seed); });
on('match:start', () => canvas?.focus());

export function initView(c) {
  initScreen(c);
  c.addEventListener('pointerdown', () => c.focus());
  c.focus();
}

// animações da view (60x por segundo, junto com o jogo)
export function tickView() {
  clock.t++;
  animateBackground(game.wind);
  if (inMatch()) game.players.forEach(p => statusParticles(p, clock.t));
  updateFx();
}

function drawWorld() {
  bc.imageSmoothingEnabled = false;
  drawSky();
  drawTerrain();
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
  drawMotes();
  bc.globalCompositeOperation = 'source-over';
}

export function render() {
  drawWorld();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = UI.ink; ctx.fillRect(0, 0, W, H);
  const s = fx.shake, sx = s ? Math.round(rnd(-s, s)) * 2 : 0, sy = s ? Math.round(rnd(-s, s)) * 2 : 0;
  ctx.drawImage(buf, 0, 0, BW, BH, sx, sy, W, H);
  drawTexts(txt, ctx);
  drawOverlay();
  canvas.style.cursor = ui.cursor || 'default';
  if (document.activeElement !== canvas && game.phase !== 'login') txt('clique no jogo para usar o teclado', 500, 470, 16, UI.yellow, 'center');
}
