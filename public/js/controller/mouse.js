// Mouse (e toque, via pointer events): converte a posição para coordenadas do canvas (1000x560)
// e repassa para o controller do jogo.
export function bindMouse(canvas, { move, down, up }) {
  const toCanvas = e => {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left - canvas.clientLeft) * canvas.width / canvas.clientWidth,
      y: (e.clientY - r.top - canvas.clientTop) * canvas.height / canvas.clientHeight,
    };
  };
  canvas.addEventListener('pointermove', e => move(toCanvas(e)));
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    canvas.focus();
    canvas.setPointerCapture?.(e.pointerId);   // continua recebendo o "soltar" mesmo fora do canvas
    e.preventDefault();
    down(toCanvas(e));
  });
  canvas.addEventListener('pointerup', e => { if (e.button === 0) up(toCanvas(e)); });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
}
