import { FPS, LEVELS, MAX_EQUIP, WEAPON_IDS, CPU_WEAPONS, STATUS } from '../config.js';
import { on, emit } from '../core/events.js';
import { game, session, ui, current, isOnline, remoteTurn, inMatch } from '../model/state.js';
import { startMatch, endTurn, stepWorld } from '../model/match.js';
import { walk, airborne, moveStep, aimStep, canUseSpecials } from '../model/players.js';
import { fire, shotsActive } from '../model/weapons.js';
import { matchXp, cpuLoadout } from '../model/progress.js';
import { keys, holdingLeft, holdingRight } from './input.js';
import { cpuBeginTurn, cpuStep, cpuReset } from './cpu.js';
import { joinQueue, leaveOnline, requestRematch, sendState, sendTimeout } from './network.js';
import { profile, myUnlocked, saveLoadout, addXp } from './profile.js';
import { logout } from './auth.js';
import { LOADOUT, HUD_SLOT, HUD_BAR_Y, inRect } from '../view/layout.js';

// Fluxo do jogo: menus, equipamento, fases da rodada (vez → mira → força → tiro → acomodação),
// controle do jogador local e XP no fim da partida.

let frame = 0;
let xpAwarded = false;
let aimTarget = null;          // mira pelo mouse: {angle, dir} para onde o cano está girando
let mouseCharging = false;     // a força está sendo carregada com o botão do mouse
let lastLoadouts = [[], []];   // para a revanche local

on('match:start', () => { ui.msg = ''; ui.xpResult = null; xpAwarded = false; cpuReset(); });
on('turn:begin', () => { aimTarget = null; mouseCharging = false; });

function startGame(mode, loadouts = lastLoadouts) {
  if (mode !== 'online' && isOnline()) leaveOnline();
  if (mode === 'cpu') loadouts = [loadouts[0], cpuLoadout(game.cpuLevel, CPU_WEAPONS)];
  lastLoadouts = loadouts;
  startMatch(mode, undefined, loadouts, [profile.username]);   // jogador 1 usa o nome da conta
}
export { startGame };

/* ---------- tela de equipamento ---------- */
// next: o que vem depois de confirmar ('cpu' | '2p' | 'online'); no 2p cada jogador escolhe na sua vez
function openLoadout(next) {
  ui.loadout = { next, who: 0, cursor: 0, picks: [...profile.loadout], chosen: [] };
  game.phase = 'loadout';
}

function loadoutKey(code) {
  const L = ui.loadout, cols = 5, n = WEAPON_IDS.length;
  if (code === 'ArrowRight') L.cursor = (L.cursor + 1) % n;
  else if (code === 'ArrowLeft') L.cursor = (L.cursor + n - 1) % n;
  else if (code === 'ArrowDown') L.cursor = (L.cursor + cols) % n;
  else if (code === 'ArrowUp') L.cursor = (L.cursor + n - cols) % n;
  else if (code === 'Space') toggleWeapon(L.cursor);
  else if (code === 'Enter') confirmLoadout();
  else if (code === 'Escape') closeLoadout();
}

// equipa/desequipa a arma i (bloqueadas e o limite de 3 são respeitados)
function toggleWeapon(i) {
  const L = ui.loadout, id = WEAPON_IDS[i];
  if (!myUnlocked().includes(id)) return;
  if (L.picks.includes(id)) L.picks = L.picks.filter(x => x !== id);
  else if (L.picks.length < MAX_EQUIP) L.picks.push(id);
}

function closeLoadout() { ui.loadout = null; game.phase = 'menu'; }

function confirmLoadout() {
  const L = ui.loadout;
  if (L.who === 0) saveLoadout(L.picks);             // o perfil desta máquina guarda a escolha do jogador 1
  L.chosen[L.who] = [...L.picks];
  if (L.next === '2p' && L.who === 0) { L.who = 1; L.cursor = 0; return; }
  ui.loadout = null;
  if (L.next === 'online') joinQueue(L.chosen[0]);
  else startGame(L.next, [L.chosen[0], L.chosen[1] || []]);
}

/* ---------- XP ---------- */
// só conta contra a CPU (jogador 1) e no online (eu); no 2p local não há como saber de quem é o perfil
function awardXp() {
  xpAwarded = true;
  const me = game.mode === 'cpu' ? 0 : game.mode === 'online' ? session.me : -1;
  if (me < 0 || !game.stats[me]) { ui.xpResult = null; return; }
  const mult = game.mode === 'cpu' ? LEVELS[game.cpuLevel].xp : 1;
  const r = matchXp(game.stats[me], game.winner === game.players[me], mult);
  ui.xpResult = { ...r, ...addXp(r.total) };
}

/* ---------- partida ---------- */
// instruções abertas pausam o jogo local (no online não dá para pausar o oponente)
export const isPaused = () => ui.showHelp && !isOnline();

const humanTurn = () => current() && !current().cpu && !remoteTurn();
const canCollect = () => !isOnline() || game.cur === session.me;

function walkKeys(p, cost) {
  if (holdingLeft()) walk(p, -moveStep(p), cost);
  else if (holdingRight()) walk(p, moveStep(p), cost);
}

// mira pelo mouse: o cano gira até o ângulo alvo (rápido, mas congelado gira na metade da velocidade)
const MOUSE_AIM_SPEED = 5;   // múltiplo da velocidade de mira do teclado
function aimFrom(p, pt) {
  const dx = pt.x - p.x, dy = (p.y - 12) - pt.y;
  return {
    dir: Math.abs(dx) < 2 ? p.dir : Math.sign(dx),
    angle: Math.max(0, Math.min(90, Math.atan2(dy, Math.abs(dx)) * 180 / Math.PI)),
  };
}
function turnToAimTarget(p) {
  if (!aimTarget) return;
  p.dir = aimTarget.dir;
  const d = aimTarget.angle - p.angle, step = aimStep(p) * MOUSE_AIM_SPEED;
  p.angle = Math.abs(d) <= step ? aimTarget.angle : p.angle + Math.sign(d) * step;
}

// jogador humano nesta máquina: andar e mirar (fase 'aim') ou carregar a força (fase 'charging')
function humanStep(p) {
  if (game.phase === 'aim') {
    if (holdingLeft() || holdingRight() || keys.ArrowUp || keys.ArrowDown) aimTarget = null;  // teclado assume
    walkKeys(p, 0.4);
    p.moving = (holdingLeft() || holdingRight()) && p.stamina > 0;
    if (keys.ArrowUp) p.angle = Math.min(90, p.angle + aimStep(p));
    if (keys.ArrowDown) p.angle = Math.max(0, p.angle - aimStep(p));
    turnToAimTarget(p);
  } else if (game.phase === 'charging') {
    p.moving = false;
    turnToAimTarget(p);   // termina de girar até onde o jogador clicou
    game.power += 1.2 * game.powerDir * (p.status.shock ? STATUS.shockCharge : 1);  // eletrificado: oscila rápido
    if (game.power >= 100) { game.power = 100; game.powerDir = -1; }
    if (game.power <= 0) { game.power = 0; game.powerDir = 1; }
  }
}

// um passo de 1/60 s
export function update() {
  frame++;
  refreshCursor();
  if (!inMatch()) return;
  stepWorld(canCollect());
  const p = current(), ph = game.phase;

  if (ph === 'over') { if (!xpAwarded) awardXp(); }
  else if (ph === 'banner') {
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

/* ---------- teclado ---------- */
export function onKeyDown(code) {
  if (game.phase === 'login') return;   // o formulário de login cuida do teclado
  if (code === 'Digit0' || code === 'Numpad0') { ui.showHelp = !ui.showHelp; return; }
  if (ui.showHelp) { if (code === 'Escape') ui.showHelp = false; return; }
  const ph = game.phase;

  if (ph === 'menu') {
    if (code === 'Digit1') game.phase = 'diff';
    if (code === 'Digit2') openLoadout('2p');
    if (code === 'Digit3') openLoadout('online');
    if (code === 'Digit4') logout();
    return;
  }
  if (ph === 'diff') {
    const lv = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 }[code];
    if (lv != null) { game.cpuLevel = lv; openLoadout('cpu'); }
    else if (code === 'Escape') game.phase = 'menu';
    return;
  }
  if (ph === 'loadout') { loadoutKey(code); return; }
  if (ph === 'lobby') { if (code === 'Escape') { leaveOnline(); game.phase = 'menu'; } return; }
  if (ph === 'over') {
    if (code === 'Escape') { if (isOnline()) leaveOnline(); game.phase = 'menu'; }
    else if (code === 'KeyR' || code === 'Enter') isOnline() ? requestRematch() : startGame(game.mode);
    return;
  }

  if (!humanTurn()) return;
  if (code === 'Space' && ph === 'aim') startCharging();
  // teclas 1–3: armas equipadas
  const slot = { Digit1: 0, Digit2: 1, Digit3: 2 }[code];
  if (slot != null && ph === 'aim') selectSlot(slot);
}

export function onKeyUp(code) {
  if (code === 'Space' && game.phase === 'charging' && humanTurn() && !mouseCharging) fire(current(), game.power);
}

function startCharging() { game.phase = 'charging'; game.power = 0; game.powerDir = 1; }

// seleciona a arma do slot (de novo = volta ao tiro normal); eletrificado não usa armas especiais
function selectSlot(slot) {
  const p = current(), id = p.loadout[slot];
  if (!id || !canUseSpecials(p)) return;
  game.item = game.item === id ? null : (p.items[id] > 0 ? id : game.item);
}

/* ---------- mouse ---------- */
const canAimNow = () => game.phase === 'aim' && humanTurn();
const slotAt = pt => [0, 1, 2].find(i => inRect(pt, HUD_SLOT(i)));
const cardAt = pt => WEAPON_IDS.findIndex((_, i) => inRect(pt, LOADOUT.card(i)));

// cursor do mouse: mãozinha no que é clicável, mira na vez de atirar
function cursorFor(pt) {
  if (ui.showHelp) return 'pointer';
  if (game.phase === 'loadout') {
    const i = cardAt(pt);
    return (i >= 0 && myUnlocked().includes(WEAPON_IDS[i])) || inRect(pt, LOADOUT.back) || inRect(pt, LOADOUT.ok) ? 'pointer' : 'default';
  }
  if (!canAimNow() && !(game.phase === 'charging' && humanTurn())) return 'default';
  const s = slotAt(pt);
  if (s != null) return current().loadout[s] ? 'pointer' : 'default';
  return pt.y < HUD_BAR_Y ? 'crosshair' : 'default';
}

let lastPt = null;
export function onMouseMove(pt) {
  lastPt = pt;
  ui.cursor = cursorFor(pt);
  if (game.phase === 'loadout') { const i = cardAt(pt); if (i >= 0) ui.loadout.cursor = i; return; }
  if (canAimNow() && pt.y < HUD_BAR_Y) aimTarget = aimFrom(current(), pt);
}

export function onMouseDown(pt) {
  if (ui.showHelp) { ui.showHelp = false; return; }
  if (game.phase === 'loadout') {
    const i = cardAt(pt);
    if (i >= 0) { ui.loadout.cursor = i; toggleWeapon(i); }
    else if (inRect(pt, LOADOUT.ok)) confirmLoadout();
    else if (inRect(pt, LOADOUT.back)) closeLoadout();
    return;
  }
  if (!canAimNow()) return;
  const s = slotAt(pt);
  if (s != null) { selectSlot(s); return; }
  if (pt.y >= HUD_BAR_Y) return;
  // clicou no cenário: mira ali e começa a carregar a força; soltar o botão atira
  aimTarget = aimFrom(current(), pt);
  startCharging(); mouseCharging = true;
}

export function onMouseUp() {
  if (mouseCharging && game.phase === 'charging' && humanTurn()) fire(current(), game.power);
  mouseCharging = false;
}

// o cursor muda sozinho quando a fase muda (ex.: começa a vez) sem o mouse se mexer
export function refreshCursor() { if (lastPt) ui.cursor = cursorFor(lastPt); }
