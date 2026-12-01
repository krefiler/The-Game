import { W, H, SCREEN_W, SCREEN_H, FPS, POWER_HOLD, POWER_SPEED, FULL_POWER, AIM_REPEAT_DELAY, AIM_REPEAT_EVERY, LEVELS, MAX_EQUIP, WEAPON_IDS, CPU_WEAPONS, STATUS, LOOK, LOOK_CATS, P2_LOOK } from '../config.js';
import { on, emit } from '../core/events.js';
import { clamp } from '../core/math.js';
import { game, session, ui, current, isOnline, remoteTurn, inMatch, localPlayer } from '../model/state.js';
import { startMatch, endTurn, stepWorld } from '../model/match.js';
import { walk, airborne, moveStep, canUseSpecials } from '../model/players.js';
import { fire, shotsActive } from '../model/weapons.js';
import { matchXp, cpuLoadout, lookUnlocked, validLook } from '../model/progress.js';
import { keys, holdingLeft, holdingRight } from './input.js';
import { cpuBeginTurn, cpuStep, cpuReset } from './cpu.js';
import { joinQueue, leaveOnline, requestRematch, sendState, sendTimeout } from './network.js';
import { profile, myUnlocked, myLevel, saveProfile, addXp } from './profile.js';
import { logout } from './auth.js';
import { LOADOUT, inRect } from '../view/layout.js';

// Fluxo do jogo: menus, equipamento, fases da rodada (vez → mira → força → tiro → acomodação),
// controle do jogador local e XP no fim da partida.

let frame = 0;
let xpAwarded = false;
let lastSetup = {};             // para a revanche local (arsenais, visuais, modo equilibrado)

on('match:start', () => { ui.msg = ''; ui.xpResult = null; xpAwarded = false; cpuReset(); resetLook(); });

/* ---------- olhar o mapa (W A S D, botão direito arrastado, clique no mini mapa) ---------- */
// (ui.look é a vista livre da câmera; não confundir com o "look" do personagem, que é o visual)
// move o centro da vista; volta ao automático quando a vez muda, ao atirar ou ao mexer o jogador
const LOOK_SPEED = 14;
let lookTurn = -1;
function resetLook() { ui.look.on = false; }
on('shot:launched', resetLook);

// liga a vista livre a partir de onde a câmera automática mira (à frente do jogador da vez)
function startLook() {
  if (ui.look.on) return;
  const p = current();
  Object.assign(ui.look, { on: true, x: p ? p.x + p.dir * 180 : W / 2, y: p ? p.y - 60 : H / 2 });
}
// o centro fica dentro do mapa, para a vista não "acumular" além da borda
function setLook(x, y) {
  ui.look.x = clamp(x, SCREEN_W / 2, Math.max(SCREEN_W / 2, W - SCREEN_W / 2));
  ui.look.y = clamp(y, SCREEN_H / 2, Math.max(SCREEN_H / 2, H - SCREEN_H / 2));
}

// arrastar com o botão direito move o mapa junto com o mouse (1 px da tela = 1 px do mundo)
export function dragLook(dx, dy) {
  if (!inMatch()) return;
  startLook(); setLook(ui.look.x - dx, ui.look.y - dy);
}
// centraliza a vista num ponto do mundo (clique no mini mapa)
function lookAt(x, y) {
  if (!inMatch()) return;
  startLook(); setLook(x, y);
}

function lookStep() {
  if (game.turnNo !== lookTurn) { lookTurn = game.turnNo; resetLook(); }
  const dx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), dy = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0);
  if (!dx && !dy) return;
  startLook();
  setLook(ui.look.x + dx * LOOK_SPEED, ui.look.y + dy * LOOK_SPEED);
}

// setup = {loadouts, looks, balanced}; o jogador 1 usa o nome da conta.
// mapId força um mapa (só para testes pelo console); sem ele, cada partida sorteia o seu.
// Pelo console também aceita a lista de arsenais direto: jogo.start('2p', [['fire'], []], 'peak')
function startGame(mode, setup = lastSetup, mapId) {
  if (mode !== 'online' && isOnline()) leaveOnline();
  if (Array.isArray(setup)) setup = { loadouts: setup };
  setup = { loadouts: [[], []], looks: [], ...setup, names: [profile.username] };
  if (mode === 'cpu') setup = { ...setup, loadouts: [setup.loadouts[0], cpuLoadout(game.cpuLevel, CPU_WEAPONS)], balanced: false };
  lastSetup = setup;
  startMatch(mode, undefined, { ...setup, mapId });
}
export { startGame };

/* ---------- tela de equipamento (abas Arsenal e Personagem) ---------- */
// next: o que vem depois de confirmar ('cpu' | '2p' | 'online'); no 2p cada jogador escolhe na sua vez.
// O jogador 2 do modo local não tem conta: usa as liberações do nível da conta, e nada dele é salvo.
function openLoadout(next) {
  ui.loadout = {
    next, who: 0, tab: 'arsenal', cursor: 0, row: 0, browse: {},
    picks: [...profile.loadout], look: { ...profile.look },
    chosen: [], chosenLooks: [], balanced: !!lastSetup.balanced && next === '2p',
  };
  game.phase = 'loadout';
}

function loadoutKey(code) {
  const L = ui.loadout;
  if (code === 'Tab') { switchTab(L.tab === 'arsenal' ? 'char' : 'arsenal'); return; }
  if (code === 'KeyE') { toggleBalanced(); return; }
  if (code === 'Enter') { confirmLoadout(); return; }
  if (code === 'Escape') { closeLoadout(); return; }
  if (L.tab === 'char') { lookKey(L, code); return; }
  const cols = 5, n = WEAPON_IDS.length;
  if (code === 'ArrowRight') L.cursor = (L.cursor + 1) % n;
  else if (code === 'ArrowLeft') L.cursor = (L.cursor + n - 1) % n;
  else if (code === 'ArrowDown') L.cursor = (L.cursor + cols) % n;
  else if (code === 'ArrowUp') L.cursor = (L.cursor + n - cols) % n;
  else if (code === 'Space') toggleWeapon(L.cursor);
}

function switchTab(tab) { ui.loadout.tab = tab; ui.loadout.browse = {}; }

// modo equilibrado: só no 2 jogadores; vale para os dois
function toggleBalanced() { if (ui.loadout.next === '2p') ui.loadout.balanced = !ui.loadout.balanced; }

/* ---------- edição do personagem (aba da partida e tela própria) ----------
   E = editor: {row, look, browse}. look = o que está vestido (só peças liberadas; é o que se salva).
   browse = opção mostrada em cada categoria; se for bloqueada, aparece só na prévia do boneco. */
function lookKey(E, code) {
  const n = LOOK_CATS.length;
  if (code === 'ArrowDown') E.row = (E.row + 1) % n;
  else if (code === 'ArrowUp') E.row = (E.row + n - 1) % n;
  else if (code === 'ArrowRight') cycleLook(E, E.row, 1);
  else if (code === 'ArrowLeft') cycleLook(E, E.row, -1);
}

function cycleLook(E, row, d) {
  const cat = LOOK_CATS[row], opts = LOOK[cat];
  const cur = E.browse[cat] ?? opts.findIndex(o => o.id === E.look[cat]);
  const i = (cur + d + opts.length) % opts.length;
  E.browse[cat] = i;
  if (lookUnlocked(cat, opts[i].id, myLevel())) E.look[cat] = opts[i].id;   // liberada: veste de verdade
}

// clique numa linha do editor: seleciona e, se foi numa seta, troca a opção
function lookClick(E, pt) {
  const r = rowAt(pt);
  if (r < 0) return;
  E.row = r;
  if (inRect(pt, LOADOUT.prev(r))) cycleLook(E, r, -1);
  else if (inRect(pt, LOADOUT.next(r))) cycleLook(E, r, 1);
}

// tela própria de personagem (pelo menu, fora da partida)
function openCharacter() {
  ui.charEdit = { row: 0, browse: {}, look: { ...profile.look }, who: 0 };
  game.phase = 'character';
}
function saveCharacter() {
  saveProfile(profile.loadout, ui.charEdit.look);   // só o que está liberado; o servidor confere de novo
  ui.charEdit = null; ui.msg = 'personagem salvo'; game.phase = 'menu';
}
function closeCharacter() { ui.charEdit = null; game.phase = 'menu'; }
function characterKey(code) {
  if (code === 'Enter') saveCharacter();
  else if (code === 'Escape') closeCharacter();
  else lookKey(ui.charEdit, code);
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
  if (L.who === 0) saveProfile(L.picks, L.look);     // a conta guarda arsenal e visual do jogador 1
  L.chosen[L.who] = [...L.picks];
  L.chosenLooks[L.who] = { ...L.look };
  if (L.next === '2p' && L.who === 0) {              // agora o jogador 2 escolhe
    Object.assign(L, { who: 1, cursor: 0, row: 0, browse: {}, tab: 'arsenal', look: validLook(P2_LOOK, myLevel()) });
    return;
  }
  ui.loadout = null;
  if (L.next === 'online') joinQueue(L.chosen[0], L.chosenLooks[0]);
  else startGame(L.next, { loadouts: [L.chosen[0], L.chosen[1] || []], looks: L.chosenLooks, balanced: L.next === '2p' && L.balanced });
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
// instruções ou tabela abertas pausam o jogo local (no online não dá para pausar o oponente)
export const isPaused = () => (ui.showHelp || ui.showTable) && !isOnline();

const humanTurn = () => current() && !current().cpu && !remoteTurn();
const canCollect = () => !isOnline() || game.cur === session.me;

function walkKeys(p, cost) {
  if (holdingLeft()) walk(p, -moveStep(p), cost);
  else if (holdingRight()) walk(p, moveStep(p), cost);
}

/* ângulo pelas setas, de grau em grau: o toque (onKeyDown) muda 1° na hora; segurando, a repetição
   começa depois de AIM_REPEAT_DELAY frames e segue 1° a cada AIM_REPEAT_EVERY (congelado: o dobro) */
let aimRepeat = 0;
function stepAngle(p, d) { p.angle = Math.max(0, Math.min(90, Math.round(p.angle) + d)); }
function aimKeysStep(p) {
  const d = keys.ArrowUp ? 1 : keys.ArrowDown ? -1 : 0;
  if (!d) return;
  if (--aimRepeat > 0) return;
  stepAngle(p, d);
  aimRepeat = AIM_REPEAT_EVERY * (p.status.frozen ? 2 : 1);
}

// jogador humano nesta máquina, só pelo teclado: andar e mirar (fase 'aim') ou carregar a força (fase 'charging')
function humanStep(p) {
  if (game.phase === 'aim') {
    walkKeys(p, 0.4);
    p.moving = (holdingLeft() || holdingRight()) && p.stamina > 0;
    aimKeysStep(p);
  } else if (game.phase === 'charging') {
    p.moving = false;
    aimKeysStep(p);   // o ângulo também ajusta enquanto a força carrega
    // ao subir, a barra para um instante no FULL_POWER (95, a força da fórmula) e também no 100 (força máxima),
    // para dar tempo de soltar em qualquer um dos dois; depois do 100 ela volta. Eletrificado não para (oscila rápido).
    if (game.powerHold > 0) { if (--game.powerHold === 0 && game.power >= 100) game.powerDir = -1; return; }
    const before = game.power, calm = !p.status.shock;
    game.power += POWER_SPEED * game.powerDir * (calm ? 1 : STATUS.shockCharge);  // eletrificado: oscila rápido
    if (game.powerDir > 0 && before < FULL_POWER && game.power >= FULL_POWER && calm) { game.power = FULL_POWER; game.powerHold = POWER_HOLD; }
    if (game.power >= 100) { game.power = 100; if (calm) game.powerHold = POWER_HOLD; else game.powerDir = -1; }
    if (game.power <= 0) { game.power = 0; game.powerDir = 1; }
  }
}

// jogador desta máquina esperando a vez do adversário (pode ajustar o ângulo); null se for a vez dele
function waitingPlayer() {
  const me = localPlayer();
  if (!me || !me.alive || me === current() || me.cpu || game.phase === 'over') return null;
  return me;
}

// um passo de 1/60 s
export function update() {
  frame++;
  refreshCursor();
  if (!inMatch()) return;
  lookStep();
  { const me = waitingPlayer(); if (me) aimKeysStep(me); }   // segurar ↑ ↓ na vez do adversário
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
  // T: tabela de força (fecha com T ou Esc; enquanto aberta, as outras teclas não agem)
  if (code === 'KeyT') { ui.showTable = !ui.showTable; return; }
  if (ui.showTable) { if (code === 'Escape') ui.showTable = false; return; }
  const ph = game.phase;

  if (ph === 'menu') {
    if (code === 'Digit1') game.phase = 'diff';
    if (code === 'Digit2') openLoadout('2p');
    if (code === 'Digit3') openLoadout('online');
    if (code === 'Digit4') openCharacter();
    if (code === 'Digit5') logout();
    return;
  }
  if (ph === 'diff') {
    const lv = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 }[code];
    if (lv != null) { game.cpuLevel = lv; openLoadout('cpu'); }
    else if (code === 'Escape') game.phase = 'menu';
    return;
  }
  if (ph === 'loadout') { loadoutKey(code); return; }
  if (ph === 'character') { characterKey(code); return; }
  if (ph === 'lobby') { if (code === 'Escape') { leaveOnline(); game.phase = 'menu'; } return; }
  if (ph === 'over') {
    if (code === 'Escape') { if (isOnline()) leaveOnline(); game.phase = 'menu'; }
    else if (code === 'KeyR' || code === 'Enter') isOnline() ? requestRematch() : startGame(game.mode);
    return;
  }

  // vez do adversário (CPU ou online): as setas ↑ ↓ ajustam o MEU ângulo, para deixar a mira pronta
  if (!humanTurn()) {
    const me = waitingPlayer();
    if (me && (code === 'ArrowUp' || code === 'ArrowDown')) {
      stepAngle(me, code === 'ArrowUp' ? 1 : -1);
      aimRepeat = AIM_REPEAT_DELAY * (me.status.frozen ? 2 : 1);
    }
    return;
  }
  if (['ArrowLeft', 'ArrowRight', 'Space'].includes(code)) resetLook();   // voltou a jogar: câmera no jogador
  // seta para cima/baixo: 1° por toque (segurar repete devagar, ver aimKeysStep)
  if ((code === 'ArrowUp' || code === 'ArrowDown') && (ph === 'aim' || ph === 'charging')) {
    stepAngle(current(), code === 'ArrowUp' ? 1 : -1);
    aimRepeat = AIM_REPEAT_DELAY * (current().status.frozen ? 2 : 1);
  }
  if (code === 'Space' && ph === 'aim') startCharging();
  // teclas 1–3: armas equipadas
  const slot = { Digit1: 0, Digit2: 1, Digit3: 2 }[code];
  if (slot != null && ph === 'aim') selectSlot(slot);
}

export function onKeyUp(code) {
  if (code === 'Space' && game.phase === 'charging' && humanTurn()) fire(current(), game.power);
}

function startCharging() { game.phase = 'charging'; game.power = 0; game.powerDir = 1; game.powerHold = 0; }

// seleciona a arma do slot (de novo = volta ao tiro normal); eletrificado não usa armas especiais
function selectSlot(slot) {
  const p = current(), id = p.loadout[slot];
  if (!id || !canUseSpecials(p)) return;
  game.item = game.item === id ? null : (p.items[id] > 0 ? id : game.item);
}

/* ---------- mouse ----------
   Na partida o mouse NÃO joga: ângulo, força, tiro e armas são só pelo teclado. Ele só serve para olhar o mapa.
   Fora da partida, clica nos menus, no equipamento e no personagem.
   pt = posição na tela (1000x560). at = { world, map, mapAny }, montado pelo main.js com a câmera e o mini mapa
   da view: map = ponto do mapa sob o mini mapa, se o mouse estiver sobre ele (clicar leva a vista até lá).
   Botão direito arrastado: mover o mapa (dragLook). */
const cardAt = pt => WEAPON_IDS.findIndex((_, i) => inRect(pt, LOADOUT.card(i)));
let mapDrag = false;   // botão esquerdo segurado sobre o mini mapa: a vista acompanha
const rowAt = pt => LOOK_CATS.findIndex((_, i) => inRect(pt, LOADOUT.row(i)));

// cursor do mouse: mãozinha no que é clicável, mira na vez de atirar
function cursorFor(pt, at) {
  if (ui.showHelp || ui.showTable) return 'pointer';
  if (at?.map) return 'pointer';
  if (game.phase === 'character') return [LOADOUT.back, LOADOUT.ok].some(r => inRect(pt, r)) || rowAt(pt) >= 0 ? 'pointer' : 'default';
  if (game.phase === 'loadout') {
    const L = ui.loadout, btns = [LOADOUT.back, LOADOUT.ok, LOADOUT.tabs.arsenal, LOADOUT.tabs.char];
    if (L.next === '2p') btns.push(LOADOUT.balanced);
    if (btns.some(r => inRect(pt, r))) return 'pointer';
    if (L.tab === 'char') return rowAt(pt) >= 0 ? 'pointer' : 'default';
    const i = cardAt(pt);
    return i >= 0 && myUnlocked().includes(WEAPON_IDS[i]) ? 'pointer' : 'default';
  }
  return 'default';
}

let lastPt = null, lastAt = null;
export function onMouseMove(pt, at = {}) {
  lastPt = pt; lastAt = at;
  ui.cursor = cursorFor(pt, at);
  if (mapDrag) { const m = at.mapAny; if (m) lookAt(m.x, m.y); return; }
  if (game.phase === 'loadout') {
    if (ui.loadout.tab === 'arsenal') { const i = cardAt(pt); if (i >= 0) ui.loadout.cursor = i; }
    return;
  }
}

export function onMouseDown(pt, at = {}) {
  if (ui.showHelp) { ui.showHelp = false; return; }
  if (ui.showTable) { ui.showTable = false; return; }
  if (game.phase === 'character') {
    if (inRect(pt, LOADOUT.ok)) saveCharacter();
    else if (inRect(pt, LOADOUT.back)) closeCharacter();
    else lookClick(ui.charEdit, pt);
    return;
  }
  if (at.map) { mapDrag = true; lookAt(at.map.x, at.map.y); return; }   // mini mapa: leva a vista até lá
  if (game.phase === 'loadout') {
    const L = ui.loadout;
    if (inRect(pt, LOADOUT.ok)) confirmLoadout();
    else if (inRect(pt, LOADOUT.back)) closeLoadout();
    else if (inRect(pt, LOADOUT.tabs.arsenal)) switchTab('arsenal');
    else if (inRect(pt, LOADOUT.tabs.char)) switchTab('char');
    else if (inRect(pt, LOADOUT.balanced)) toggleBalanced();
    else if (L.tab === 'char') lookClick(L, pt);
    else {
      const i = cardAt(pt);
      if (i >= 0) { L.cursor = i; toggleWeapon(i); }
    }
    return;
  }
}

export function onMouseUp() { mapDrag = false; }

// o cursor muda sozinho quando a fase muda (ex.: começa a vez) sem o mouse se mexer
export function refreshCursor() { if (lastPt) ui.cursor = cursorFor(lastPt, lastAt); }
