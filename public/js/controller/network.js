import { on, emit } from '../core/events.js';
import { game, session, ui, current, isOnline } from '../model/state.js';
import { startMatch, beginTurn, applyStats } from '../model/match.js';
import { fire, stepShots, shotsActive } from '../model/weapons.js';
import { collect, setCrates } from '../model/crates.js';
import { applyPlayerStates } from '../model/players.js';

/* Online via WebSocket.
   O jogador da vez é a autoridade: transmite posição/mira/força e o tiro exato;
   as duas máquinas simulam o projétil. No fim do turno o dono envia o estado oficial
   (vida/posição/itens/caixas) e o vento do próximo turno, corrigindo qualquer divergência.
   A página fica conectada desde que abre (para mostrar quantos estão online);
   entrar na fila é um pedido explícito ('join'). O servidor cria uma sessão (uuid) a cada 2 na fila.
   Equipamento: ao parear, o convidado manda o dele ('hello'); o anfitrião cria a partida com os dois ('init'). */

let ws = null;
let myLoadout = [], guestLoadout = null;

export function send(m) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(m));
}

export function connect() {
  if (location.protocol === 'file:') return;
  const sock = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
  ws = sock;
  sock.onmessage = e => onMessage(JSON.parse(e.data));
  sock.onclose = () => {
    ws = null; session.counts = null;
    if (game.phase === 'lobby' || (isOnline() && game.phase !== 'menu')) {
      game.phase = 'menu'; game.mode = 'cpu'; session.id = ''; ui.msg = 'conexão com o servidor perdida';
    }
    setTimeout(connect, 2000);   // tenta reconectar sozinho
  };
}

// abre a conexão de novo (depois de entrar ou sair da conta, para o servidor saber quem é o jogador)
export function reconnect() {
  if (ws) { const old = ws; ws = null; old.onclose = null; old.close(); }
  session.counts = null;
  connect();
}

export function joinQueue(loadout = []) {
  ui.msg = '';
  myLoadout = [...loadout]; guestLoadout = null;
  if (!ws || ws.readyState !== 1) {
    ui.msg = location.protocol === 'file:' ? 'abra pelo servidor: python3 server.py' : 'sem conexão com o servidor';
    game.phase = 'menu'; return;
  }
  game.phase = 'lobby';
  send({ t: 'join' });
}

// sai da fila ou da partida atual
export function leaveOnline() {
  if (game.phase === 'lobby') send({ t: 'leave' });
  else if (session.id) send({ t: 'quit' });
  session.id = ''; session.me = -1;
  if (isOnline()) game.mode = 'cpu';
}

export function hostNewMatch() {
  const seed = (Math.random() * 1e9) | 0, loadouts = [myLoadout, guestLoadout || []], names = session.names;
  send({ t: 'init', seed, loadouts, names });
  startMatch('online', seed, loadouts, names);
}

export function requestRematch() {
  if (session.me === 0) hostNewMatch();
  else { send({ t: 'rematch' }); ui.msg = 'revanche pedida, aguardando...'; }
}

// estado do jogador da vez (enviado a cada 2 frames enquanto ele mira, carrega ou se reposiciona)
export function sendState(p) {
  send({ t: 's', x: p.x, y: p.y, d: p.dir, a: p.angle, st: p.stamina, mv: p.moving, wk: p.walk, ph: game.phase, it: game.item, pw: game.power, tm: game.timer });
}
export const sendTimeout = () => send({ t: 'timeout' });

// eventos do model que precisam ir para o oponente (só quando esta máquina tem a autoridade)
on('shot:fired', ({ p, x, y, dir, angle, pow, item }) => {
  if (isOnline() && p === game.players[session.me]) send({ t: 'fire', x, y, d: dir, a: angle, pw: pow, it: item });
});
on('crate:collected', ({ id, pi, local }) => { if (isOnline() && local) send({ t: 'pick', id, p: pi }); });
on('turn:ended', d => { if (isOnline()) send({ t: 'turn', ...d }); });
on('match:over', d => { if (isOnline()) send({ t: 'over', ...d }); });

function onMessage(m) {
  if (m.t === 'count') { session.counts = m; return; }
  if (m.t === 'wait') return;                                   // entrada na fila confirmada
  if (m.t === 'error') { ui.msg = m.msg; if (game.phase === 'lobby') game.phase = 'menu'; return; }
  if (m.t === 'start') {
    if (game.phase !== 'lobby') { send({ t: 'quit' }); return; } // pareou bem quando o jogador cancelou
    session.me = m.you; session.id = m.id; session.names = Array.isArray(m.names) ? m.names : [];
    console.log('sessão', m.id, 'você é o jogador', m.you + 1);
    if (session.me === 1) send({ t: 'hello', loadout: myLoadout });  // o anfitrião espera o equipamento do convidado
    return;
  }
  if (!session.id) return;                                      // daqui pra baixo só vale dentro de uma partida
  if (m.t === 'left') { session.id = ''; session.me = -1; game.mode = 'cpu'; game.phase = 'menu'; ui.msg = 'o oponente saiu da partida'; return; }
  if (m.t === 'hello') { if (session.me === 0) { guestLoadout = Array.isArray(m.loadout) ? m.loadout.slice(0, 3) : []; hostNewMatch(); } return; }
  if (m.t === 'init') { startMatch('online', m.seed, m.loadouts, m.names || session.names); return; }
  if (m.t === 'rematch') { if (session.me === 0 && game.phase === 'over') hostNewMatch(); return; }
  if (!game.players.length || game.cur === session.me) return; // daqui pra baixo: eventos do turno do oponente
  const p = current();
  if (m.t === 's') {
    Object.assign(p, { x: m.x, y: m.y, dir: m.d, angle: m.a, stamina: m.st, moving: m.mv, walk: m.wk });
    if (['aim', 'charging', 'banner'].includes(game.phase)) Object.assign(game, { phase: m.ph, item: m.it, power: m.pw, timer: m.tm });
  } else if (m.t === 'fire') {
    Object.assign(p, { x: m.x, y: m.y, dir: m.d, angle: m.a });
    game.item = m.it; fire(p, m.pw);
  } else if (m.t === 'timeout') {
    emit('turn:timeout', { p }); game.phase = 'settle'; game.settleT = 20;
  } else if (m.t === 'pick') {
    collect(m.id, m.p);
  } else if (m.t === 'turn' || m.t === 'over') {
    for (let i = 0; i < 3000 && shotsActive(); i++) stepShots();  // termina tiros atrasados (aba em segundo plano)
    applyPlayerStates(m.ps);
    applyStats(m.stats);
    if (m.t === 'turn') { setCrates(m.crates); beginTurn(m.next, m.wind, m.drop); }
    else { game.phase = 'over'; game.winner = m.w >= 0 ? game.players[m.w] : null; }
  }
}
