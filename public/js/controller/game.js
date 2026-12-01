import { FPS } from '../config.js';
import { on, emit } from '../core/events.js';
import { game, session, ui, current, isOnline, remoteTurn, inMatch } from '../model/state.js';
import { startMatch, endTurn, stepWorld } from '../model/match.js';
import { walk, airborne } from '../model/players.js';
import { fire, shotsActive } from '../model/weapons.js';
import { keys, holdingLeft, holdingRight } from './input.js';
import { cpuBeginTurn, cpuStep, cpuReset } from './cpu.js';
import { joinQueue, leaveOnline, requestRematch, sendState, sendTimeout } from './network.js';

// Fluxo do jogo: menus, fases da rodada (vez → mira → força → tiro → acomodação) e controle do jogador local.

let frame = 0;

on('match:start', () => { ui.msg = ''; cpuReset(); });

export function startGame(mode) {
  if (mode !== 'online' && isOnline()) leaveOnline();
  startMatch(mode);
}

// instruções abertas pausam o jogo local (no online não dá para pausar o oponente)
export const isPaused = () => ui.showHelp && !isOnline();

const humanTurn = () => current() && !current().cpu && !remoteTurn();
const canCollect = () => !isOnline() || game.cur === session.me;

function walkKeys(p, cost) {
  if (holdingLeft()) walk(p, -1.2, cost);
  else if (holdingRight()) walk(p, 1.2, cost);
}

// jogador humano nesta máquina: andar e mirar (fase 'aim') ou carregar a força (fase 'charging')
function humanStep(p) {
  if (game.phase === 'aim') {
    walkKeys(p, 0.4);
    p.moving = (holdingLeft() || holdingRight()) && p.stamina > 0;
    if (keys.ArrowUp) p.angle = Math.min(90, p.angle + 0.6);
    if (keys.ArrowDown) p.angle = Math.max(0, p.angle - 0.6);
  } else if (game.phase === 'charging') {
    p.moving = false;
    game.power += 1.2 * game.powerDir;
    if (game.power >= 100) { game.power = 100; game.powerDir = -1; }
    if (game.power <= 0) { game.power = 0; game.powerDir = 1; }
  }
}

// um passo de 1/60 s
export function update() {
  frame++;
  if (!inMatch()) return;
  stepWorld(canCollect());
  const p = current(), ph = game.phase;

  if (ph === 'banner') {
    if (--game.bannerT <= 0) { game.phase = 'aim'; if (p.cpu) cpuBeginTurn(p); }
  }
  else if (ph === 'aim' || ph === 'charging') {
    if (remoteTurn()) return;                 // turno do oponente: o estado chega pela rede
    if (!p.alive) { game.phase = 'settle'; game.settleT = 30; return; }
    game.timer -= 1 / FPS;
    if (game.timer <= 0) {
      if (ph === 'charging') fire(p, game.power);
      else { emit('turn:timeout', { p }); game.phase = 'settle'; game.settleT = 20; if (isOnline()) sendTimeout(); }
      return;
    }
    p.cpu ? cpuStep(p) : humanStep(p);
    if (isOnline() && frame % 2 === 0 && (game.phase === 'aim' || game.phase === 'charging')) sendState(p);
  }
  else if (ph === 'flying') {
    // reposicionamento: 2 s de movimento livre após o tiro (só quem atirou, na própria máquina)
    if (game.repoT > 0) {
      game.repoT--;
      if (p.alive && !p.cpu && !remoteTurn()) {
        walkKeys(p, 0);
        p.moving = holdingLeft() || holdingRight();
        if (isOnline() && frame % 2 === 0) sendState(p);
      }
    }
    if (!shotsActive() && game.repoT <= 0) { game.phase = 'settle'; game.settleT = 45; }
  }
  else if (ph === 'settle') {
    // no online, o fim do turno é decidido pela máquina do dono do turno (chega via 'turn'/'over')
    if (--game.settleT <= 0 && game.players.every(q => !airborne(q)) && !remoteTurn()) endTurn();
  }
}

export function onKeyDown(code) {
  if (code === 'Digit0' || code === 'Numpad0') { ui.showHelp = !ui.showHelp; return; }
  if (ui.showHelp) { if (code === 'Escape') ui.showHelp = false; return; }
  const ph = game.phase;

  if (ph === 'menu') {
    if (code === 'Digit1') game.phase = 'diff';
    if (code === 'Digit2') startGame('2p');
    if (code === 'Digit3') joinQueue();
    return;
  }
  if (ph === 'diff') {
    const lv = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 }[code];
    if (lv != null) { game.cpuLevel = lv; startGame('cpu'); }
    else if (code === 'Escape') game.phase = 'menu';
    return;
  }
  if (ph === 'lobby') { if (code === 'Escape') { leaveOnline(); game.phase = 'menu'; } return; }
  if (ph === 'over') {
    if (code === 'Escape') { if (isOnline()) leaveOnline(); game.phase = 'menu'; }
    else if (code === 'KeyR' || code === 'Enter') isOnline() ? requestRematch() : startGame(game.mode);
    return;
  }

  if (!humanTurn()) return;
  if (code === 'Space' && ph === 'aim') { game.phase = 'charging'; game.power = 0; game.powerDir = 1; }
  const k = { Digit1: 1, Digit2: 2, Digit3: 3, Digit4: 4, Digit5: 5, Digit6: 6, Digit7: 7 }[code];
  if (k && ph === 'aim') { const p = current(); game.item = game.item === k ? null : (p.items[k] > 0 ? k : game.item); }
}

export function onKeyUp(code) {
  if (code === 'Space' && game.phase === 'charging' && humanTurn()) fire(current(), game.power);
}
