// Mouse (e toque, via pointer events): converte a posição para coordenadas do canvas (1000x560)
// e repassa para o controller do jogo.
// Botão esquerdo: move/down/up. Botão direito arrastado: pan(dx, dy) — move o mapa (a diferença em px do canvas).
export function bindMouse(canvas, { move, down, up, pan }) {
  const toCanvas = e => {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left - canvas.clientLeft) * canvas.width / canvas.clientWidth,
      y: (e.clientY - r.top - canvas.clientTop) * canvas.height / canvas.clientHeight,
    };
  };
  let panFrom = null;   // posição anterior enquanto o botão direito está segurado
  canvas.addEventListener('pointermove', e => {
    const pt = toCanvas(e);
    if (panFrom) { pan?.(pt.x - panFrom.x, pt.y - panFrom.y); panFrom = pt; return; }
    move(pt);
  });
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0 && e.button !== 2) return;
    canvas.focus();
    canvas.setPointerCapture?.(e.pointerId);   // continua recebendo o "soltar" mesmo fora do canvas
    e.preventDefault();
    if (e.button === 2) { panFrom = toCanvas(e); return; }
    down(toCanvas(e));
  });
  canvas.addEventListener('pointerup', e => {
    if (e.button === 2) { panFrom = null; return; }
    if (e.button === 0) up(toCanvas(e));
  });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
}
