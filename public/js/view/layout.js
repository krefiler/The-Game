// Posições dos elementos clicáveis da tela (canvas 1000x560).
// A view desenha nesses lugares e o controller de mouse usa os mesmos números para saber o que foi clicado.

export const inRect = (pt, r) => pt.x >= r.x && pt.x < r.x + r.w && pt.y >= r.y && pt.y < r.y + r.h;

// tela de equipamento: grade 5x2 de armas + botões
export const LOADOUT = {
  card: i => ({ x: 54 + (i % 5) * 180, y: 106 + Math.floor(i / 5) * 150, w: 172, h: 142 }),
  back: { x: 300, y: 452, w: 180, h: 44 },
  ok: { x: 520, y: 452, w: 180, h: 44 },
};

// HUD da partida: os 3 slots de arma da barra de baixo
export const HUD_BAR_Y = 494;
// (a barra de força numerada ocupa 160..504; os slots vêm depois dela)
export const HUD_SLOT = i => ({ x: 512 + i * 160, y: HUD_BAR_Y, w: 156, h: 56 });
