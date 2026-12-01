import { game, current, remoteTurn } from '../model/state.js';
import { bc, clock, rgb, fillCircle } from './pixels.js';
import { TEAMS, UI } from './palette.js';
import { SPR_UNIT, SPR_GRAVE, UNIT_H } from './sprites.js';

// Desenho das coisas que se movem no mundo: rastros, caixas, jogadores e projéteis.

export function drawTrails() {
  const p = current();
  for (const q of game.players) {
    bc.fillStyle = q === p ? 'rgba(255,246,208,.55)' : 'rgba(255,246,208,.18)';
    for (let i = 0; i < q.trail.length; i += 4) { const [x, y] = q.trail[i]; bc.fillRect(Math.round(x / 2), Math.round(y / 2), 1, 1); }
  }
}

export function drawCrate(c) {
  const x = Math.round(c.x / 2), y = Math.round(c.y / 2);
  if (!c.landed) { // paraquedas
    bc.fillStyle = UI.outline; bc.fillRect(x - 6, y - 13, 13, 4); bc.fillRect(x - 5, y - 14, 11, 1);
    bc.fillStyle = UI.pink; bc.fillRect(x - 5, y - 13, 11, 2); bc.fillStyle = '#fff4d0'; bc.fillRect(x - 1, y - 13, 3, 2);
    bc.fillStyle = '#c8d4f0'; for (let i = 0; i < 4; i++) { bc.fillRect(x - 5 + i, y - 10 + i, 1, 1); bc.fillRect(x + 5 - i, y - 10 + i, 1, 1); }
  }
  bc.fillStyle = UI.outline; bc.fillRect(x - 4, y - 7, 9, 8);
  bc.fillStyle = '#c8864a'; bc.fillRect(x - 3, y - 6, 7, 6);
  bc.fillStyle = '#8a5a3a'; bc.fillRect(x - 3, y - 4, 7, 1); bc.fillRect(x, y - 6, 1, 6);
  bc.fillStyle = UI.yellow; bc.fillRect(x - 3, y - 6, 2, 1);
}

export function drawUnit(q) {
  const t = clock.t, ph = game.phase;
  const bx = Math.round(q.x / 2), by = Math.round(q.y / 2);
  if (!q.alive) { if (q.y < game.seaY) bc.drawImage(SPR_GRAVE, bx - 4, by - 7); return; }
  const mine = q === current();
  const moving = mine && !q.cpu && (ph === 'aim' || game.repoT > 0) && q.moving;
  const bob = (mine && !moving && (ph === 'aim' || ph === 'banner') && Math.floor(t / 24) % 2) ? 1 : 0;
  const hop = (moving && Math.floor(q.walk / 6) % 2) ? -1 : 0;
  const oy = by - 6 + bob + hop, a = Math.round(q.angle) * Math.PI / 180;
  // cano da arma
  const pts = []; for (let i = 3; i <= 11; i++) pts.push([Math.round(bx + Math.cos(a) * q.dir * i), Math.round(oy - Math.sin(a) * i)]);
  bc.fillStyle = UI.outline; for (const [x, y] of pts) bc.fillRect(x - 1, y - 1, 3, 3);
  pts.forEach(([x, y], i) => { bc.fillStyle = i > 6 ? '#fff4d0' : '#b8bcd8'; bc.fillRect(x, y, 1, 1); });
  bc.drawImage(q.dir > 0 ? SPR_UNIT[q.team].r : SPR_UNIT[q.team].l, bx - 7, by - UNIT_H + 1 + bob + hop);
  if (q.hurt && q.hurt % 4 < 2) {
    bc.globalCompositeOperation = 'lighter'; bc.fillStyle = 'rgba(255,255,255,.6)';
    bc.fillRect(bx - 6, by - UNIT_H + 2 + bob, 12, UNIT_H - 1); bc.globalCompositeOperation = 'source-over';
  }
  // congelado: bloco de gelo translúcido por cima do personagem
  if (q.status.frozen) {
    bc.fillStyle = 'rgba(150,220,255,.38)'; bc.fillRect(bx - 7, by - UNIT_H, 15, UNIT_H + 1);
    bc.fillStyle = 'rgba(240,252,255,.8)'; bc.fillRect(bx - 7, by - UNIT_H, 15, 1); bc.fillRect(bx - 7, by - UNIT_H, 1, UNIT_H); bc.fillRect(bx - 4, by - UNIT_H + 3, 1, 3);
  }
  // barra de vida
  const hy = by - UNIT_H - 4 + hop;
  bc.fillStyle = UI.outline; bc.fillRect(bx - 8, hy, 16, 4);
  bc.fillStyle = UI.empty; bc.fillRect(bx - 7, hy + 1, 14, 2);
  bc.fillStyle = q.hp > 50 ? UI.green : q.hp > 25 ? UI.yellow : UI.red; bc.fillRect(bx - 7, hy + 1, Math.ceil(14 * q.hp / 100), 2);
  drawStatusIcons(q, bx + 10, hy);
  // seta da vez e linha de mira
  if (mine && (ph === 'aim' || ph === 'charging' || ph === 'banner')) {
    const ay = hy - 8 + Math.round(Math.sin(t * 0.12) * 1.5);
    bc.fillStyle = UI.outline; bc.fillRect(bx - 4, ay - 1, 9, 2); bc.fillRect(bx - 3, ay + 1, 7, 2); bc.fillRect(bx - 2, ay + 3, 5, 1); bc.fillRect(bx - 1, ay + 4, 3, 1);
    bc.fillStyle = UI.yellow; bc.fillRect(bx - 3, ay, 7, 1); bc.fillRect(bx - 2, ay + 1, 5, 1); bc.fillRect(bx - 1, ay + 2, 3, 1); bc.fillRect(bx, ay + 3, 1, 1);
    if (!q.cpu && ph !== 'banner') {
      for (let i = 16; i <= 44; i += 4) {
        const x = Math.round(bx + Math.cos(a) * q.dir * i), y = Math.round(oy - Math.sin(a) * i);
        bc.fillStyle = (i / 4) % 2 ? 'rgba(255,246,208,.9)' : 'rgba(255,216,106,.6)'; bc.fillRect(x, y, 1, 1);
      }
    }
  }
}

// ícones minúsculos dos debuffs ao lado da barra de vida (chama, floco, raio)
function drawStatusIcons(q, x, y) {
  const s = q.status, put = (c, dx, dy) => { bc.fillStyle = c; bc.fillRect(x + dx, y + dy, 1, 1); };
  if (s.burn) { bc.fillStyle = UI.outline; bc.fillRect(x - 1, y - 2, 5, 6); put('#ff7a3a', 1, -1); put('#ff7a3a', 0, 0); put('#ffb050', 1, 0); put('#ff7a3a', 2, 0); put('#ffe070', 1, 1); put('#ffb050', 0, 2); put('#ffb050', 2, 2); put('#ff7a3a', 1, 2); x += 6; }
  if (s.frozen) { bc.fillStyle = UI.outline; bc.fillRect(x - 1, y - 2, 5, 6); for (const [dx, dy] of [[1, -1], [1, 0], [1, 1], [1, 2], [0, 0], [2, 0], [0, 2], [2, 2]]) put('#bff0ff', dx, dy); x += 6; }
  if (s.shock) { bc.fillStyle = UI.outline; bc.fillRect(x - 1, y - 2, 5, 6); for (const [dx, dy] of [[2, -1], [1, 0], [0, 1], [1, 1], [2, 1], [1, 2], [0, 3]]) put('#ffe46a', dx, dy); }
}

// chamas deixadas pelo fogo: labaredas pequenas que tremulam
export function drawFlames() {
  const t = clock.t;
  for (const f of game.flames) {
    const x = Math.round(f.x / 2), y = Math.round(f.y / 2), h = 2 + ((t >> 2) + x) % 3;
    bc.fillStyle = '#c8485a'; bc.fillRect(x - 1, y - 1, 3, 1);
    bc.fillStyle = '#ff7a3a'; bc.fillRect(x - 1, y - h, 1, h); bc.fillRect(x + 1, y - h + 1, 1, h - 1);
    bc.fillStyle = '#ffe070'; bc.fillRect(x, y - h - 1, 1, h);
  }
}

// cada time tem o tiro da sua cor (Sol dourado, Lua azul); armas especiais têm visual próprio
export function drawProjectile(b) {
  const S = TEAMS[b.owner.team].shot, TR = S.trail;
  b.tr.forEach(([x, y], i) => { const c = TR[Math.min(TR.length - 1, Math.floor(i / b.tr.length * TR.length))]; bc.fillStyle = rgb(c); bc.fillRect(Math.round(x / 2), Math.round(y / 2), 1, 1); });
  const x = Math.round(b.x / 2), y = Math.round(b.y / 2), O = UI.outline;
  if (b.kind === 'grenade') {
    fillCircle(x, y, 2.6, O); fillCircle(x, y, 1.8, '#4caf6a'); bc.fillStyle = '#b6f08a'; bc.fillRect(x - 1, y - 1, 1, 1);
    if (Math.floor(b.fuse / (b.fuse < 60 ? 5 : 12)) % 2) { bc.fillStyle = '#ff5a5a'; bc.fillRect(x, y - 3, 1, 1); }
  } else if (b.kind === 'drill') {
    const sp = Math.hypot(b.vx, b.vy) || 1, dx = b.drilling ? b.dx : b.vx / sp, dy = b.drilling ? b.dy : b.vy / sp;
    for (let i = -2; i <= 2; i++) { const px = Math.round(x + dx * i), py = Math.round(y + dy * i); bc.fillStyle = O; bc.fillRect(px - 1, py - 1, 3, 3); }
    for (let i = -2; i <= 2; i++) { const px = Math.round(x + dx * i), py = Math.round(y + dy * i); bc.fillStyle = i > 0 ? '#e6ecff' : i === -2 ? '#ffb050' : '#9aa0c0'; bc.fillRect(px, py, 1, 1); }
  } else if (b.kind === 'tele') {
    fillCircle(x, y, 2.6, O); fillCircle(x, y, 1.8, UI.teal); bc.fillStyle = '#ffffff'; bc.fillRect(x, y, 1, 1);
    if (b.age % 6 < 3) { bc.fillStyle = 'rgba(230,255,255,.8)'; bc.fillRect(x - 3, y, 7, 1); bc.fillRect(x, y - 3, 1, 7); }
  } else if (b.kind === 'fire') {        // bola de fogo com rabo de chama
    fillCircle(x, y, 2.8, O); fillCircle(x, y, 2.1, '#ff7a3a'); fillCircle(x, y, 1.1, '#ffe070');
    bc.fillStyle = (clock.t >> 2) % 2 ? '#ffb050' : '#ff5a3a'; bc.fillRect(x - Math.sign(b.vx || 1) * 3, y - 1, 1, 1);
  } else if (b.kind === 'ice') {         // cristal de gelo em losango
    bc.fillStyle = O; bc.fillRect(x - 1, y - 3, 3, 7); bc.fillRect(x - 3, y - 1, 7, 3);
    bc.fillStyle = '#9fe4ff'; bc.fillRect(x, y - 2, 1, 5); bc.fillRect(x - 2, y, 5, 1); bc.fillStyle = '#ffffff'; bc.fillRect(x, y, 1, 1);
  } else if (b.kind === 'lightning') {   // esfera elétrica piscando
    fillCircle(x, y, 2.6, O); fillCircle(x, y, 1.8, (clock.t >> 1) % 2 ? '#fff6a0' : '#ffe046');
    bc.fillStyle = '#ffffff'; bc.fillRect(x, y, 1, 1);
    if (clock.t % 4 < 2) { bc.fillStyle = 'rgba(255,250,200,.9)'; bc.fillRect(x + 2, y - 3, 1, 2); bc.fillRect(x - 3, y + 2, 2, 1); }
  } else if (b.kind === 'shard') {
    bc.fillStyle = O; bc.fillRect(x - 1, y - 1, 3, 3); bc.fillStyle = S.core; bc.fillRect(x, y, 1, 1);
  } else if (b.big || b.kind === 'frag') {
    fillCircle(x, y, 3, O); fillCircle(x, y, 2.4, b.kind === 'frag' ? UI.dim : S.big); fillCircle(x - 1, y - 1, 1, '#fff2c8');
  } else {
    bc.fillStyle = O; bc.fillRect(x - 1, y - 2, 3, 5); bc.fillRect(x - 2, y - 1, 5, 3);
    bc.fillStyle = S.core; bc.fillRect(x - 1, y - 1, 3, 3); bc.fillStyle = '#fff6d8'; bc.fillRect(x, y, 1, 1);
  }
}

// brilho dos projéteis (modo 'lighter')
export function drawProjectileGlow(b) {
  const g = TEAMS[b.owner.team].shot.glow;
  fillCircle(b.x / 2, b.y / 2, b.big ? 9 : 6, `rgba(${g},.16)`);
  fillCircle(b.x / 2, b.y / 2, b.big ? 5 : 3, 'rgba(255,230,180,.22)');
}

// usado pelo HUD: quem está jogando localmente pode ver o aviso de reposicionamento
export const showRepositionHint = () => {
  const p = current();
  return game.repoT > 0 && game.phase === 'flying' && !p.cpu && !remoteTurn() && p.alive;
};
