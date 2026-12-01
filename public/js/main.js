// Ponto de entrada: liga model, view e controllers e roda o laço do jogo a 60 passos por segundo.
import { FPS } from './config.js';
import { game } from './model/state.js';
import { newWorld } from './model/match.js';
import { initView, tickView, render } from './view/renderer.js';
import { bindInput } from './controller/input.js';
import { update, onKeyDown, onKeyUp, onMouseMove, onMouseDown, onMouseUp, isPaused, startGame } from './controller/game.js';
import { bindMouse } from './controller/mouse.js';
import { connect } from './controller/network.js';
import { setXp, profile } from './controller/profile.js';
import { initAuth } from './controller/auth.js';

game.phase = 'login';   // até o servidor responder se já existe sessão
initView(document.getElementById('game'));
bindInput({ down: onKeyDown, up: onKeyUp });
bindMouse(document.getElementById('game'), { move: onMouseMove, down: onMouseDown, up: onMouseUp });
newWorld();   // cenário de fundo do menu
connect();
initAuth();   // sessão existente → menu; senão → formulário de login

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
