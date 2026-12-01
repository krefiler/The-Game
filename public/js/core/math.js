export const rnd = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Gerador com semente (mulberry32): mapa, posições e vento inicial saem iguais nas duas máquinas no online.
export function makeRng(seed) {
  let s = seed | 0;
  return (a, b) => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return a + ((t ^ (t >>> 14)) >>> 0) / 4294967296 * (b - a);
  };
}
