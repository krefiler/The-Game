// Ponto de entrada: liga model, view e controllers e roda o laço do jogo a 60 passos por segundo.
import { FPS } from './config.js';
import { game } from './model/state.js';
import { newWorld } from './model/match.js';
import { initView, tickView, render } from './view/renderer.js';
import { minimapToWorld } from './view/minimap.js';
import { bindInput, bindPointer } from './controller/input.js';
import { update, onKeyDown, onKeyUp, isPaused, startGame, dragLook, lookAt } from './controller/game.js';
import { connect } from './controller/network.js';
import { loadProfile, setXp, profile } from './controller/profile.js';

loadProfile();
const canvas = document.getElementById('game');
initView(canvas);
bindInput({ down: onKeyDown, up: onKeyUp });
// mouse: clicar/arrastar no mini mapa leva a vista até lá; arrastar no resto da tela move o mapa
let onMinimap = false;
bindPointer(canvas, {
  down: (x, y) => { const w = minimapToWorld(x, y); onMinimap = !!w; if (w) lookAt(w.x, w.y); },
  drag: (x, y, dx, dy) => {
    if (!onMinimap) { dragLook(dx, dy); return; }
    const w = minimapToWorld(x, y, true); if (w) lookAt(w.x, w.y);
  },
  up: () => { onMinimap = false; },
});
newWorld();   // cenário de fundo do menu
connect();

const STEP = 1000 / FPS;
let last = performance.now(), acc = 0;
function loop(now) {
  acc += Math.min(100, now - last); last = now;
  while (acc >= STEP) {
    if (!isPaused()) { update(); tickView(); }
    acc -= STEP;
  }
  render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// acesso pelo console do navegador, para depurar e testar
// ex.: jogo.start('2p', [['fire','ice'], ['triple']]); jogo.game.players; jogo.setXp(5000)
window.jogo = { game, profile, setXp, start: startGame, step: () => { update(); tickView(); }, render };
