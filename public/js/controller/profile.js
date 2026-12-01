import { MAX_EQUIP, WEAPONS } from '../config.js';
import { ui } from '../model/state.js';
import { levelFromXp, unlockedAt } from '../model/progress.js';

// Perfil do jogador desta máquina (XP e último equipamento), salvo no navegador (localStorage).
const KEY = 'duelo-de-artilharia:perfil';
export const profile = { xp: 0, loadout: [] };

export const myLevel = () => levelFromXp(profile.xp).level;
export const myUnlocked = () => unlockedAt(myLevel());

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch { /* navegador sem armazenamento: segue sem salvar */ }
}

function refresh() { ui.profile = { xp: profile.xp, ...levelFromXp(profile.xp) }; }

export function loadProfile() {
  try { Object.assign(profile, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* perfil corrompido: começa do zero */ }
  profile.xp = Math.max(0, Number(profile.xp) || 0);
  profile.loadout = validLoadout(profile.loadout);
  refresh();
}

// mantém só armas existentes, liberadas e sem repetição, até o limite
export function validLoadout(list) {
  const ok = myUnlocked();
  return [...new Set(Array.isArray(list) ? list : [])].filter(id => WEAPONS[id] && ok.includes(id)).slice(0, MAX_EQUIP);
}

export function saveLoadout(list) { profile.loadout = validLoadout(list); save(); }

// soma XP e devolve o que mudou: {before, after, unlocked: [ids liberados agora]}
export function addXp(n) {
  const before = myLevel();
  profile.xp += n; save(); refresh();
  const after = myLevel();
  const unlocked = unlockedAt(after).filter(id => !unlockedAt(before).includes(id));
  return { before, after, unlocked };
}

// para testes no console: define o XP direto
export function setXp(n) { profile.xp = Math.max(0, n); save(); refresh(); }
