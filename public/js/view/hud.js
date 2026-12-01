import { WEAPONS, WEAPON_IDS, MAX_EQUIP, LEVELS, MAX_LEVEL, FULL_POWER, WIND_MULT, HEIGHT_DIV, LOOK, LOOK_CATS, LOOK_LABELS, lookOption } from '../config.js';
import { game, session, ui, current, isOnline, localPlayer, inMatch } from '../model/state.js';
import { clock } from './pixels.js';
import { TEAMS, UI } from './palette.js';
import { ctx, txt, panel, chevron, centerPanel } from './screen.js';
import { showRepositionHint } from './entities.js';
import { fx } from './fx.js';
import { LOADOUT, HUD_SLOT, MENU_BTN, PAUSE, pauseIds } from './layout.js';
import { cfg as soundCfg } from './sound.js';
import { drawMinimap, drawScreenRuler } from './minimap.js';
import { aimTable, heightFactors, TABLE_ANGLES } from '../model/aimTable.js';
import { drawHero, auraColor, heroHasBows } from './sprites.js';
import { scene, drawSceneBox } from './background.js';
import { looksAt } from '../model/progress.js';
import { groundTilt, realAngle } from '../model/players.js';

// HUD da partida e telas sobrepostas (menu, dificuldade, equipamento, fila, vez, fim, instruções).

// ícone de cada arma (pixel art de 4 px por ponto), centrado em x, y
export function weaponIcon(id, x, y, dim) {
  const u = 4; ctx.globalAlpha = dim ? .35 : 1;
  const orb = (cx, cy, c) => { ctx.fillStyle = UI.ink; ctx.fillRect(cx - u, cy - u * 1.5, u * 2, u * 3); ctx.fillRect(cx - u * 1.5, cy - u, u * 3, u * 2); ctx.fillStyle = c; ctx.fillRect(cx - u, cy - u, u * 2, u * 2); ctx.fillStyle = '#fff6d8'; ctx.fillRect(cx - u, cy - u, u, u); };
  const R = (c, a, b, w, h) => { ctx.fillStyle = c; ctx.fillRect(x + a, y + b, w, h); };
  switch (id) {
    case 'triple': orb(x - 10, y + 6, '#ffb050'); orb(x, y - 6, '#ffb050'); orb(x + 10, y + 6, '#ffb050'); break;
    case 'double': orb(x - 7, y, '#ffb050'); orb(x + 7, y, '#ffb050'); break;
    case 'bomb':
      R(UI.ink, -10, -6, 20, 16); R(UI.ink, -8, -8, 16, 20); R(UI.dim, -8, -6, 16, 16); R(UI.dim, -6, -8, 12, 20);
      R('#8a7ac8', -6, -6, 4, 4); R('#c8a27a', 2, -12, 2, 4); R(UI.yellow, 4, -14, 2, 2); break;
    case 'grenade':
      R(UI.ink, -8, -6, 16, 16); R(UI.ink, -6, -8, 12, 20); R('#4caf6a', -6, -6, 12, 14); R('#4caf6a', -4, -8, 8, 18);
      R('#2e7a4e', -6, 2, 12, 2); R('#b6f08a', -4, -6, 4, 4); R(UI.ink, -2, -12, 6, 4); R('#c8d4f0', -2, -12, 4, 2); R(UI.gold, 4, -14, 4, 4); break;
    case 'drill':
      for (let i = 0; i < 5; i++) { const h = 16 - i * 3; R(UI.ink, -10 + i * 4, -h / 2 - 2, 6, h + 4); }
      for (let i = 0; i < 5; i++) { const h = 16 - i * 3; R(i % 2 ? '#7a7ea0' : '#c8d4f0', -8 + i * 4, -h / 2, 4, h); }
      R(UI.ink, -16, -6, 8, 12); R('#ffb050', -14, -4, 6, 8); break;
    case 'tele':
      R(UI.ink, -10, -4, 20, 8); R(UI.ink, -4, -10, 8, 20); R(UI.ink, -8, -8, 16, 16);
      R(UI.teal, -8, -2, 16, 4); R(UI.teal, -2, -8, 4, 16); R(UI.teal, -6, -6, 12, 12); R('#16305a', -4, -4, 8, 8); R('#ffffff', -2, -2, 4, 4); break;
    case 'frag':
      R(UI.ink, -8, -6, 16, 14); R(UI.ink, -6, -8, 12, 18); R(UI.dim, -6, -6, 12, 12); R('#8a9ae0', -4, -6, 4, 4);
      orb(x - 13, y - 6, '#ffb050'); orb(x + 13, y - 6, '#ffb050'); orb(x, y - 15, '#ffb050'); break;
    case 'fire': // chama
      R(UI.ink, -8, -4, 16, 16); R(UI.ink, -4, -14, 8, 12); R('#ff5a3a', -6, -2, 12, 12); R('#ff5a3a', -2, -12, 4, 12);
      R('#ff9a46', -4, 0, 8, 8); R('#ff9a46', 2, -8, 2, 8); R('#ffe070', -2, 2, 4, 6); break;
    case 'ice': // floco de neve
      R(UI.ink, -2, -12, 4, 24); R(UI.ink, -12, -2, 24, 4);
      R('#bff0ff', -2, -10, 4, 20); R('#bff0ff', -10, -2, 20, 4); R('#ffffff', -2, -2, 4, 4);
      R('#7fc8f0', -6, -6, 2, 2); R('#7fc8f0', 4, -6, 2, 2); R('#7fc8f0', -6, 4, 2, 2); R('#7fc8f0', 4, 4, 2, 2); break;
    case 'lightning': // raio
      R(UI.ink, 0, -14, 8, 4); R(UI.ink, -4, -10, 8, 6); R(UI.ink, -8, -4, 16, 4); R(UI.ink, -2, 0, 8, 6); R(UI.ink, -6, 6, 6, 6);
      R(UI.yellow, 2, -12, 4, 2); R(UI.yellow, -2, -8, 4, 4); R('#fff6a0', -6, -2, 12, 2); R(UI.yellow, 0, 0, 4, 4); R(UI.yellow, -4, 6, 4, 4); break;
  }
  ctx.globalAlpha = 1;
}

const STATUS_LABEL = [['burn', 'QUEIMANDO', '#ff9a46'], ['frozen', 'CONGELADO', '#9fe4ff'], ['shock', 'ELETRIFICADO', '#ffe46a']];

// p = jogador da vez (painel de cima); me = jogador desta máquina (barra de baixo, sempre o meu,
// inclusive na vez do adversário — dá para ajustar o ângulo enquanto espera)
function drawHud(p) {
  const ph = game.phase, me = localPlayer() || p, myTurn = me === p;
  panel(12, 10, 330, 48);
  txt(p.name, 30, 34, 16, TEAMS[p.team].main);
  if (p.cpu && (ph === 'aim' || ph === 'charging')) txt('pensando...', 326, 34, 16, UI.muted, 'right');
  else if (isOnline()) txt(game.cur === session.me ? 'você' : 'oponente', 326, 34, 16, UI.muted, 'right');

  // debuffs do jogador da vez (com turnos restantes)
  const st = STATUS_LABEL.filter(([k]) => p.status[k] > 0);
  if (st.length) {
    panel(12, 60, 330, 36);
    let x = 28;
    for (const [k, label, c] of st) { const s = label + ' ' + p.status[k]; txt(s, x, 78, 12, c); x += s.length * 9 + 14; }
  }

  const sudden = game.seaTarget < game.seaY0;
  panel(756, 10, 138, 48, sudden ? UI.teal : UI.gold);
  txt('RODADA ' + game.turnNo, 825, 34, 16, sudden ? UI.teal : UI.text, 'center');

  panel(380, 10, 240, 76);
  txt('VENTO ' + Math.abs(game.wind), 500, 30, 16, UI.text, 'center');
  if (game.wind) {
    const n = Math.abs(game.wind), d = Math.sign(game.wind), start = 500 - (n * 10) / 2;
    for (let i = 0; i < n; i++) chevron(Math.round(start + i * 10 + (d < 0 ? 6 : 0)), 52, d, i / n > .6 ? '#ffffff' : UI.teal);
    // em relação a quem joga: a favor (+) ou contra (−) — é o número que entra na fórmula da força cheia
    const along = game.wind * (me.dir || 1);
    // e quanto isso vale em graus na fórmula da força 95 (× WIND_MULT)
    txt((along > 0 ? 'a favor +' : 'contra −') + n + '  ·  ' + (along > 0 ? '+' : '−') + n * WIND_MULT + '°', 500, 70, 10, along > 0 ? UI.green : UI.pink, 'center');
  } else txt('—', 500, 52, 16, UI.teal, 'center');

  const low = game.timer < 6;
  panel(906, 10, 82, 48, low && Math.floor(clock.t / 15) % 2 ? UI.red : UI.gold);
  txt(String(Math.ceil(Math.max(0, game.timer))), 947, 34, 24, low ? UI.red : UI.text, 'center');

  // barra inferior: ângulo/fôlego · força · 3 armas equipadas (teclas 1–3)
  const by = 494;
  drawAngleDial(me, by);

  drawPowerBar(me, myTurn && ph === 'charging' ? game.power : 0, by);

  const locked = !!me.status.shock;   // eletrificado: sem armas especiais
  for (let i = 0; i < MAX_EQUIP; i++) {
    const id = me.loadout[i], { x, w } = HUD_SLOT(i);
    const sel = id && myTurn && game.item === id, has = id && me.items[id] > 0 && !locked;
    panel(x, by, w, 56, sel ? UI.teal : UI.gold);
    if (sel) { ctx.fillStyle = 'rgba(142,230,255,.18)'; ctx.fillRect(x + 4, by + 4, w - 8, 48); }
    txt(String(i + 1), x + 12, by + 17, 12, UI.gold, 'center');
    if (!id) { txt('vazio', x + w / 2, by + 30, 12, UI.dim, 'center'); continue; }
    weaponIcon(id, x + 36, by + 30, !has);
    const nm = WEAPONS[id].name.replace('Tiro ', '');   // nomes longos (Fragmentação, Teletransporte) em fonte menor
    txt(nm, x + 58, by + 22, nm.length > 8 ? 9 : 12, has ? UI.text : UI.dim);
    txt(locked ? 'bloqueada' : '×' + me.items[id], x + 58, by + 40, 14, has ? UI.text : UI.dim);
  }
}

/* Mostrador do ângulo (canto de baixo à esquerda, saindo um pouco acima da barra).
   Aro dourado com relevo, face azul-noite em degradê, faixa colorida de 0° a 90° (turquesa → dourado → rosa),
   marcas a cada 5° (maiores a cada 10°) e números em 0, 30, 60 e 90. Ponteiro afinado no ângulo real
   (mira + inclinação do chão), marca amarela e bolinha com o último ângulo, inclinação do chão dentro da face
   e o número numa caixinha embaixo. Ao lado, num painel estreito, o fôlego em pé. */
const DIAL = { cx: 58, cy: 508, R: 44 };
function circle(x, y, r, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
function drawAngleDial(p, by) {
  const { cx, cy, R } = DIAL, rad = a => a * Math.PI / 180;
  const at = (a, r) => [cx + Math.cos(rad(a)) * r, cy - Math.sin(rad(a)) * r];

  // fôlego: painel estreito ao lado, barra em pé
  panel(108, by, 46, 56);
  const st = Math.ceil(p.stamina / p.staminaMax * 10);   // armadura de ouro aumenta o máximo
  for (let i = 0; i < 10; i++) { ctx.fillStyle = i < st ? UI.green : UI.empty; ctx.fillRect(125, by + 46 - i * 4, 12, 3); }

  ctx.save();
  // sombra, contorno, aro dourado com relevo (claro em cima, escuro embaixo)
  circle(cx + 2, cy + 3, R + 7, 'rgba(0,0,0,.35)');
  circle(cx, cy, R + 6, UI.ink);
  const rim = ctx.createLinearGradient(0, cy - R, 0, cy + R);
  rim.addColorStop(0, '#fff0b8'); rim.addColorStop(.45, UI.gold); rim.addColorStop(1, '#8a5a24');
  circle(cx, cy, R + 4, rim);
  circle(cx, cy, R + 1, UI.ink);
  // face em degradê radial, com o quarto de 0–90° levemente iluminado
  const face = ctx.createRadialGradient(cx - 10, cy - 14, 4, cx, cy, R);
  face.addColorStop(0, '#2e3c86'); face.addColorStop(1, '#0c1238');
  circle(cx, cy, R, face);
  ctx.fillStyle = 'rgba(126,232,224,.07)';
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R - 2, -Math.PI / 2, 0); ctx.closePath(); ctx.fill();

  // faixa colorida contínua de 0° a 90°
  ctx.lineCap = 'butt';
  const BAND = ['#7ee8e0', '#a8e6b0', '#f2cf7a', '#ffb070', '#ff9ec0'];
  for (let i = 0; i < 90; i += 2) {
    ctx.strokeStyle = BAND[Math.min(BAND.length - 1, Math.floor(i / 90 * BAND.length))];
    ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, R - 5, -rad(i + 2.2), -rad(i), false); ctx.stroke();
  }
  // marcas: a cada 5° curtas, a cada 10° maiores; números em 0, 30, 60, 90
  for (let a = 0; a <= 90; a += 5) {
    const big = a % 10 === 0, [x1, y1] = at(a, R - 9), [x2, y2] = at(a, R - (big ? 15 : 12));
    ctx.strokeStyle = big ? UI.text : UI.muted; ctx.lineWidth = big ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  { const [x0, y0] = at(0, R - 20), [x9, y9] = at(90, R - 21);   // só as pontas da escala, para não amontoar
    txt('0', Math.round(x0), Math.round(y0) + 1, 8, UI.muted, 'center'); txt('90', Math.round(x9) + 1, Math.round(y9), 8, UI.muted, 'center'); }

  // último ângulo: marca amarela grossa atravessando a faixa (dentro do aro)
  if (p.lastAngle != null) {
    const la = Math.max(0, Math.min(90, p.lastAngle));
    const [x1, y1] = at(la, R - 16), [x2, y2] = at(la, R - 1);
    ctx.strokeStyle = UI.ink; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = UI.yellow; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }

  // ponteiro afinado no ângulo real (fora de 0–90 ele para na borda; o número mostra o valor exato)
  const real = realAngle(p), tilt = groundTilt(p) * (p.dir || 1);
  const a = Math.max(0, Math.min(90, real)), L = R - 9;
  const [tipx, tipy] = at(a, L), [bl, blY] = at(a + 90, 3), [br, brY] = at(a - 90, 3), [tl, tlY] = at(a + 180, 8);
  const needle = () => { ctx.beginPath(); ctx.moveTo(tipx, tipy); ctx.lineTo(bl, blY); ctx.lineTo(tl, tlY); ctx.lineTo(br, brY); ctx.closePath(); };
  needle(); ctx.strokeStyle = UI.ink; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
  needle(); ctx.fillStyle = '#ffffff'; ctx.fill();
  { const [px, py] = at(a, L - 8); ctx.strokeStyle = UI.pink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tipx, tipy); ctx.stroke(); }
  // eixo
  circle(cx, cy, 6, UI.ink); circle(cx, cy, 4.5, UI.gold); circle(cx - 1.5, cy - 1.5, 1.6, '#fff6d8');

  // inclinação do chão (já somada no número), dentro da face, à esquerda do eixo
  if (tilt) {
    const c = tilt > 0 ? UI.green : UI.pink;
    txt('chão', cx - 23, cy - 8, 8, c, 'center'); txt((tilt > 0 ? '+' : '−') + Math.abs(tilt) + '°', cx - 23, cy + 3, 8, c, 'center');
  }

  // número do ângulo numa caixinha embaixo do centro
  const bw = 46, bh = 20, bx0 = cx - bw / 2, by0 = cy + 12;
  ctx.fillStyle = UI.ink; ctx.beginPath(); ctx.roundRect(bx0 - 2, by0 - 2, bw + 4, bh + 4, 5); ctx.fill();
  ctx.fillStyle = UI.gold; ctx.beginPath(); ctx.roundRect(bx0, by0, bw, bh, 4); ctx.fill();
  ctx.fillStyle = '#0e1640'; ctx.beginPath(); ctx.roundRect(bx0 + 2, by0 + 2, bw - 4, bh - 4, 3); ctx.fill();
  txt(real + '°', cx + 2, by0 + bh / 2 + 1, 14, UI.text, 'center');

  // bolinha com o último ângulo (no alto, à esquerda do aro)
  if (p.lastAngle != null) {
    const bx = cx - R + 2, byy = cy - R + 2;
    circle(bx, byy, 12, UI.ink); circle(bx, byy, 10.5, UI.yellow); circle(bx, byy, 8.5, '#b9741f');
    txt(String(p.lastAngle), bx, byy + 1, 10, '#fff6e0', 'center');
  }
  ctx.restore();
}

/* Barra de força numerada de 0 a 100 (marca a cada 5, número a cada 10), com o valor ao vivo
   e a marca amarela da força do último tiro, para repetir ou corrigir a força com precisão. */
const BAR = { x: 184, w: 300 };   // 3 px por ponto de força
function drawPowerBar(p, shown, by) {
  panel(160, by, 344, 56, p.status.shock ? UI.yellow : UI.gold);
  const x0 = BAR.x, k = BAR.w / 100, top = by + 20, h = 12;
  // rótulo: pisca MÁX! no 100 (a barra fica no 100 enquanto segurar)
  const blink = Math.floor(clock.t / 6) % 2 ? UI.yellow : UI.red;
  if (Math.round(shown) >= 100) txt('MÁX!', x0 - 4, by + 12, 12, blink);
  else txt('FORÇA', x0 - 4, by + 12, 12, UI.text);
  if (shown > 0) txt(String(Math.round(shown)), x0 + BAR.w + 4, by + 12, 14, UI.yellow, 'right');
  else if (p.lastPower != null) txt('último ' + Math.round(p.lastPower), x0 + BAR.w + 4, by + 12, 10, UI.muted, 'right');
  // trilho e preenchimento (amarelo → vermelho)
  ctx.fillStyle = UI.ink; ctx.fillRect(x0 - 2, top - 2, BAR.w + 4, h + 4);
  ctx.fillStyle = UI.empty; ctx.fillRect(x0, top, BAR.w, h);
  const COL = ['#ffe070', '#ffd060', '#ffb850', '#ff9a46', '#ff7a46', '#ff5a5a'];
  const fill = Math.round(shown * k);
  for (let x = 0; x < fill; x += 3) { ctx.fillStyle = COL[Math.min(5, Math.floor(x / BAR.w * 6))]; ctx.fillRect(x0 + x, top, Math.min(3, fill - x), h); }
  if (fill) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x0, top, fill, 3); }
  // escala: marca a cada 5, número a cada 10
  for (let v = 0; v <= 100; v += 5) {
    const x = Math.round(x0 + v * k), big = v % 10 === 0;
    ctx.fillStyle = UI.ink; ctx.fillRect(x - 1, top + h - (big ? 6 : 3), 2, big ? 6 : 3);
    if (big) txt(String(v), x, by + 44, 8, v === 100 ? UI.yellow : UI.muted, 'center');
  }
  if (p.lastPower != null) { // marca da força do último tiro: risco na barra e triângulo logo abaixo dela
    const mx = Math.round(x0 + p.lastPower * k), b = top + h;
    ctx.fillStyle = 'rgba(255,216,106,.55)'; ctx.fillRect(mx - 1, top, 2, h);
    ctx.fillStyle = UI.ink; ctx.fillRect(mx - 3, b + 1, 6, 2); ctx.fillRect(mx - 5, b + 3, 10, 4);
    ctx.fillStyle = UI.yellow; ctx.fillRect(mx - 1, b + 2, 2, 2); ctx.fillRect(mx - 3, b + 4, 6, 2);
  }
}

/* Tabela de força (tecla T): distâncias 1–10 à esquerda e 11–20 à direita; para cada ângulo fixo,
   a força que acerta sem vento e, menor, quanto somar por ponto de vento a favor (já com sinal). */
const fmt1 = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1).replace('.', ',');
function drawAimTable() {
  const rows = aimTable();
  panel(30, 16, 940, 528);
  txt('TABELA DE FORÇA', 500, 44, 20, UI.gold, 'center');
  const F = heightFactors();
  txt('mire no ângulo da coluna · força = número grande + (número pequeno × vento a favor)', 500, 66, 10, UI.muted, 'center');
  txt('desnível: use a linha  distância − (fator × desnível)   ·   desnível + = alvo abaixo, − = acima', 500, 82, 10, UI.muted, 'center');
  for (let half = 0; half < 2; half++) {
    const x0 = 60 + half * 460, y0 = 108;
    txt('DIST', x0 + 20, y0, 12, UI.gold, 'center');
    TABLE_ANGLES.forEach((a, i) => { txt(a + '°', x0 + 106 + i * 120, y0, 14, UI.gold, 'center'); txt('fator ' + String(F[i]).replace('.', ','), x0 + 150 + i * 120, y0 + 1, 8, UI.teal, 'center'); });
    for (let r = 0; r < 10; r++) {
      const d = half * 10 + r + 1, y = y0 + 30 + r * 36;
      if (r % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,.04)'; ctx.fillRect(x0 - 10, y - 16, 430, 32); }
      txt(String(d), x0 + 20, y, 16, UI.teal, 'center');
      rows[d - 1].forEach((c, i) => {
        const cx = x0 + 120 + i * 120;
        if (c.pow == null) { txt('—', cx, y, 14, UI.dim, 'center'); return; }
        txt(String(Math.round(c.pow)), cx - 6, y, 16, UI.text, 'right');
        if (c.wind != null) txt(fmt1(c.wind), cx, y + 1, 10, c.wind < 0 ? UI.green : UI.pink);
      });
    }
  }
  txt(exampleLine(rows, F) + '   ·   T ou Esc fecha', 500, 522, 10, UI.teal, 'center');
}
// exemplo com números da própria tabela: distância 10, 45°, alvo 2 abaixo, vento a favor 3
function exampleLine(rows, F) {
  const i = TABLE_ANGLES.indexOf(45), f = F[i], line = Math.round(10 - f * 2), c = rows[line - 1]?.[i];
  if (!c || c.pow == null) return '';
  const n = v => Math.abs(v).toFixed(1).replace('.', ',');
  return `ex.: dist 10, 45°, alvo 2 abaixo, a favor 3 → linha 10 − ${n(f)}×2 ≈ ${line} → ${Math.round(c.pow)} ${c.wind < 0 ? '−' : '+'} ${n(c.wind)}×3 = força ${Math.round(c.pow + c.wind * 3)}`;
}

const HELP = [
  { s: 'INSTRUÇÕES', size: 24, c: UI.gold },
  { s: 'setas: andar e ângulo · o chão inclinado soma no ângulo (número do mostrador)' },
  { s: 'segure ESPAÇO para carregar a força e solte para atirar' },
  { s: 'após atirar: 2 s para se reposicionar com as setas' },
  { s: '1 2 3: armas equipadas · tiro normal sempre livre · a partida é só no teclado' },
  { s: 'fogo queima 3 turnos · gelo congela 2 · raio eletrifica 1 · e combinam' },
  { s: 'fogo deixa chamas na grama · gelo no mar vira plataforma' },
  { s: 'quedas machucam · armaduras e arcos dão bônus pequenos (aba Personagem)' },
  { s: 'caixas na rodada 8 · mar sobe a partir da 16' },
  { s: 'botão direito arrastado, W A S D ou clique no mini mapa: mexer o mapa' },
  { s: `força ${FULL_POWER}: ângulo = 90 − dist + ${WIND_MULT}×vento a favor + desnível×dist÷${HEIGHT_DIV}`, c: UI.yellow },
  { s: 'T: tabela de força · M: música · Esc: menu da partida (sair)', c: UI.yellow },
  { s: 'XP: jogar, dano, vitória, inimigo no mar, combinações' },
  { s: '[0] ou Esc fecha', c: UI.teal },
];

const netLine = () => session.counts
  ? `online: ${session.counts.online}   ·   na fila: ${session.counts.queue}   ·   jogando: ${session.counts.playing}`
  : 'servidor offline';

const levelLine = () => {
  const pr = ui.profile; if (!pr) return '';
  return pr.level >= MAX_LEVEL ? `NÍVEL ${pr.level} (máximo)` : `NÍVEL ${pr.level}   ·   XP ${pr.into}/${pr.need}`;
};

// tela de equipamento: grade com as 10 armas (bloqueadas mostram o nível que libera)
function drawLoadout() {
  const L = ui.loadout, lv = ui.profile?.level ?? 1;
  panel(30, 24, 940, 512);
  // abas (clique ou Tab)
  for (const [k, label] of [['arsenal', 'ARSENAL'], ['char', 'PERSONAGEM']]) {
    const r = LOADOUT.tabs[k], on = L.tab === k;
    panel(r.x, r.y, r.w, r.h, on ? UI.gold : UI.dim);
    txt(label, r.x + r.w / 2, r.y + r.h / 2, 16, on ? UI.gold : UI.muted, 'center');
  }
  txt(L.next === '2p' ? `JOGADOR ${L.who + 1}` : (ui.user || 'VOCÊ').toUpperCase(), 54, 54, 14, TEAMS[L.who].main);
  txt(levelLine(), 946, 54, 12, UI.green, 'right');
  if (L.tab === 'char') drawCharacterTab(L, lv); else drawArsenalTab(L, lv);
  // botões (clicáveis; Esc e Enter fazem o mesmo)
  const btn = (r, label, border) => { panel(r.x, r.y, r.w, r.h, border); txt(label, r.x + r.w / 2, r.y + r.h / 2, 16, border, 'center'); };
  if (L.next === '2p') btn(LOADOUT.balanced, 'EQUILIBRADO: ' + (L.balanced ? 'SIM' : 'NÃO'), L.balanced ? UI.teal : UI.muted);
  btn(LOADOUT.back, 'VOLTAR', UI.muted);
  btn(LOADOUT.ok, L.next === '2p' && L.who === 0 ? 'PRÓXIMO' : 'COMEÇAR', UI.teal);
  const tips = L.tab === 'char' ? 'setas: categoria e opção' : 'clique ou ESPAÇO: equipar';
  txt(tips + '  ·  Tab: aba  ·  Enter: confirmar  ·  Esc: voltar' + (L.next === '2p' ? '  ·  E: equilibrado' : ''), 500, 514, 11, UI.muted, 'center');
}

// tela própria de personagem (menu → [4]), fora da partida
function drawCharacterScreen() {
  const E = ui.charEdit, lv = ui.profile?.level ?? 1;
  panel(30, 24, 940, 512);
  txt('PERSONAGEM', 500, 54, 24, UI.gold, 'center');
  txt((ui.user || '').toUpperCase(), 54, 54, 14, TEAMS[0].main);
  txt(levelLine(), 946, 54, 12, UI.green, 'right');
  drawCharacterTab(E, lv);
  const btn = (r, label, border) => { panel(r.x, r.y, r.w, r.h, border); txt(label, r.x + r.w / 2, r.y + r.h / 2, 16, border, 'center'); };
  btn(LOADOUT.back, 'VOLTAR', UI.muted);
  btn(LOADOUT.ok, 'SALVAR', UI.teal);
  txt('setas: categoria e opção  ·  Enter: salvar  ·  Esc: voltar sem salvar', 500, 514, 11, UI.muted, 'center');
}

function drawArsenalTab(L, lv) {
  WEAPON_IDS.forEach((id, i) => {
    const W = WEAPONS[id], { x, y, w, h } = LOADOUT.card(i);
    const open = W.level <= lv, picked = L.picks.includes(id), cur = L.cursor === i;
    panel(x, y, w, h, cur ? '#ffffff' : picked ? UI.teal : UI.gold);
    if (picked) { ctx.fillStyle = 'rgba(142,230,255,.16)'; ctx.fillRect(x + 4, y + 4, w - 8, h - 8); }
    if (cur) { ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(x + 4, y + 4, w - 8, h - 8); }  // arma sob o cursor
    weaponIcon(id, x + w / 2, y + 46, !open);
    txt(W.name, x + w / 2, y + 86, 12, open ? UI.text : UI.dim, 'center');
    txt(open ? '×' + W.ammo + ' por partida' : 'nível ' + W.level, x + w / 2, y + 108, 12, open ? UI.muted : UI.dim, 'center');
    if (picked) txt('EQUIPADA ' + (L.picks.indexOf(id) + 1), x + w / 2, y + 128, 12, UI.teal, 'center');
  });
  const W = WEAPONS[WEAPON_IDS[L.cursor]];
  txt(W.level <= lv ? W.name + ': ' + W.desc : `${W.name}: libera no nível ${W.level}`, 500, 410, 14, UI.text, 'center');
  txt(`equipadas ${L.picks.length}/${MAX_EQUIP}  ·  o tiro normal está sempre disponível`, 500, 434, 12, UI.muted, 'center');
}

// cadeado em pixel art (opções bloqueadas)
function lockIcon(x, y) {
  ctx.fillStyle = UI.ink; ctx.fillRect(x - 1, y - 7, 12, 14);
  ctx.fillStyle = UI.dim; ctx.fillRect(x + 2, y - 6, 6, 2); ctx.fillRect(x + 1, y - 4, 2, 3); ctx.fillRect(x + 7, y - 4, 2, 3);
  ctx.fillStyle = UI.muted; ctx.fillRect(x, y - 1, 10, 7);
  ctx.fillStyle = UI.ink; ctx.fillRect(x + 4, y + 1, 2, 3);
}

// visual da prévia: o que está vestido + as opções que estão sendo olhadas (inclusive bloqueadas)
function previewLook(L) {
  const out = { ...L.look };
  for (const [cat, i] of Object.entries(L.browse)) out[cat] = LOOK[cat][i].id;
  return out;
}

function drawCharacterTab(L, lv) {
  // prévia do herói (com aura) sobre o cenário atual; mostra até peças bloqueadas, só para ver
  const P = LOADOUT.preview, t = clock.t;
  const look = previewLook(L);
  const locked = LOOK_CATS.filter(cat => lookOption(cat, look[cat]).level > lv);
  panel(P.x, P.y, P.w, P.h);
  drawSceneBox(ctx, P.x + 6, P.y + 6, P.w - 12, P.h - 12, 2);   // o cenário atual atrás, com a mesma luz da partida
  const sc = 6, cx = P.x + P.w / 2, feetY = P.y + P.h - 44;
  ctx.fillStyle = `rgba(${scene.shade || [20, 20, 50]},.45)`; ctx.fillRect(cx - 7 * sc, feetY, 15 * sc, sc); ctx.fillRect(cx - 5 * sc, feetY + sc, 11 * sc, sc);
  const ac = auraColor(look.aura, t);
  if (ac) {
    const pulse = 1 + Math.sin(t * 0.1) * .1;
    ctx.globalCompositeOperation = 'lighter';
    for (const [r, a] of [[100, .08], [76, .1]]) { ctx.fillStyle = `rgba(${ac},${a})`; ctx.beginPath(); ctx.arc(cx, feetY - 13 * sc, r * pulse, 0, 6.29); ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over';
  }
  // o arqueiro alterna entre parado e mirando para mostrar o arco
  const pose = (t >> 7) % 2 ? { anim: 'Attack', arm: '2', frame: (t >> 3) % 6 } : { anim: 'Idle', frame: t >> 4 };
  drawHero(ctx, look, cx, feetY, 1, pose, sc);
  const armor = lookOption('armor', look.armor);
  txt(armor.name.toUpperCase(), cx, P.y + P.h - 22, 12, armor.id === 'none' ? UI.muted : armor.level > lv ? UI.dim : UI.gold, 'center');
  if (locked.length) {   // selo de prévia no canto do quadro
    panel(P.x + 10, P.y + 10, 118, 30, UI.pink);
    txt('SÓ PRÉVIA', P.x + 69, P.y + 25, 12, UI.pink, 'center');
  }

  // categorias: ◀ opção ▶ (bloqueadas mostram cadeado e o nível)
  LOOK_CATS.forEach((cat, i) => {
    const r = LOADOUT.row(i), opts = LOOK[cat], sel = L.row === i;
    const idx = L.browse[cat] ?? opts.findIndex(o => o.id === L.look[cat]);
    const o = opts[idx], open = o.level <= lv;
    panel(r.x, r.y, r.w, r.h, sel ? '#ffffff' : UI.dim);
    txt(LOOK_LABELS[cat], r.x + 16, r.y + r.h / 2, 12, sel ? UI.text : UI.muted);
    const pv = LOADOUT.prev(i), nx = LOADOUT.next(i);
    chevron(pv.x + 22, pv.y + r.h / 2, -1, sel ? UI.gold : UI.dim);
    chevron(nx.x + 14, nx.y + r.h / 2, 1, sel ? UI.gold : UI.dim);
    const mid = (pv.x + pv.w + nx.x) / 2;
    if (open) {
      txt(o.name, mid, r.y + r.h / 2, 12, sel ? UI.teal : UI.text, 'center');
    } else {
      txt(`${o.name} · nível ${o.level}`, mid + 8, r.y + r.h / 2, 12, UI.dim, 'center');
      lockIcon(mid - 92, r.y + r.h / 2);
    }
  });
  // descrição da linha atual: armadura e arco mostram o bônus; o resto é só visual
  const cat = LOOK_CATS[L.row], o = LOOK[cat][L.browse[cat] ?? LOOK[cat].findIndex(x => x.id === L.look[cat])];
  const desc = cat === 'armor' ? `${o.name}: ${o.bonus} (não muda o desenho)`
    : cat === 'bow' ? (heroHasBows(look) ? `${o.name}: ${o.bonus}` : 'Arco: este herói ainda usa o arco clássico (sem bônus)')
    : `${LOOK_LABELS[cat]}: só visual, sem bônus`;
  txt(o.level <= lv ? desc : `${o.name}: libera no nível ${o.level}`, 500, 410, 14, UI.text, 'center');
  if (locked.length) txt(`prévia com ${locked.length} peça${locked.length > 1 ? 's' : ''} bloqueada${locked.length > 1 ? 's' : ''}: não ${locked.length > 1 ? 'serão salvas' : 'será salva'} (fica o que está liberado)`, 500, 434, 12, UI.pink, 'center');
  else if (L.balanced) txt('modo equilibrado ligado: os bônus de armadura e de arco ficam desligados nesta partida', 500, 434, 12, UI.pink, 'center');
  else txt('só armadura e arco dão bônus  ·  a cor do time aparece na barra de vida, na seta e na flecha', 500, 434, 12, UI.muted, 'center');
}

// resultado de XP no fim da partida
function xpLines() {
  const r = ui.xpResult; if (!r) return [];
  const parts = r.lines.map(([k, v]) => `${k} ${v}`).join(' · ');
  const L = [{ s: `+${r.total} XP` + (r.mult !== 1 ? `  (×${String(r.mult).replace('.', ',')} pela dificuldade)` : ''), c: UI.green, size: 20 }, { s: parts, c: UI.muted }];
  if (r.after > r.before) {
    L.push({ s: `NÍVEL ${r.after}!`, c: UI.gold, size: 20 });
    // armas e visual liberados entre o nível antigo e o novo
    const news = [...r.unlocked.map(id => WEAPONS[id].name)];
    for (let lv = r.before + 1; lv <= r.after; lv++) news.push(...looksAt(lv));
    if (news.length) L.push({ s: 'liberou: ' + news.join(', '), c: UI.teal });
  } else L.push({ s: levelLine(), c: UI.green });
  return L;
}

// botão MENU no alto da partida (também abre com Esc)
function drawMenuButton() {
  const b = MENU_BTN;
  panel(b.x, b.y, b.w, b.h);
  txt('MENU', b.x + b.w / 2, b.y + 20, 16, UI.text, 'center');
  txt('Esc', b.x + b.w / 2, b.y + 38, 10, UI.muted, 'center');
}

// menu de pausa: continuar, música, efeitos, instruções e sair da partida (com confirmação)
function drawPauseMenu() {
  const m = ui.menu, ids = pauseIds(), P = PAUSE.panel;
  ctx.fillStyle = 'rgba(6,10,32,.6)'; ctx.fillRect(0, 0, 1000, 560);
  panel(P.x, P.y, P.w, P.h);
  const label = {
    resume: 'Continuar', help: 'Instruções', quit: 'Sair da partida',
    music: 'Música: ' + (soundCfg.music ? 'ligada' : 'desligada'),
    sfx: 'Efeitos sonoros: ' + (soundCfg.sfx ? 'ligados' : 'desligados'),
    yes: 'Sim, sair da partida', no: 'Não, voltar',
  };
  txt(m.confirm ? 'SAIR DA PARTIDA?' : 'PAUSA', 500, P.y + 40, 24, UI.gold, 'center');
  if (m.confirm) txt(isOnline() ? 'o adversário será avisado' : 'o progresso desta partida se perde', 500, P.y + 84, 12, UI.muted, 'center');
  ids.forEach((id, i) => {
    const r = PAUSE.item(i, m.confirm), sel = i === m.cursor, y = r.y;
    ctx.fillStyle = sel ? 'rgba(126,232,224,.18)' : 'rgba(255,255,255,.04)'; ctx.fillRect(r.x, y, r.w, r.h);
    if (sel) { ctx.fillStyle = UI.teal; ctx.fillRect(r.x, y, 4, r.h); ctx.fillRect(r.x + r.w - 4, y, 4, r.h); }
    txt(label[id], 500, y + r.h / 2, 16, sel ? UI.teal : id === 'quit' || id === 'yes' ? UI.pink : UI.text, 'center');
  });
  txt(isOnline() ? 'online: o jogo continua rodando durante a pausa' : '↑ ↓ escolhem  ·  Enter confirma  ·  Esc volta', 500, P.y + P.h - 26, 11, UI.muted, 'center');
}

export function drawOverlay() {
  const ph = game.phase;
  if (ph === 'login') {
    // o formulário HTML fica por cima; aqui só o cenário de fundo
  } else if (ph === 'menu') {
    const L = [
      { s: 'DUELO DE ARTILHARIA', size: 32, c: UI.gold },
      { s: `${ui.user || ''}   ·   ${levelLine()}`, c: UI.green },
      { s: '[1] CPU   [2] 2 jogadores   [3] online', c: UI.teal },
      { s: '[4] personagem   ·   [0] instruções   ·   [5] sair da conta', c: UI.muted },
      { s: '[M] música ' + (soundCfg.music ? 'ligada' : 'desligada'), c: UI.muted },
      { s: netLine(), c: UI.green },
    ];
    if (ui.msg) L.push({ s: ui.msg, c: UI.pink });
    centerPanel(L, 760);
  } else if (ph === 'diff') {
    centerPanel([{ s: 'DIFICULDADE DA CPU', size: 24, c: UI.gold }, ...LEVELS.map((l, i) => ({ s: `[${i + 1}] ${l.n}`, c: UI.teal })), { s: 'Esc volta', c: UI.muted }]);
  } else if (ph === 'loadout') {
    drawLoadout();
  } else if (ph === 'character') {
    drawCharacterScreen();
  } else if (ph === 'lobby') {
    const dots = '.'.repeat(1 + Math.floor(clock.t / 30) % 3);
    centerPanel([{ s: 'NA FILA' + dots, size: 24, c: UI.gold }, { s: netLine(), c: UI.green }, { s: 'a partida começa quando houver 2 na fila', c: UI.muted }, { s: 'outra máquina: ' + location.host, c: UI.teal }, { s: 'Esc sai da fila', c: UI.muted }], 760);
  } else {
    const p = current();
    if (ph !== 'over') drawScreenRuler();   // antes do HUD, para o mostrador redondo ficar por cima da régua
    drawHud(p);
    if (ph !== 'over') { drawMinimap(); drawMenuButton(); }
    if (showRepositionHint()) txt('REPOSICIONE-SE  ' + Math.ceil(game.repoT / 60) + 's', 500, 100, 16, UI.teal, 'center');
    if (ph === 'banner') {
      const first = game.turnNo === 1;   // na primeira vez, mostra também o nome do mapa sorteado
      panel(280, 200, 440, first ? 96 : 68);
      txt(isOnline() && game.cur === session.me ? 'Sua vez!' : 'Vez de ' + p.name, 500, 234, 24, TEAMS[p.team].main, 'center');
      if (first) txt('mapa: ' + game.map.name, 500, 268, 14, UI.gold, 'center');
    }
    if (fx.combo) { // nome grande da combinação
      const t = fx.combo.t, size = t < 8 ? 28 + t * 3 : 52;
      ctx.globalAlpha = t > 70 ? 1 - (t - 70) / 30 : 1;
      txt(fx.combo.name + '!', 500, 150, size, fx.combo.key === 'thermal' ? '#9fe4ff' : fx.combo.key === 'shatter' ? '#ffe46a' : '#ff9a46', 'center');
      ctx.globalAlpha = 1;
    }
    if (ph === 'over') {
      const w = game.winner;
      const res = !w ? 'Empate!' : isOnline() ? (w === game.players[session.me] ? 'Você venceu!' : 'Você perdeu!') : w.name + ' venceu!';
      const L = [{ s: res, size: 32, c: w ? TEAMS[w.team].main : UI.text }, ...xpLines(), { s: isOnline() ? 'R ou Enter: revanche  ·  Esc: menu' : 'R ou Enter: jogar de novo  ·  Esc: menu', c: UI.muted }];
      if (isOnline() && session.id) L.push({ s: 'sessão ' + session.id.slice(0, 8), c: UI.dim });
      if (isOnline() && ui.msg) L.push({ s: ui.msg, c: UI.pink });
      centerPanel(L, 860, 38);
    }
  }
  if (ui.showHelp) centerPanel(HELP, 900, 32);
  else if (ui.showTable) drawAimTable();
  else if (ui.menu && inMatch()) drawPauseMenu();
}
