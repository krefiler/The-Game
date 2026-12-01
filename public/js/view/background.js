import { makeRng } from '../core/math.js';
import { VW, VH, BH, bc } from './pixels.js';
import { camBX, camBY } from './camera.js';
import { SCENES, SCENE_W, SCENE_H } from './scenes.js';

/* Fundo: cenários em camadas (pacotes de fundo da Craftpix, importados por tools/importar_cenarios.py).
   Cada mapa sorteia um cenário pela semente (no online sai igual nas duas máquinas). As camadas ficam presas
   à tela e andam com a câmera em velocidades diferentes (parallax): o céu fica parado e as mais próximas
   andam mais. Nos cenários só de céu, as nuvens também andam com o vento.
   O visual antigo (céu desenhado no código) está em backup/cenario-original/. */

export let scene = SCENES[0];
let drift = [];          // deslocamento das nuvens pelo vento, por camada (px do buffer)
const cache = {};        // id do cenário → [Image] na ordem das camadas

function layersOf(s) {
  if (!cache[s.id]) cache[s.id] = Array.from({ length: s.layers }, (_, i) => {
    const img = new Image(); img.src = `img/cenarios/${s.id}/${i + 1}.png`; return img;
  });
  return cache[s.id];
}
const ready = img => img.complete && img.naturalWidth > 0;

// carrega todos aos poucos, para o próximo mapa já abrir pronto
export function preloadScenes() { SCENES.forEach(layersOf); }

export function genBackground(seed) {
  const rng = makeRng(seed ^ 0x5bd1e995);   // fluxo próprio, separado do terreno
  scene = SCENES[Math.floor(rng(0, SCENES.length))];
  layersOf(scene);
  drift = new Array(scene.layers).fill(0);
}

// velocidade de cada camada em relação à câmera: 0 = céu parado; a da frente anda metade da câmera
const speed = (i, n) => i === 0 ? 0 : 0.06 + 0.44 * (i / Math.max(1, n - 1));

// nuvens seguem o vento (só nos cenários de céu, onde toda camada acima do céu é nuvem)
export function animateBackground(wind) {
  if (scene.kind !== 'sky') return;
  for (let i = 1; i < drift.length; i++) drift[i] += (wind * 0.014 + 0.02) * (0.4 + 0.6 * i / (drift.length - 1));
}

// desenhado no canto da câmera, por baixo do mundo; repete na horizontal para cobrir mapas largos
export function drawSky() {
  const ox = camBX(), oy = camBY(), imgs = layersOf(scene);
  // na vertical: com a câmera no alto do mapa aparece o topo do cenário; embaixo, a base
  const maxY = Math.max(1, BH - VH), y = oy - Math.round((SCENE_H - VH) * Math.min(1, oy / maxY));
  bc.fillStyle = '#7a9cd0'; bc.fillRect(ox, oy, VW, VH);   // enquanto as imagens carregam
  imgs.forEach((img, i) => {
    if (!ready(img)) return;
    const shift = ((ox * speed(i, imgs.length) - drift[i]) % SCENE_W + SCENE_W) % SCENE_W;
    for (let x = -Math.round(shift); x < VW; x += SCENE_W) bc.drawImage(img, ox + x, y);
  });
  haze(bc, ox, oy, VW, VH);
}

/* Névoa na cor do céu por cima do fundo: o cenário recua um pouco e personagens e terreno
   (desenhados depois, com a mesma luz) ficam na frente. Mais forte nos cenários com chão,
   que têm mais detalhe competindo com o jogo. */
const HAZE = { land: .2, sky: .1 };
function haze(k, x, y, w, h) {
  const L = scene.light || [200, 210, 230];
  k.fillStyle = `rgba(${L},${HAZE[scene.kind] ?? .15})`; k.fillRect(x, y, w, h);
}

// o cenário atual dentro de um quadro (prévia do herói no editor), ampliado sc vezes, mostrando a base
export function drawSceneBox(k, x, y, w, h, sc) {
  const imgs = layersOf(scene), sw = Math.ceil(w / sc), sh = Math.ceil(h / sc);
  const sx = Math.max(0, Math.round((SCENE_W - sw) / 2)), sy = Math.max(0, SCENE_H - sh);
  k.save(); k.imageSmoothingEnabled = false;
  k.fillStyle = '#7a9cd0'; k.fillRect(x, y, w, h);
  for (const img of imgs) if (ready(img)) k.drawImage(img, sx, sy, sw, sh, x, y, sw * sc, sh * sc);
  haze(k, x, y, w, h);
  k.restore();
}
