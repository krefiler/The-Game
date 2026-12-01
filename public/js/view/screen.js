import { FONT, UI } from './palette.js';

// Canvas visível (1000x560): texto com contorno e painéis no estilo da interface.
export let canvas = null, ctx = null;

export function initScreen(c) {
  canvas = c;
  ctx = c.getContext('2d');
}

export function txt(s, x, y, size, color, align = 'left') {
  ctx.font = `${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = UI.ink;
  for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [2, 2]]) ctx.fillText(s, x + dx, y + dy);
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}

// painel azul-noite com moldura dourada fina e cantos ornamentados (losango com gema turquesa)
export function panel(x, y, w, h, border = UI.gold) {
  ctx.fillStyle = UI.ink; ctx.fillRect(x + 2, y, w - 4, h); ctx.fillRect(x, y + 2, w, h - 4);
  ctx.fillStyle = 'rgba(16,26,68,.94)'; ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
  ctx.fillStyle = border;
  ctx.fillRect(x + 6, y + 2, w - 12, 2); ctx.fillRect(x + 6, y + h - 4, w - 12, 2); ctx.fillRect(x + 2, y + 6, 2, h - 12); ctx.fillRect(x + w - 4, y + 6, 2, h - 12);
  ctx.fillStyle = 'rgba(255,236,180,.16)'; ctx.fillRect(x + 8, y + 6, w - 16, 2);
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x + 8, y + h - 8, w - 16, 2);
  for (const [cx, cy] of [[x + 4, y + 4], [x + w - 4, y + 4], [x + 4, y + h - 4], [x + w - 4, y + h - 4]]) {
    ctx.fillStyle = UI.ink; ctx.fillRect(cx - 6, cy - 2, 12, 4); ctx.fillRect(cx - 2, cy - 6, 4, 12); ctx.fillRect(cx - 4, cy - 4, 8, 8);
    ctx.fillStyle = border; ctx.fillRect(cx - 4, cy - 2, 8, 4); ctx.fillRect(cx - 2, cy - 4, 4, 8);
    ctx.fillStyle = UI.teal; ctx.fillRect(cx - 2, cy - 2, 4, 4);
    ctx.fillStyle = '#e6fffb'; ctx.fillRect(cx - 2, cy - 2, 2, 2);
  }
}

export function chevron(x, y, dir, color) {
  ctx.fillStyle = color;
  for (let i = 0; i < 4; i++) { const dx = dir > 0 ? i * 2 : -i * 2; ctx.fillRect(x + dx, y - 6 + i * 2, 2, 2); ctx.fillRect(x + dx, y + 4 - i * 2, 2, 2); }
}

export function centerPanel(lines, w = 520, gap = 44) {
  const h = 40 + lines.length * gap, x = (1000 - w) / 2, y = (560 - h) / 2 - 20;
  panel(x, y, w, h);
  lines.forEach((l, i) => txt(l.s, 500, y + 40 + i * gap, l.size || 16, l.c || UI.text, 'center'));
}
