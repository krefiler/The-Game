import { WEAPONS, WEAPON_IDS, MAX_LEVEL, XP, LEVELS } from '../config.js';

// Progressão: níveis, XP e armas liberadas. Só cálculos; quem salva o perfil é o controller.

// XP necessário para sair do nível lv e ir para o próximo (150, 200, 250...)
export const xpToNext = lv => XP.firstLevel + XP.perLevel * (lv - 1);

// nível a partir do XP total: {level, into (XP dentro do nível), need (XP do nível; 0 no máximo)}
export function levelFromXp(xp) {
  let lv = 1;
  while (lv < MAX_LEVEL && xp >= xpToNext(lv)) { xp -= xpToNext(lv); lv++; }
  return { level: lv, into: xp, need: lv < MAX_LEVEL ? xpToNext(lv) : 0 };
}

export const unlockedAt = lv => WEAPON_IDS.filter(id => WEAPONS[id].level <= lv);

// XP da partida a partir das estatísticas do jogador; mult = multiplicador da dificuldade da CPU
export function matchXp(stats, won, mult = 1) {
  const lines = [['partida', XP.play]];
  const dmg = Math.min(XP.damageCap, Math.round(stats.dmg * XP.perDamage));
  if (dmg) lines.push(['dano', dmg]);
  if (won) lines.push(['vitória', XP.win]);
  if (stats.seaKO) lines.push(['inimigo no mar', XP.seaKO * stats.seaKO]);
  if (stats.combos) lines.push(['combinações', XP.combo * stats.combos]);
  const base = lines.reduce((s, l) => s + l[1], 0);
  const total = Math.round(base * mult);
  return { lines, base, mult, total };
}

// equipamento da CPU: até 3 armas do nível da dificuldade, entre as que ela sabe usar
export function cpuLoadout(levelIdx, usable, pick = 3) {
  const L = LEVELS[levelIdx];
  let pool = unlockedAt(L.level).filter(id => usable.includes(id));
  // na dificuldade com combinações, leva os elementos que se combinam
  if (L.combos) { const el = pool.filter(id => WEAPONS[id].element); pool = [...el, ...pool.filter(id => !el.includes(id))]; return pool.slice(0, pick); }
  pool = [...pool].sort(() => Math.random() - .5);
  return pool.slice(0, pick);
}
