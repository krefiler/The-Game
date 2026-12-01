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

export const holdingLeft = () => !!keys.ArrowLeft;
export const holdingRight = () => !!keys.ArrowRight;
