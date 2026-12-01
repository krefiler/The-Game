// Ponto de entrada: liga model, view e controllers e roda o laço do jogo a 60 passos por segundo.
import { FPS } from './config.js';
import { game } from './model/state.js';
import { newWorld } from './model/match.js';
import { initView, tickView, render } from './view/renderer.js';
import { bindInput } from './controller/input.js';
import { update, onKeyDown, onKeyUp, isPaused, startGame } from './controller/game.js';
import { connect } from './controller/network.js';

initView(document.getElementById('game'));
bindInput({ down: onKeyDown, up: onKeyUp });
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

// acesso pelo console do navegador, para depurar e testar (ex.: jogo.start('2p'); jogo.game.players)
window.jogo = { game, start: startGame, step: () => { update(); tickView(); }, render };
