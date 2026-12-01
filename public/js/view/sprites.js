import { LOOK, BOW_SHEETS, lookOption } from '../config.js';
import { rgb, clock } from './pixels.js';
import { scene } from './background.js';

// Sprites do jogo: a lápide (desenhada no código) e os heróis arqueiros, que vêm de folhas de sprite
// em public/img/herois/<n>/ (pacote gratuito da Craftpix).

const GRAVE = [
  '..oooo..',
  '.oSSSSo.',
  'oSSssSSo',
  'oSssssSo',
  'oSSssSSo',
  'oSSssSSo',
  'oSSSSSSo',
  'oooooooo',
];
const GRAVE_PAL = { o: [20, 20, 50], S: [150, 140, 176], s: [104, 92, 134] };

function makeSprite(rows, pal) {
  const h = rows.length, w = rows[0].length;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const k = c.getContext('2d');
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    const col = pal[ch]; if (!col) return;
    k.fillStyle = rgb(col); k.fillRect(x, y, 1, 1);
  }));
  return c;
}

export const SPR_GRAVE = makeSprite(GRAVE, GRAVE_PAL);

/* ================= heróis arqueiros =================
   Cada folha é uma tira de quadros de 42x42 virados para a direita, com os pés na linha 41.
   - Idle (4), Walk (6), Hurt (4), Death (8): o corpo inteiro, já com o arco na mão.
   - Attack (6): o corpo sem o braço do arco; por cima vai uma das folhas de braço, que dão a mira:
     '4' = para baixo (~-35°), '3' = reto (0°), '2' = diagonal (~35°), '1' = para cima (~80°).
     Quadros do braço: 0 mirando, 1–2 puxando a corda, 3 soltou, 4–5 pegando outra flecha. */
export const HERO_FRAME = 42;
export const HERO_FEET = 41;        // linha dos pés dentro do quadro
export const HERO_CX = 15;          // coluna do centro do corpo (o ponto que fica sobre p.x)
export const HERO_TOP = 27;         // altura do herói em px de buffer (do topo da cabeça aos pés)
const SHEETS = ['Idle', 'Walk', 'Attack', 'Hurt', 'Death', '1', '2', '3', '4'];
export const HERO_FRAMES = { Idle: 4, Walk: 6, Attack: 6, Hurt: 4, Death: 8, 1: 6, 2: 6, 3: 6, 4: 6 };

// heróis que têm folhas de arco novas (public/img/herois/<n>/arcos/<id>/, geradas por tools/gerar_arco.py); os outros usam o arco clássico
const BOW_HEROES = new Set(BOW_SHEETS);
// pasta do arco do visual para o herói da folha n ('' = clássico)
const bowOf = (look, n) => (BOW_HEROES.has(n) && look?.bow && look.bow !== 'none' ? lookOption('bow', look.bow).id : '');
export const heroHasBows = look => BOW_HEROES.has(heroSheet(look));

const cache = {};   // 'n' ou 'n/arco' → { Idle: Image, ... } (originais)
function sheetsOf(n, bow = '') {
  const key = bow ? `${n}/${bow}` : `${n}`;
  if (!cache[key]) {
    cache[key] = {};
    for (const s of SHEETS) {
      // o corpo da mira (Attack) é o mesmo em todos os arcos; as outras folhas mudam
      const src = bow && s !== 'Attack' ? `img/herois/${n}/arcos/${bow}/${s}.png` : `img/herois/${n}/${s}.png`;
      const img = new Image(); img.src = src; cache[key][s] = img;
    }
  }
  return cache[key];
}
const ready = img => img && img.complete && img.naturalWidth > 0;

/* Luz do cenário: para o herói combinar com o fundo, cada folha é recolorida uma vez por cenário.
   - o contorno (pixel colado na transparência) troca o azul-marinho pela sombra do cenário, quase preta;
   - as outras cores recebem um pouco da luz do céu (scene.light).
   Fica em cache por herói + cenário. */
const LIGHT_MIX = 0.14;
const mixc = (a, b, t) => [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t));
const lit = {};     // `${n}:${arco}:${cenário}:${folha}` → canvas
function litSheet(n, bow, name) {
  const key = `${n}:${bow}:${scene.id}:${name}`;
  if (lit[key]) return lit[key];
  const img = sheetsOf(n, bow)[name];
  if (!ready(img)) return null;
  const w = img.naturalWidth, h = img.naturalHeight, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const k = c.getContext('2d'); k.drawImage(img, 0, 0);
  const im = k.getImageData(0, 0, w, h), d = im.data;
  const light = scene.light || [255, 255, 255], line = mixc(scene.shade || [20, 20, 40], [10, 8, 22], .62);
  const alpha = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y * w + x) * 4 + 3];
  const edge = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
    if (alpha(x, y) && (!alpha(x - 1, y) || !alpha(x + 1, y) || !alpha(x, y - 1) || !alpha(x, y + 1))) edge[y * w + x] = 1;
  for (let i = 0; i < w * h; i++) {
    const o = i * 4; if (!d[o + 3]) continue;
    const c0 = [d[o], d[o + 1], d[o + 2]];
    const dark = c0[0] * .3 + c0[1] * .59 + c0[2] * .11 < 60;
    const out = edge[i] && dark ? line : mixc(c0, light, LIGHT_MIX);
    d[o] = out[0]; d[o + 1] = out[1]; d[o + 2] = out[2];
  }
  k.putImageData(im, 0, 0);
  return (lit[key] = c);
}

// número da folha do herói escolhido
// Arcos com efeito: a folha tem várias linhas (uma por fase do efeito, geradas por tools/gerar_arco.py) e o jogo
// percorre as linhas em laço o tempo todo, então o efeito anima parado, andando, mirando e carregando.
// Folhas comuns têm uma linha só.
const FX_STEP = 4;   // passos do jogo por fase do efeito (60/4 = 15 fases por segundo)
const fxRow = img => { const rows = Math.max(1, Math.round(img.height / HERO_FRAME)); return rows > 1 ? Math.floor(clock.t / FX_STEP) % rows : 0; };

export const heroSheet = look => lookOption('hero', look?.hero).sheet;

// carrega já no início para não piscar na primeira partida
export function preloadHeroes() {
  for (const n of [1, 2, 3]) sheetsOf(n);
  for (const o of LOOK.bow) if (o.id !== 'none') for (const n of BOW_HEROES) sheetsOf(n, o.id);
}

// folha do braço para o ângulo REAL do tiro (mira + inclinação do chão, de -35 a 125°)
export const armFor = angle => angle >= 58 ? '1' : angle >= 17 ? '2' : angle >= -15 ? '3' : '4';

/* Desenha o herói com os pés em (x, y) no contexto k, ampliado sc vezes.
   pose: { anim: 'Idle' | 'Walk' | 'Hurt' | 'Death', frame }  ou  { anim: 'Attack', arm: '1'|'2'|'3', frame }
   O herói é sempre desenhado em pé e sem giro: girar pixel art borra e serrilha, e em chão irregular
   a inclinação muda a cada passo e faria o sprite tremer. A inclinação aparece no arco (armFor).
   Devolve false se as imagens ainda não carregaram. */
export function drawHero(k, look, x, y, dir, pose, sc = 1) {
  const n = heroSheet(look), bow = bowOf(look, n);
  const body = litSheet(n, bow, pose.anim), arm = pose.arm ? litSheet(n, bow, pose.arm) : null;
  if (!body || (pose.arm && !arm)) return false;
  const F = HERO_FRAME, f = pose.frame % HERO_FRAMES[pose.anim];
  const bodyF = pose.anim === 'Attack' ? 0 : f;   // na mira o corpo fica parado; só o braço anima
  k.save();
  k.imageSmoothingEnabled = false;
  k.translate(Math.round(x), Math.round(y));
  if (dir < 0) k.scale(-1, 1);
  const dx = -HERO_CX * sc, dy = -HERO_FEET * sc, size = F * sc;
  k.drawImage(body, bodyF * F, fxRow(body) * F, F, F, dx, dy, size, size);
  if (arm) k.drawImage(arm, (f % HERO_FRAMES[pose.arm]) * F, fxRow(arm) * F, F, F, dx, dy, size, size);
  k.restore();
  return true;
}

// cor da aura (rgb) ou null; o arco-íris muda com o tempo
export function auraColor(aura, t) {
  if (aura === 'simple') return [200, 240, 255];
  if (aura === 'fire') return [255, 140, 60];
  if (aura === 'ice') return [140, 210, 255];
  if (aura === 'shock') return [255, 230, 90];
  if (aura === 'rainbow') return hsl((t * 3) % 360);
  return null;
}
function hsl(h) {
  const f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (0.6 - 0.4 * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return [f(0), f(8), f(4)];
}
