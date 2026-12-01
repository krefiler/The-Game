// Regras e números ajustáveis do jogo.
// Unidades do "mundo": px lógicos, 60 atualizações por segundo. A tela mostra 1000x560 do mundo por vez.

export const SCREEN_W = 1000, SCREEN_H = 560;
export const FPS = 60;

// tamanho do mapa da partida atual (cada mapa tem o seu; só newWorld muda, via setWorldSize)
export let W = 1000, H = 560;
export function setWorldSize(w, h) { W = w; H = h; }

/* física dos tiros (VMAX = velocidade com força 100; WIND_K = empurrão do vento por ponto)
   Ajustados juntos para valer a fórmula da força cheia, na convenção dos jogos do gênero:
     força 95  →  ângulo = 90 − distância + 2 × vento a favor + desnível × distância ÷ HEIGHT_DIV
   (distância e desnível na régua; desnível positivo = alvo mais baixo)
   "vento a favor" = vento no sentido para onde o jogador está virado (contra = negativo).
   Ex.: distância 13, vento a favor 3 → 90 − 13 + 6 = 83°, força 95 (cai a ~1 px do alvo em chão plano).
   Distância 5 a 14, vento −6 a 6: erro mediano ~25 px (o raio de dano do tiro normal é 40).
   Ilhas ou morros no caminho do arco ainda pedem ajuste fino do jogador, como em todo jogo do gênero.
   Mudou GRAVITY, VMAX, WIND_K, FULL_POWER ou RULER.unit? Refaça o ajuste, senão a fórmula deixa de valer. */
export const GRAVITY = 0.25, VMAX = 28.45, WIND_K = 0.0084, SUB = 6;
export const FULL_POWER = 95;   // força da fórmula "full"
export const WIND_MULT = 2;     // graus por ponto de vento na fórmula
export const HEIGHT_DIV = 50;   // correção de desnível da fórmula (ajustada por simulação junto com a física acima)
// força: segurando Espaço ela sobe POWER_SPEED por frame (0,75 → enche em ~2,2 s) e fica parada no 100
// enquanto segurar. O tiro sai com a força arredondada (o número que aparece na barra).
export const POWER_SPEED = 0.75;
// ângulo pelas setas: cada toque muda exatamente 1°; segurando, depois de AIM_REPEAT_DELAY frames,
// anda 1° a cada AIM_REPEAT_EVERY frames (congelado: o dobro do intervalo)
export const AIM_REPEAT_DELAY = 20, AIM_REPEAT_EVERY = 5;
// inclinação do terreno: o personagem acompanha o chão e o tiro sai no ângulo real = mira + inclinação
// (no lado para onde está virado). TILT_SPAN = distância (px, cada lado) usada para medir o chão.
export const TILT_MAX = 35, TILT_SPAN = 12;

// turnos
export const TURN_TIME = 25;     // segundos por rodada
export const BANNER_TIME = 60;   // frames do aviso "Vez de ..."
export const REPO_TIME = 120;    // frames (2 s) para se reposicionar após atirar

// suprimentos: caem na rodada DROP_FROM e depois a cada DROP_EVERY rodadas (+1 munição de uma arma equipada)
export const DROP_FROM = 8, DROP_EVERY = 3;

// mar e morte súbita: o mar começa SEA_DEPTH px acima do fundo do mapa;
// a partir de SUDDEN_FROM ele sobe SEA_RISE px por rodada, até no máximo SEA_RISE_MAX px
export const SEA_DEPTH = 98, SUDDEN_FROM = 16, SEA_RISE = 14, SEA_RISE_MAX = 322, SEA_SPEED = 0.3;

/* ================= mapas =================
   Cada partida sorteia um mapa com a semente da partida (no online os dois veem o mesmo).
   w x h = tamanho do mundo em px; o formato de cada um fica em model/maps.js. */
export const MAPS = [
  { id: 'hills',       name: 'Colinas Douradas', w: 1800, h: 760 },
  { id: 'archipelago', name: 'Arquipélago',      w: 2200, h: 780 },
  { id: 'canyon',      name: 'Desfiladeiro',     w: 1700, h: 860 },
  { id: 'peak',        name: 'Pico Central',     w: 2000, h: 840 },
  { id: 'skies',       name: 'Ilhas do Céu',     w: 2000, h: 860 },
];

// réguas de distância: 1 unidade = RULER.unit px (10 unidades = uma tela de largura)
// marks = marcas no mini mapa (1 a 10); screenMarks = marcas na régua da tela, que anda com o mapa
export const RULER = { unit: 100, marks: 10, screenMarks: 20 };

// corpo do herói arqueiro (mundo; ~27 px de buffer = 54 de altura): medidas a partir dos pés
export const BODY_Y = 24;   // centro do corpo (alvo dos tiros e das explosões) acima dos pés
export const HIT_R = 21;    // raio de acerto direto em volta do centro do corpo
export const MUZZLE_Y = 20; // altura do cano/arco acima dos pés
export const HEAD_Y = 54;   // topo da cabeça acima dos pés

// queda
export const FALL_SAFE = 7, FALL_DMG = 6;  // acima desta velocidade de impacto, FALL_DMG de dano por unidade

/* ================= arsenal =================
   O jogador equipa até MAX_EQUIP armas antes da partida, entre as liberadas pelo nível.
   O tiro normal fica sempre disponível e não ocupa espaço. ammo = munição por partida. */
export const MAX_EQUIP = 3;
export const WEAPONS = {
  triple:    { name: 'Tiro triplo',    ammo: 2, level: 1,  desc: '3 tiros em leque, dano menor' },
  double:    { name: 'Tiro duplo',     ammo: 2, level: 1,  desc: '2 tiros seguidos' },
  grenade:   { name: 'Granada',        ammo: 2, level: 2,  desc: 'quica e explode depois de 3 s' },
  fire:      { name: 'Fogo',           ammo: 2, level: 2,  desc: 'queimadura: -6 de vida por turno, 3 turnos', element: 'fire' },
  drill:     { name: 'Broca',          ammo: 2, level: 4,  desc: 'cava um túnel e explode lá dentro' },
  ice:       { name: 'Gelo',           ammo: 2, level: 5,  desc: 'congelado: metade do movimento e mira lenta, 2 turnos', element: 'ice' },
  frag:      { name: 'Fragmentação',   ammo: 1, level: 7,  desc: 'explode e solta 5 bombinhas' },
  lightning: { name: 'Raio',           ammo: 2, level: 8,  desc: 'eletrificado: força oscila rápido e sem armas especiais, 1 turno', element: 'shock' },
  tele:      { name: 'Teletransporte', ammo: 1, level: 10, desc: 'você aparece onde o tiro cair' },
  bomb:      { name: 'Bomba grande',   ammo: 1, level: 12, desc: 'explosão enorme' },
};
export const WEAPON_IDS = Object.keys(WEAPONS);
// armas que a CPU sabe usar (caem onde a mira calculou; granada quica, broca cava e teletransporte não servem)
export const CPU_WEAPONS = ['triple', 'double', 'fire', 'ice', 'frag', 'lightning', 'bomb'];

export const SHOT = {
  normal: { r: 28, dmg: 38 },
  triple: { r: 20, dmg: 22, spread: 6 },
  doubleDelay: 25,                         // frames entre os dois tiros do duplo
  bomb: { r: 46, dmg: 55 },
  grenade: { r: 32, dmg: 42, fuse: 180 },  // explode 3 s depois do disparo
  drill: { r: 30, dmg: 40, len: 80, tunnel: 8 },
  frag: { r: 24, dmg: 26 },
  shard: { r: 16, dmg: 14 },
  fire: { r: 24, dmg: 24 },
  ice: { r: 24, dmg: 20 },
  lightning: { r: 24, dmg: 22 },
};
// fragmentos: ângulos e velocidades fixos (sem sorteio) para o online simular igual nas duas máquinas
export const SHARDS = [[-150, 3.4], [-120, 4.2], [-90, 4.8], [-60, 4.2], [-30, 3.4]];

/* ================= elementos =================
   Durações contadas em turnos da vítima. O mesmo elemento de novo renova a duração, sem acumular. */
export const STATUS = {
  burnDmg: 6, burnTurns: 3,      // fogo: dano no início de cada turno da vítima
  frozenTurns: 2,                // gelo
  frozenMove: 0.5,               // congelado anda metade
  frozenAim: 0.5,                // e mira na metade da velocidade
  shockTurns: 1,                 // raio
  shockCharge: 2.5,              // eletrificado: a barra de força oscila 2,5x mais rápido
};
// combinações: um elemento atinge quem já está com outro debuff
export const COMBOS = {
  melt:     { name: 'DERRETIMENTO',   dmg: 12 },             // congelado + fogo: remove o gelo
  thermal:  { name: 'CHOQUE TÉRMICO', dmg: 8, frozen: 1 },   // queimando + gelo: apaga o fogo, congela só 1 turno
  shatter:  { name: 'ESTILHAÇAR',     dmg: 15 },             // congelado + raio: quebra o gelo e eletrifica
  overload: { name: 'SOBRECARGA',     burn: 3, shock: 2 },   // queimando + raio: queimadura volta a 3, eletrificado dura 2
};
// elementos no mapa
export const MAP_FX = {
  flameTurns: 1,                 // fogo deixa chamas na grama por 1 turno (quem encosta pega fogo)
  flameSpread: 14,               // alcance extra das chamas além da explosão
  icePlatformW: 84, icePlatformH: 8,
  icePlatformTurns: 2,           // gelo que cai no mar vira plataforma por 2 turnos
};

/* ================= progressão ================= */
export const MAX_LEVEL = 12;
export const XP = {
  firstLevel: 150, perLevel: 50, // 150 XP para o nível 2, +50 a cada nível seguinte (200, 250...)
  play: 20, perDamage: 0.5, damageCap: 50, win: 50, seaKO: 25, combo: 10,
};

// CPU: cada dificuldade equivale a um nível de jogador (armas desse nível) e dá mais XP conforme fica difícil.
// hit = chance de mirar um tiro certeiro (não é mostrada ao jogador); wind = quanto do vento ela considera ao errar.
export const LEVELS = [
  { n: 'Fácil',   hit: .20, level: 1,  wind: 0,  xp: 0.75,
    look: { hero: 'drop', armor: 'none', aura: 'none', trail: 'none' } },
  { n: 'Médio',   hit: .35, level: 4,  wind: .5, xp: 1,
    look: { hero: 'hood', armor: 'leather', aura: 'none', trail: 'none' } },
  { n: 'Difícil', hit: .55, level: 8,  wind: 1,  xp: 1.25,
    look: { hero: 'cat', armor: 'gold', aura: 'shock', trail: 'none' } },
  { n: 'Expert',  hit: .80, level: 12, wind: 1,  xp: 1.5, combos: true,
    look: { hero: 'hood', armor: 'legend', aura: 'rainbow', trail: 'sparkle' } },
];

/* ================= personagem =================
   Visual liberado por nível. Só armadura e arco dão bônus pequenos (armadura até ~8%, arco até +5,5% de dano), um de cada por vez.
   A cor do time aparece na barra de vida, na seta acima da cabeça e na pena da flecha.
   Manter os ids e níveis em sincronia com LOOK_LEVEL em accounts.py. */
export const LOOK = {
  // herói: arqueiros vindos das folhas de sprite em public/img/herois (view/sprites.js)
  hero: [
    { id: 'cat', name: 'Gata', level: 1, sheet: 1 },
    { id: 'hood', name: 'Capuz', level: 1, sheet: 2 },
    { id: 'drop', name: 'Gota', level: 1, sheet: 3 },
  ],
  // arco: 'none' é o arco do pacote original; os outros vêm de folhas geradas por tools/gerar_arco.py em
  // public/img/herois/<herói>/arcos/<id>/ para os três heróis (BOW_SHEETS). Dão um bônus pequeno de dano
  // (atk, multiplica o dano das explosões que o jogador causa: +0,5% no nível 2, +0,5 ponto a cada arco, +5,5% no 12).
  // O bônus só vale para heróis que têm os arcos e some no modo equilibrado, como o da armadura.
  bow: [
    { id: 'none', name: 'Arco clássico', level: 1, bonus: 'sem bônus' },
    { id: 'b1', name: 'Arco de Jade', level: 2, bonus: '+0,5% de dano', atk: 1.005 },
    { id: 'b1fx', name: 'Jade Gotejante', level: 3, bonus: '+1% de dano', atk: 1.010 },
    { id: 'b2', name: 'Arco Dourado', level: 4, bonus: '+1,5% de dano', atk: 1.015 },
    { id: 'b2fx', name: 'Dourado Cintilante', level: 5, bonus: '+2% de dano', atk: 1.020 },
    { id: 'b3', name: 'Arco Sombrio', level: 6, bonus: '+2,5% de dano', atk: 1.025 },
    { id: 'b3fx', name: 'Sombrio Espinhoso', level: 7, bonus: '+3% de dano', atk: 1.030 },
    { id: 'b4', name: 'Arco Carmesim', level: 8, bonus: '+3,5% de dano', atk: 1.035 },
    { id: 'b4fx', name: 'Carmesim Tentacular', level: 9, bonus: '+4% de dano', atk: 1.040 },
    { id: 'b5', name: 'Arco de Obsidiana', level: 10, bonus: '+4,5% de dano', atk: 1.045 },
    { id: 'b6', name: 'Arco de Lava', level: 11, bonus: '+5% de dano', atk: 1.050 },
    { id: 'b6fx', name: 'Lava Elétrica', level: 12, bonus: '+5,5% de dano', atk: 1.055 },
  ],
  armor: [
    { id: 'none', name: 'Sem armadura', level: 1, bonus: 'sem bônus' },
    { id: 'leather', name: 'Couro', level: 3, bonus: '+5 de vida (105 no total)', hp: 5 },
    { id: 'iron', name: 'Ferro', level: 5, bonus: '-8% de dano de explosões', blast: 0.92 },
    { id: 'gold', name: 'Ouro', level: 7, bonus: '+15% de movimento por turno', move: 1.15 },
    { id: 'arcane', name: 'Arcana', level: 10, bonus: 'debuffs duram 1 turno a menos (mínimo 1)', debuff: 1 },
    { id: 'legend', name: 'Lendária', level: 12, bonus: '+8 de vida e -5% de dano', hp: 8, dmg: 0.95 },
  ],
  aura: [
    { id: 'none', name: 'Sem aura', level: 1 },
    { id: 'simple', name: 'Simples', level: 5 },
    { id: 'fire', name: 'Fogo', level: 8 },
    { id: 'ice', name: 'Gelo', level: 8 },
    { id: 'shock', name: 'Raio', level: 8 },
    { id: 'rainbow', name: 'Arco-íris', level: 12 },
  ],
  trail: [
    { id: 'none', name: 'Sem rastro', level: 1 },
    { id: 'sparkle', name: 'Partículas', level: 10 },
  ],
};
// folhas de herói (campo sheet de LOOK.hero) que têm os arcos novos
export const BOW_SHEETS = [1, 2, 3];
export const LOOK_CATS = ['hero', 'bow', 'armor', 'aura', 'trail'];
export const LOOK_LABELS = { hero: 'Herói', bow: 'Arco', armor: 'Armadura', aura: 'Aura', trail: 'Rastro' };
export const DEFAULT_LOOK = { hero: 'cat', bow: 'none', armor: 'none', aura: 'none', trail: 'none' };
export const P2_LOOK = { ...DEFAULT_LOOK, hero: 'drop' };
export const lookOption = (cat, id) => LOOK[cat].find(o => o.id === id) || LOOK[cat][0];
