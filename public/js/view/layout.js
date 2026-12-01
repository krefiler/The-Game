import { ui } from '../model/state.js';

// Posições dos elementos clicáveis da tela (canvas 1000x560).
// A view desenha nesses lugares e o controller de mouse usa os mesmos números para saber o que foi clicado.

export const inRect = (pt, r) => pt.x >= r.x && pt.x < r.x + r.w && pt.y >= r.y && pt.y < r.y + r.h;

// tela de equipamento: abas, grade 5x2 de armas (aba Arsenal), linhas de visual (aba Personagem) e botões
export const LOADOUT = {
  tabs: { arsenal: { x: 300, y: 34, w: 190, h: 40 }, char: { x: 510, y: 34, w: 190, h: 40 } },
  card: i => ({ x: 54 + (i % 5) * 180, y: 106 + Math.floor(i / 5) * 150, w: 172, h: 142 }),
  preview: { x: 54, y: 104, w: 300, h: 290 },
  row: i => ({ x: 372, y: 104 + i * 32, w: 574, h: 28 }),
  prev: i => ({ x: 660, y: 104 + i * 32, w: 40, h: 28 }),
  next: i => ({ x: 900, y: 104 + i * 32, w: 40, h: 28 }),
  balanced: { x: 54, y: 452, w: 230, h: 44 },
  back: { x: 300, y: 452, w: 180, h: 44 },
  ok: { x: 520, y: 452, w: 180, h: 44 },
};

// HUD da partida: os 3 slots de arma da barra de baixo
export const HUD_BAR_Y = 494;
// (a barra de força numerada ocupa 160..504; os slots vêm depois dela)
export const HUD_SLOT = i => ({ x: 512 + i * 160, y: HUD_BAR_Y, w: 156, h: 56 });

// botão MENU no alto da partida (entre o painel do vento e o da rodada) e o menu de pausa (Esc)
export const MENU_BTN = { x: 636, y: 10, w: 104, h: 48 };
export const PAUSE = {
  panel: { x: 280, y: 112, w: 440, h: 350 },
  item: (i, confirm) => ({ x: 310, y: 180 + i * 46 + (confirm ? 40 : 0), w: 380, h: 40 }),   // confirmação: desce para caber o aviso
};
// ids dos itens do menu de pausa (o desenho dá o texto; o controller dá a ação)
const PAUSE_ITEMS = ['resume', 'music', 'sfx', 'help', 'quit'];
const PAUSE_CONFIRM = ['yes', 'no'];
export const pauseIds = () => (ui.menu?.confirm ? PAUSE_CONFIRM : PAUSE_ITEMS);
