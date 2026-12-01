import { on } from '../core/events.js';
import { game, ui, inMatch, current, localPlayer, isOnline, session } from '../model/state.js';

// Som do jogo, todo sintetizado com Web Audio (sem arquivos de áudio): efeitos de tiro/explosão/água etc.
// reagindo aos eventos do model, e música em laço (uma faixa calma no menu e outra mais agitada na partida).
// O navegador só libera o áudio depois de um clique ou tecla, então o contexto nasce no primeiro gesto.
// Erro aqui nunca pode derrubar o jogo: todo handler de evento passa por try/catch.

const KEY = 'duelo.som';
const MUSIC_VOL = .5;
export const cfg = { music: true, sfx: true };   // preferências (guardadas no navegador)
try { Object.assign(cfg, JSON.parse(localStorage.getItem(KEY))); } catch { /* sem armazenamento: vale só nesta visita */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch { /* ignora */ } };

let ac = null, musicBus = null, sfxBus = null, noiseBuf = null;

export function unlockAudio() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    const comp = ac.createDynamicsCompressor();
    const master = ac.createGain(); master.gain.value = .8;
    master.connect(comp); comp.connect(ac.destination);
    musicBus = ac.createGain(); musicBus.gain.value = cfg.music ? MUSIC_VOL : 0; musicBus.connect(master);
    sfxBus = ac.createGain(); sfxBus.gain.value = cfg.sfx ? 1 : 0; sfxBus.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume();
}
addEventListener('pointerdown', unlockAudio, true);
addEventListener('keydown', unlockAudio, true);

export function toggleMusic() { cfg.music = !cfg.music; save(); if (ac) musicBus.gain.value = cfg.music ? MUSIC_VOL : 0; }
export function toggleSfx() { cfg.sfx = !cfg.sfx; save(); if (ac) sfxBus.gain.value = cfg.sfx ? 1 : 0; }

/* ---------- instrumentos ---------- */
const mtof = n => 440 * 2 ** ((n - 69) / 12);

// nota: oscilador com envelope; slide = frequência final (desliza de f até slide)
function tone(f, dur, { type = 'square', vol = .2, slide = 0, delay = 0, bus = sfxBus, attack = .005 } = {}) {
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + .03);
}

// ruído filtrado (explosões, água, chamas); from → to = varredura do filtro
function noise(dur, { vol = .3, from = 2000, to = 200, type = 'lowpass', q = 1, delay = 0, bus = sfxBus } = {}) {
  const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf;
  f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random() * 1.2); s.stop(t + dur + .03);
}

/* ---------- efeitos ---------- */
// ouve um evento do model; só toca com o áudio liberado e os efeitos ligados
function hear(type, fn) {
  on(type, d => { try { if (ac && cfg.sfx && ac.state === 'running') fn(d || {}); } catch (e) { console.warn('som', type, e); } });
}
// evita encher o ouvido quando muitos eventos chegam juntos (fragmentos, furadeira)
const last = {};
const gate = (k, ms) => { const t = performance.now(); if (t - (last[k] || 0) < ms) return false; last[k] = t; return true; };

const cannon = (v = 1, deep = 1) => {
  noise(.28, { vol: .5 * v, from: 1400, to: 140 });
  tone(190 / deep, .22, { type: 'sine', vol: .55 * v, slide: 55 / deep });
};

hear('shot:fired', ({ pow = 70, item }) => {
  const v = .6 + pow / 250;
  switch (item) {
    case 'tele': return;                                   // o som do teletransporte toca quando ele chega
    case 'bomb': cannon(1.1, 1.8); noise(.5, { vol: .3, from: 600, to: 80, delay: .02 }); break;
    case 'drill': cannon(.7); for (let i = 0; i < 5; i++) tone(120 + (i % 2) * 40, .06, { type: 'sawtooth', vol: .12, delay: .05 * i }); break;
    case 'fire': noise(.45, { vol: .35, from: 500, to: 2600, type: 'bandpass', q: 1.2 }); tone(260, .4, { type: 'sawtooth', vol: .12, slide: 720 }); break;
    case 'ice': noise(.25, { vol: .15, from: 6000, to: 3000, type: 'highpass' }); tone(1300, .25, { type: 'triangle', vol: .22, slide: 1900 }); tone(1900, .3, { type: 'triangle', vol: .16, delay: .08 }); break;
    case 'lightning': noise(.2, { vol: .2, from: 5000, to: 1500, type: 'highpass' }); tone(2000, .16, { type: 'sawtooth', vol: .2, slide: 90 }); tone(1600, .12, { type: 'sawtooth', vol: .15, slide: 120, delay: .09 }); break;
    case 'grenade': cannon(.8, 1.3); tone(700, .05, { vol: .15, delay: .12 }); break;
    case 'triple': cannon(v); noise(.22, { vol: .25, from: 2400, to: 400, delay: .03 }); break;
    case 'frag': cannon(v); tone(900, .05, { vol: .12, delay: .1 }); tone(1100, .05, { vol: .12, delay: .15 }); break;
    default: cannon(v);                                    // tiro normal e duplo
  }
});

hear('shot:exploded', ({ r = 28, big, element }) => {
  if (!gate('boom', 40)) return;
  const s = Math.min(2, r / 28);
  noise(.3 + .35 * s, { vol: .55, from: 1900, to: 90 });
  tone(130, .35 + .25 * s, { type: 'sine', vol: .6, slide: 32 });
  if (big) { noise(.8, { vol: .35, from: 500, to: 50, delay: .04 }); tone(70, .7, { type: 'sine', vol: .5, slide: 26 }); }
  noise(.25, { vol: .18, from: 4000, to: 900, type: 'bandpass', delay: .1 });   // terra caindo
  if (element === 'fire') for (let i = 0; i < 6; i++) noise(.06, { vol: .2, from: 4000, to: 2500, type: 'highpass', delay: .08 + i * .07 });
  if (element === 'ice') { tone(1800, .4, { type: 'triangle', vol: .2, slide: 700 }); tone(2400, .3, { type: 'triangle', vol: .15, slide: 1200, delay: .05 }); noise(.3, { vol: .2, from: 7000, to: 3000, type: 'highpass' }); }
  if (element === 'shock') { tone(2400, .25, { type: 'sawtooth', vol: .2, slide: 80 }); tone(1800, .2, { type: 'sawtooth', vol: .15, slide: 100, delay: .1 }); }
});

hear('shot:drilled', () => { if (gate('drill', 55)) { noise(.07, { vol: .22, from: 1200, to: 500, type: 'bandpass' }); tone(95, .06, { type: 'sawtooth', vol: .1 }); } });

hear('water:splash', ({ big }) => {
  if (!gate('splash', 60)) return;
  noise(big ? .6 : .35, { vol: big ? .45 : .3, from: 1400, to: 250, type: 'bandpass', q: .8 });
  tone(520, .18, { type: 'sine', vol: .12, slide: 160, delay: .04 });
});

hear('player:hurt', ({ dmg = 10, fall }) => {
  if (fall) { noise(.12, { vol: .35, from: 500, to: 120 }); tone(150, .18, { type: 'sine', vol: .4, slide: 60 }); return; }
  tone(360 + Math.min(dmg, 60) * 2, .14, { vol: .16, slide: 150 });
});
hear('player:killed', ({ sea }) => { tone(420, .7, { type: 'sawtooth', vol: .2, slide: 50 }); if (!sea) noise(.3, { vol: .3, from: 900, to: 100 }); });
hear('player:teleported', () => { tone(300, .25, { type: 'sine', vol: .25, slide: 1500 }); tone(1500, .25, { type: 'sine', vol: .2, slide: 300, delay: .13 }); });
hear('crate:dropped', () => { tone(1400, .6, { type: 'sine', vol: .1, slide: 500 }); tone(880, .18, { vol: .12, delay: .6 }); });
hear('crate:collected', () => [1047, 1319, 1568].forEach((f, i) => tone(f, .12, { vol: .16, delay: i * .07 })));
hear('status:applied', ({ el }) => {
  if (el === 'burn') noise(.25, { vol: .2, from: 3000, to: 1500, type: 'highpass' });
  else if (el === 'frozen') tone(1500, .2, { type: 'triangle', vol: .15, slide: 900 });
  else if (el === 'shock') tone(1700, .12, { type: 'sawtooth', vol: .14, slide: 150 });
});
hear('combo', () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, .16, { type: 'square', vol: .15, delay: i * .06 })); tone(90, .5, { type: 'sine', vol: .5, slide: 40 }); });
hear('sea:rising', () => noise(1.2, { vol: .3, from: 300, to: 50 }));
hear('turn:timeout', () => tone(150, .35, { type: 'sawtooth', vol: .18, slide: 90 }));
hear('turn:begin', ({ p }) => {
  const mine = p === localPlayer();
  tone(mine ? 880 : 660, .1, { type: 'triangle', vol: .12 }); tone(mine ? 1175 : 880, .16, { type: 'triangle', vol: .12, delay: .09 });
});
hear('match:over', () => {
  const lost = isOnline() ? game.winner !== game.players[session.me] : game.mode === 'cpu' && game.winner !== game.players[0];
  const notes = lost ? [392, 349, 311, 262] : [523, 659, 784, 1047, 784, 1047];
  notes.forEach((f, i) => tone(f, lost ? .3 : .16, { type: 'square', vol: .16, delay: i * (lost ? .22 : .11) }));
});

// cliques da interface (menu de pausa)
export function playUi(kind) {
  try {
    if (!ac || !cfg.sfx || ac.state !== 'running') return;
    if (kind === 'move') tone(660, .05, { vol: .1 });
    else if (kind === 'back') { tone(520, .06, { vol: .12 }); tone(390, .08, { vol: .12, delay: .05 }); }
    else { tone(660, .06, { vol: .12 }); tone(990, .09, { vol: .12, delay: .05 }); }
  } catch (e) { console.warn('som', e); }
}

// chamado a cada passo da view: enquanto a força carrega, uma matraca que sobe de tom
let chargeN = 0;
export function soundTick() {
  if (!ac || !cfg.sfx || ac.state !== 'running' || game.phase !== 'charging' || !inMatch()) { chargeN = 0; return; }
  if (current() !== localPlayer() || ++chargeN % 4) return;
  try { tone(200 + game.power * 9, .05, { vol: .07 }); } catch (e) { console.warn('som', e); }
}

/* ---------- música ---------- */
// progressão em Lá menor (Am F C G Am F G E), 16 passos de semicolcheia por compasso, 8 compassos em laço
const BASS = [45, 41, 48, 43, 45, 41, 43, 40];
const CHORD = [[57, 60, 64], [53, 57, 60], [55, 60, 64], [55, 59, 62], [57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 56, 59]];
// melodia: [nota MIDI, duração em passos]; 0 = pausa; cada compasso soma 16
const MELODY = [
  [[69, 3], [72, 3], [76, 4], [72, 2], [69, 4]],
  [[65, 3], [69, 3], [72, 4], [69, 2], [65, 4]],
  [[67, 3], [72, 3], [76, 4], [72, 2], [67, 4]],
  [[71, 3], [74, 3], [79, 4], [74, 2], [71, 4]],
  [[76, 4], [74, 2], [72, 2], [69, 4], [72, 2], [74, 2]],
  [[77, 4], [76, 2], [72, 2], [69, 4], [72, 2], [76, 2]],
  [[74, 3], [71, 3], [74, 4], [79, 4], [74, 2]],
  [[76, 4], [71, 2], [68, 2], [71, 4], [0, 4]],
];
// em que passo de cada compasso começa cada nota da melodia
const MELODY_AT = MELODY.map(bar => { let s = 0; const m = {}; for (const [n, len] of bar) { m[s] = [n, len]; s += len; } return m; });

const TRACKS = { menu: { bpm: 100 }, battle: { bpm: 138 } };
let track = null, step = 0, nextT = 0;

function playStep(name, i, t, dur) {
  const bar = Math.floor(i / 16) % 8, s = i % 16, battle = name === 'battle', delay = t - ac.currentTime;
  const o = { bus: musicBus, delay };
  const m = MELODY_AT[bar][s];
  if (m && m[0]) tone(mtof(m[0]), m[1] * dur * .92, { ...o, type: battle ? 'square' : 'triangle', vol: battle ? .07 : .12, attack: .01 });
  if (battle) {
    if (s % 2 === 0) tone(mtof(BASS[bar] + (s % 8 === 4 ? 12 : 0)), dur * 1.8, { ...o, type: 'triangle', vol: .2 });
    tone(mtof(CHORD[bar][[0, 1, 2, 1][s % 4]] + 12), dur * .7, { ...o, type: 'square', vol: .035 });
    if (s === 0 || s === 8 || s === 10) tone(150, .12, { ...o, type: 'sine', vol: .35, slide: 45 });                     // bumbo
    if (s === 4 || s === 12) noise(.12, { ...o, vol: .14, from: 3000, to: 1200, type: 'bandpass' });                      // caixa
    if (s % 2 === 0) noise(.04, { ...o, vol: .05, from: 8000, to: 6000, type: 'highpass' });                              // chimbal
  } else {
    if (s === 0) CHORD[bar].forEach(n => tone(mtof(n), dur * 15, { ...o, type: 'sine', vol: .05, attack: .25 }));         // pad
    if (s === 0 || s === 8) tone(mtof(BASS[bar]), dur * 7, { ...o, type: 'sine', vol: .16, attack: .02 });
  }
}

setInterval(() => {
  try {
    if (!ac || ac.state !== 'running') return;
    // pausa/instruções abertas: a música abaixa para dar para ouvir o menu
    const duck = ui.menu || ui.showHelp || ui.showTable ? .35 : 1;
    musicBus.gain.setTargetAtTime(cfg.music ? MUSIC_VOL * duck : 0, ac.currentTime, .08);
    const want = !cfg.music || game.phase === 'login' ? null : inMatch() ? 'battle' : 'menu';
    if (want !== track) { track = want; step = 0; nextT = ac.currentTime + .08; }
    if (!track) return;
    if (nextT < ac.currentTime) nextT = ac.currentTime + .05;   // ficou suspenso (aba em segundo plano): recomeça
    const dur = 60 / TRACKS[track].bpm / 4;
    while (nextT < ac.currentTime + .3) { playStep(track, step, nextT, dur); step++; nextT += dur; }
  } catch (e) { console.warn('música', e); }
}, 60);
