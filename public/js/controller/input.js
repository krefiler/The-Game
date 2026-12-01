// Teclado: guarda as teclas seguradas (keys) e repassa os toques para o controller do jogo.
export const keys = {};

const BLOCK_SCROLL = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'];

export function bindInput({ down, up }) {
  addEventListener('keydown', e => {
    if (BLOCK_SCROLL.includes(e.code)) e.preventDefault();
    keys[e.code] = true;
    if (!e.repeat) down(e.code);
  });
  addEventListener('keyup', e => {
    keys[e.code] = false;
    up(e.code);
  });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
}

// Mouse/toque no canvas, em coordenadas da tela do jogo (0..1000 x 0..560, independente do tamanho na página).
// down(x, y) no clique, drag(x, y, dx, dy) ao arrastar com o botão apertado, up() ao soltar.
export function bindPointer(canvas, { down, drag, up }) {
  let last = null;
  const pos = e => ({ x: e.offsetX * canvas.width / canvas.clientWidth, y: e.offsetY * canvas.height / canvas.clientHeight });
  canvas.addEventListener('pointerdown', e => { last = pos(e); canvas.setPointerCapture(e.pointerId); down(last.x, last.y); });
  canvas.addEventListener('pointermove', e => {
    if (!last) return;
    const p = pos(e); drag(p.x, p.y, p.x - last.x, p.y - last.y); last = p;
  });
  const end = () => { if (last) { last = null; up(); } };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
}

export const holdingLeft = () => !!keys.ArrowLeft;
export const holdingRight = () => !!keys.ArrowRight;
