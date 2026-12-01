import { WEAPONS, WEAPON_IDS, MAX_EQUIP, LEVELS, SEA_Y0, MAX_LEVEL, LOOK, LOOK_CATS, LOOK_LABELS, lookOption } from '../config.js';
import { game, session, ui, current, isOnline } from '../model/state.js';
import { clock } from './pixels.js';
import { TEAMS, UI } from './palette.js';
import { ctx, txt, panel, chevron, centerPanel } from './screen.js';
import { showRepositionHint } from './entities.js';
import { fx } from './fx.js';
import { LOADOUT, HUD_SLOT } from './layout.js';
import { characterSprite, auraColor, SPR_W, SPR_H, FEET_ROW, ANCHOR } from './character.js';
import { looksAt } from '../model/progress.js';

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

function drawHud(p) {
  const ph = game.phase;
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

  // barra inferior: ângulo/fôlego · força · 3 armas equipadas (teclas 1–3)
  const by = 494;
  panel(12, by, 140, 56);
  txt('ÂNG ' + Math.round(p.angle) + '°', 26, by + 20, 16, UI.text);
  for (let i = 0; i < 20; i++) { ctx.fillStyle = i < Math.ceil(p.stamina / p.staminaMax * 20) ? UI.green : UI.empty; ctx.fillRect(26 + i * 5, by + 36, 4, 8); }

  panel(160, by, 312, 56, p.status.shock ? UI.yellow : UI.gold);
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

  const locked = !!p.status.shock;   // eletrificado: sem armas especiais
  for (let i = 0; i < MAX_EQUIP; i++) {
    const id = p.loadout[i], { x, w } = HUD_SLOT(i);
    const sel = id && game.item === id, has = id && p.items[id] > 0 && !locked;
    panel(x, by, w, 56, sel ? UI.teal : UI.gold);
    if (sel) { ctx.fillStyle = 'rgba(142,230,255,.18)'; ctx.fillRect(x + 4, by + 4, w - 8, 48); }
    txt(String(i + 1), x + 14, by + 17, 14, UI.gold, 'center');
    if (!id) { txt('vazio', x + w / 2, by + 30, 12, UI.dim, 'center'); continue; }
    weaponIcon(id, x + 42, by + 30, !has);
    txt(WEAPONS[id].name.replace('Tiro ', ''), x + 64, by + 22, 12, has ? UI.text : UI.dim);
    txt(locked ? 'bloqueada' : '×' + p.items[id], x + 64, by + 40, 14, has ? UI.text : UI.dim);
  }
}

const HELP = [
  { s: 'INSTRUÇÕES', size: 24, c: UI.gold },
  { s: 'setas esquerda/direita: andar · cima/baixo: ângulo' },
  { s: 'segure ESPAÇO para carregar a força e solte para atirar' },
  { s: 'mouse: o cano segue o cursor · segure o clique e solte para atirar' },
  { s: 'após atirar: 2 s para se reposicionar com as setas' },
  { s: '1 2 3 ou clique no slot: armas equipadas · tiro normal sempre livre' },
  { s: 'fogo queima 3 turnos · gelo congela 2 · raio eletrifica 1' },
  { s: 'combinações: gelo+fogo, fogo+gelo, gelo+raio, fogo+raio' },
  { s: 'fogo deixa chamas na grama · gelo no mar vira plataforma' },
  { s: 'quedas altas machucam · armaduras dão bônus pequenos (aba Personagem)' },
  { s: 'suprimentos da rodada 8 · mar sobe a partir da 16' },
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
  // prévia do boneco (com aura, asas e capa na cor do time); mostra até peças bloqueadas, só para ver
  const P = LOADOUT.preview, t = clock.t, team = L.who;
  const look = previewLook(L);
  const locked = LOOK_CATS.filter(cat => lookOption(cat, look[cat]).level > lv);
  panel(P.x, P.y, P.w, P.h);
  const sc = 8, sw = SPR_W * sc, sh = SPR_H * sc, cx = P.x + P.w / 2, feetY = P.y + P.h - 40;
  const ac = auraColor(look.aura, t);
  if (ac) {
    const pulse = 1 + Math.sin(t * 0.1) * .1;
    ctx.globalCompositeOperation = 'lighter';
    for (const [r, a] of [[100, .08], [76, .1]]) { ctx.fillStyle = `rgba(${ac},${a})`; ctx.beginPath(); ctx.arc(cx, feetY - 8 * sc, r * pulse, 0, 6.29); ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over';
  }
  const spr = characterSprite(look, team, t >> 3);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(spr.r, Math.round(cx - ANCHOR.r * sc), feetY - FEET_ROW * sc, sw, sh);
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
    chevron(pv.x + 22, pv.y + 16, -1, sel ? UI.gold : UI.dim);
    chevron(nx.x + 14, nx.y + 16, 1, sel ? UI.gold : UI.dim);
    const mid = (pv.x + pv.w + nx.x) / 2;
    if (open) {
      txt(o.name, mid, r.y + r.h / 2, 12, sel ? UI.teal : UI.text, 'center');
    } else {
      txt(`${o.name} · nível ${o.level}`, mid + 8, r.y + r.h / 2, 12, UI.dim, 'center');
      lockIcon(mid - 92, r.y + r.h / 2);
    }
    if (cat === 'skin' || cat === 'hairColor') { // amostra da cor
      ctx.fillStyle = UI.ink; ctx.fillRect(r.x + 150, r.y + 9, 16, 14);
      ctx.fillStyle = `rgb(${o.c})`; ctx.fillRect(r.x + 152, r.y + 11, 12, 10);
    }
  });
  // descrição da linha atual: armadura mostra o bônus; o resto é só visual
  const cat = LOOK_CATS[L.row], o = LOOK[cat][L.browse[cat] ?? LOOK[cat].findIndex(x => x.id === L.look[cat])];
  const desc = cat === 'armor' ? `${o.name}: ${o.bonus}` : `${LOOK_LABELS[cat]}: só visual, sem bônus`;
  txt(o.level <= lv ? desc : `${o.name}: libera no nível ${o.level}`, 500, 410, 14, UI.text, 'center');
  if (locked.length) txt(`prévia com ${locked.length} peça${locked.length > 1 ? 's' : ''} bloqueada${locked.length > 1 ? 's' : ''}: não ${locked.length > 1 ? 'serão salvas' : 'será salva'} (fica o que está liberado)`, 500, 434, 12, UI.pink, 'center');
  else if (L.balanced) txt('modo equilibrado ligado: os bônus de armadura ficam desligados nesta partida', 500, 434, 12, UI.pink, 'center');
  else txt('só a armadura dá bônus  ·  a cor do time aparece na barra de vida, na seta e na capa', 500, 434, 12, UI.muted, 'center');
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
    drawHud(p);
    if (showRepositionHint()) txt('REPOSICIONE-SE  ' + Math.ceil(game.repoT / 60) + 's', 500, 100, 16, UI.teal, 'center');
    if (ph === 'banner') { panel(280, 200, 440, 68); txt(isOnline() && game.cur === session.me ? 'Sua vez!' : 'Vez de ' + p.name, 500, 234, 24, TEAMS[p.team].main, 'center'); }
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
  if (ui.showHelp) centerPanel(HELP, 900, 36);
}
