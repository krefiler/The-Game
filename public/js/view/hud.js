import { ITEMS, ITEM_KEYS, LEVELS, SEA_Y0 } from '../config.js';
import { game, session, ui, current, isOnline } from '../model/state.js';
import { clock } from './pixels.js';
import { TEAMS, UI } from './palette.js';
import { ctx, txt, panel, chevron, centerPanel } from './screen.js';
import { showRepositionHint } from './entities.js';

// HUD da partida e telas sobrepostas (menu, dificuldade, fila, vez, fim, instruções).

function itemIcon(k, x, y, dim) {
  const u = 4; ctx.globalAlpha = dim ? .35 : 1;
  const orb = (cx, cy, c) => { ctx.fillStyle = UI.ink; ctx.fillRect(cx - u, cy - u * 1.5, u * 2, u * 3); ctx.fillRect(cx - u * 1.5, cy - u, u * 3, u * 2); ctx.fillStyle = c; ctx.fillRect(cx - u, cy - u, u * 2, u * 2); ctx.fillStyle = '#fff6d8'; ctx.fillRect(cx - u, cy - u, u, u); };
  const R = (c, a, b, w, h) => { ctx.fillStyle = c; ctx.fillRect(x + a, y + b, w, h); };
  if (k == 1) { orb(x - 10, y + 6, '#ffb050'); orb(x, y - 6, '#ffb050'); orb(x + 10, y + 6, '#ffb050'); }
  if (k == 2) { orb(x - 7, y, '#ffb050'); orb(x + 7, y, '#ffb050'); }
  if (k == 3) { // bomba
    R(UI.ink, -10, -6, 20, 16); R(UI.ink, -8, -8, 16, 20); R(UI.dim, -8, -6, 16, 16); R(UI.dim, -6, -8, 12, 20);
    R('#8a7ac8', -6, -6, 4, 4); R('#c8a27a', 2, -12, 2, 4); R(UI.yellow, 4, -14, 2, 2);
  }
  if (k == 4) { // granada
    R(UI.ink, -8, -6, 16, 16); R(UI.ink, -6, -8, 12, 20); R('#4caf6a', -6, -6, 12, 14); R('#4caf6a', -4, -8, 8, 18);
    R('#2e7a4e', -6, 2, 12, 2); R('#b6f08a', -4, -6, 4, 4); R(UI.ink, -2, -12, 6, 4); R('#c8d4f0', -2, -12, 4, 2); R(UI.gold, 4, -14, 4, 4);
  }
  if (k == 5) { // broca
    for (let i = 0; i < 5; i++) { const h = 16 - i * 3; R(UI.ink, -10 + i * 4, -h / 2 - 2, 6, h + 4); }
    for (let i = 0; i < 5; i++) { const h = 16 - i * 3; R(i % 2 ? '#7a7ea0' : '#c8d4f0', -8 + i * 4, -h / 2, 4, h); }
    R(UI.ink, -16, -6, 8, 12); R('#ffb050', -14, -4, 6, 8);
  }
  if (k == 6) { // teleporte
    R(UI.ink, -10, -4, 20, 8); R(UI.ink, -4, -10, 8, 20); R(UI.ink, -8, -8, 16, 16);
    R(UI.teal, -8, -2, 16, 4); R(UI.teal, -2, -8, 4, 16); R(UI.teal, -6, -6, 12, 12); R('#16305a', -4, -4, 8, 8); R('#ffffff', -2, -2, 4, 4);
  }
  if (k == 7) { // fragmentação
    R(UI.ink, -8, -6, 16, 14); R(UI.ink, -6, -8, 12, 18); R(UI.dim, -6, -6, 12, 12); R('#8a9ae0', -4, -6, 4, 4);
    orb(x - 13, y - 6, '#ffb050'); orb(x + 13, y - 6, '#ffb050'); orb(x, y - 15, '#ffb050');
  }
  ctx.globalAlpha = 1;
}

function drawHud(p) {
  const ph = game.phase;
  panel(12, 10, 330, 48);
  txt(p.name, 30, 34, 16, TEAMS[p.team].main);
  if (p.cpu && (ph === 'aim' || ph === 'charging')) txt('pensando...', 326, 34, 16, UI.muted, 'right');
  else if (isOnline()) txt(game.cur === session.me ? 'você' : 'oponente', 326, 34, 16, UI.muted, 'right');

  const sudden = game.seaTarget < SEA_Y0;
  panel(756, 10, 138, 48, sudden ? UI.teal : UI.gold);
  txt('RODADA ' + game.turnNo, 825, 34, 16, sudden ? UI.teal : UI.text, 'center');

  panel(380, 10, 240, 62);
  txt('VENTO ' + Math.abs(game.wind), 500, 30, 16, UI.text, 'center');
  if (game.wind) {
    const n = Math.abs(game.wind), d = Math.sign(game.wind), start = 500 - (n * 10) / 2;
    for (let i = 0; i < n; i++) chevron(Math.round(start + i * 10 + (d < 0 ? 6 : 0)), 54, d, i / n > .6 ? '#ffffff' : UI.teal);
  } else txt('—', 500, 52, 16, UI.teal, 'center');

  const low = game.timer < 6;
  panel(906, 10, 82, 48, low && Math.floor(clock.t / 15) % 2 ? UI.red : UI.gold);
  txt(String(Math.ceil(Math.max(0, game.timer))), 947, 34, 24, low ? UI.red : UI.text, 'center');

  // barra inferior: ângulo/fôlego · força · 7 armas (teclas 1–7)
  const by = 494;
  panel(12, by, 140, 56);
  txt('ÂNG ' + Math.round(p.angle) + '°', 26, by + 20, 16, UI.text);
  for (let i = 0; i < 20; i++) { ctx.fillStyle = i < Math.ceil(p.stamina / 5) ? UI.green : UI.empty; ctx.fillRect(26 + i * 5, by + 36, 4, 8); }

  panel(160, by, 312, 56);
  txt('FORÇA', 174, by + 28, 16, UI.text);
  const shown = ph === 'charging' ? game.power : 0, segs = Math.round(shown / 5);
  const COL = ['#ffe070', '#ffd060', '#ffb850', '#ff9a46', '#ff7a46', '#ff5a5a'];
  for (let i = 0; i < 20; i++) {
    ctx.fillStyle = UI.ink; ctx.fillRect(252 + i * 10, by + 18, 10, 20);
    ctx.fillStyle = i < segs ? COL[Math.min(5, Math.floor(i / 20 * 6))] : UI.empty; ctx.fillRect(254 + i * 10, by + 20, 6, 16);
    if (i < segs) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(254 + i * 10, by + 20, 6, 4); }
  }
  if (p.lastPower != null) { // marca da força do último tiro
    const mx = Math.round((254 + p.lastPower / 100 * 200) / 2) * 2;
    ctx.fillStyle = UI.ink; ctx.fillRect(mx - 6, by + 6, 12, 8); ctx.fillStyle = UI.yellow; ctx.fillRect(mx - 4, by + 8, 8, 2); ctx.fillRect(mx - 2, by + 10, 4, 2);
  }

  ITEM_KEYS.forEach((k, i) => {
    const x = 480 + i * 72, sel = game.item == k, has = p.items[k] > 0;
    panel(x, by, 70, 56, sel ? UI.teal : UI.gold);
    if (sel) { ctx.fillStyle = 'rgba(142,230,255,.18)'; ctx.fillRect(x + 4, by + 4, 62, 48); }
    txt(String(k), x + 13, by + 17, 14, UI.gold, 'center');
    itemIcon(k, x + 36, by + 30, !has);
    txt('×' + p.items[k], x + 64, by + 43, 14, has ? UI.text : UI.dim, 'right');
  });
  if (game.item) txt(ITEMS[game.item], 480 + (game.item - 1) * 72 + 35, by - 12, 14, UI.teal, 'center');
}

const HELP = [
  { s: 'INSTRUÇÕES', size: 24, c: UI.gold },
  { s: 'setas esquerda/direita: andar (gasta a barra verde)' },
  { s: 'setas cima/baixo: ajustar o ângulo' },
  { s: 'segure ESPAÇO para carregar a força e solte para atirar' },
  { s: 'após atirar: 2 s para se reposicionar com as setas' },
  { s: 'armas (uma por rodada): 1 triplo · 2 duplo · 3 bomba' },
  { s: '4 granada (quica, explode em 2,5 s) · 5 broca (cava)' },
  { s: '6 teleporte (vai até onde cair) · 7 fragmentação' },
  { s: 'explosões empurram · quedas altas machucam' },
  { s: '25 s por rodada · o vento muda a cada rodada' },
  { s: 'suprimentos: rodada 8 em diante, a cada 3 (encoste na caixa)' },
  { s: 'morte súbita: da rodada 16, o mar sobe a cada rodada' },
  { s: 'cair no mar ou fora do mapa elimina o jogador' },
  { s: '[0] ou Esc fecha', c: UI.teal },
];

const netLine = () => session.counts
  ? `online: ${session.counts.online}   ·   na fila: ${session.counts.queue}   ·   jogando: ${session.counts.playing}`
  : 'servidor offline';

export function drawOverlay() {
  const ph = game.phase;
  if (ph === 'menu') {
    const L = [{ s: 'DUELO DE ARTILHARIA', size: 32, c: UI.gold }, { s: '[1] CPU   [2] 2 jogadores   [3] online', c: UI.teal }, { s: '[0] instruções', c: UI.muted }, { s: netLine(), c: UI.green }];
    if (ui.msg) L.push({ s: ui.msg, c: UI.pink });
    centerPanel(L, 760);
  } else if (ph === 'diff') {
    centerPanel([{ s: 'DIFICULDADE DA CPU', size: 24, c: UI.gold }, ...LEVELS.map((l, i) => ({ s: `[${i + 1}] ${l.n}`, c: UI.teal })), { s: 'Esc volta', c: UI.muted }]);
  } else if (ph === 'lobby') {
    const dots = '.'.repeat(1 + Math.floor(clock.t / 30) % 3);
    centerPanel([{ s: 'NA FILA' + dots, size: 24, c: UI.gold }, { s: netLine(), c: UI.green }, { s: 'a partida começa quando houver 2 na fila', c: UI.muted }, { s: 'outra máquina: ' + location.host, c: UI.teal }, { s: 'Esc sai da fila', c: UI.muted }], 760);
  } else {
    const p = current();
    drawHud(p);
    if (showRepositionHint()) txt('REPOSICIONE-SE  ' + Math.ceil(game.repoT / 60) + 's', 500, 100, 16, UI.teal, 'center');
    if (ph === 'banner') { panel(280, 200, 440, 68); txt(isOnline() && game.cur === session.me ? 'Sua vez!' : 'Vez de ' + p.name, 500, 234, 24, TEAMS[p.team].main, 'center'); }
    if (ph === 'over') {
      const w = game.winner;
      const res = !w ? 'Empate!' : isOnline() ? (w === game.players[session.me] ? 'Você venceu!' : 'Você perdeu!') : w.name + ' venceu!';
      const L = [{ s: res, size: 32, c: w ? TEAMS[w.team].main : UI.text }, { s: isOnline() ? 'R ou Enter: revanche' : 'R ou Enter para jogar de novo', c: UI.muted }, { s: 'Esc volta ao menu', c: UI.muted }];
      if (isOnline() && session.id) L.push({ s: 'sessão ' + session.id.slice(0, 8), c: UI.dim });
      if (isOnline() && ui.msg) L.push({ s: ui.msg, c: UI.pink });
      centerPanel(L);
    }
  }
  if (ui.showHelp) centerPanel(HELP, 900, 34);
}
