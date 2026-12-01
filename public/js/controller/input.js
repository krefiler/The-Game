// Teclado: guarda as teclas seguradas (keys) e repassa os toques para o controller do jogo.
// Teclas digitadas em campos de formulário (login) não chegam ao jogo.
export const keys = {};

const BLOCK_SCROLL = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Tab'];   // Tab troca de aba no jogo
const inForm = e => e.target instanceof Element && !!e.target.closest('input, textarea, select, button, form');

export function bindInput({ down, up }) {
  addEventListener('keydown', e => {
    if (inForm(e)) return;
    if (BLOCK_SCROLL.includes(e.code)) e.preventDefault();
    keys[e.code] = true;
    if (!e.repeat) down(e.code);
  });
  addEventListener('keyup', e => {
    keys[e.code] = false;
    if (!inForm(e)) up(e.code);
  });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
}

export const holdingLeft = () => !!keys.ArrowLeft;
export const holdingRight = () => !!keys.ArrowRight;
