import { W, H, SCREEN_W, SCREEN_H } from '../config.js';
import { clamp } from '../core/math.js';
import { game, ui, current, inMatch } from '../model/state.js';
import { clock } from './pixels.js';

/* Câmera: qual pedaço do mapa aparece na tela (SCREEN_W x SCREEN_H px do mundo).
   Segue o tiro em voo; depois fica na explosão até a vez passar; na vez de alguém, mostra o jogador
   com mais espaço à frente do cano. W A S D (ui.look) desloca a vista. No menu, passeia pelo mapa. */
export const cam = { x: 0, y: 0 };
let focus = null;   // último ponto acompanhado (tiro/explosão)

const maxX = () => Math.max(0, W - SCREEN_W), maxY = () => Math.max(0, H - SCREEN_H);

function target() {
  if (!inMatch()) {   // menu: passeio lento de um lado ao outro, mostrando o mar
    return { x: maxX() * (0.5 + 0.5 * Math.sin(clock.t * 0.0015)), y: maxY() };
  }
  if (ui.look.on) return { x: ui.look.x - SCREEN_W / 2, y: ui.look.y - SCREEN_H / 2 };   // vista livre (W A S D)
  const shots = game.projectiles;
  if (shots.length) {
    const b = shots.find(s => s.trail) || shots[0];
    focus = { x: b.x, y: b.y };
  }
  const p = current();
  const ph = game.phase;
  let fx, fy;
  if (focus && (shots.length || ph === 'flying' || ph === 'settle')) { fx = focus.x; fy = focus.y; }
  else { focus = null; fx = p ? p.x + p.dir * 180 : W / 2; fy = p ? p.y - 60 : H / 2; }
  return { x: fx - SCREEN_W / 2, y: fy - SCREEN_H / 2 };
}

// chamado 60x por segundo pela view
export function updateCamera() {
  const t = target(), k = game.projectiles.length ? 0.2 : 0.1;
  cam.x += (clamp(t.x, 0, maxX()) - cam.x) * k;
  cam.y += (clamp(t.y, 0, maxY()) - cam.y) * k;
}

// mapa novo: a câmera pula direto para o alvo
export function snapCamera() {
  focus = null;
  const t = target();
  cam.x = clamp(t.x, 0, maxX()); cam.y = clamp(t.y, 0, maxY());
}

// canto da câmera em pixels do buffer (inteiros, para a pixel art não borrar)
export const camBX = () => Math.round(cam.x / 2);
export const camBY = () => Math.round(cam.y / 2);

// ponto do mundo sob um ponto da tela (o mouse), considerando a câmera
export const screenToWorld = pt => ({ x: pt.x + camBX() * 2, y: pt.y + camBY() * 2 });
