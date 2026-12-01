import { MAX_EQUIP, WEAPONS } from '../config.js';
import { ui } from '../model/state.js';
import { levelFromXp, unlockedAt } from '../model/progress.js';
import { api } from './api.js';

// Perfil do usuário logado (nível e arsenal), guardado na conta no servidor.
// As mudanças valem na hora aqui e são enviadas ao servidor; a resposta do servidor é a versão oficial.
export const profile = { username: null, xp: 0, loadout: [] };

export const myLevel = () => levelFromXp(profile.xp).level;
export const myUnlocked = () => unlockedAt(myLevel());

function refresh() { ui.profile = { xp: profile.xp, ...levelFromXp(profile.xp) }; ui.user = profile.username; }

// dados vindos do servidor (login, cadastro, /api/me); null = saiu da conta
export function setProfile(data) {
  profile.username = data?.username ?? null;
  profile.xp = Math.max(0, Number(data?.xp) || 0);
  profile.loadout = validLoadout(data?.loadout);
  refresh();
}

// mantém só armas existentes, liberadas e sem repetição, até o limite
export function validLoadout(list) {
  const ok = myUnlocked();
  return [...new Set(Array.isArray(list) ? list : [])].filter(id => WEAPONS[id] && ok.includes(id)).slice(0, MAX_EQUIP);
}

export function saveLoadout(list) {
  profile.loadout = validLoadout(list);
  if (!profile.username) return;
  api.saveLoadout(profile.loadout)
    .then(r => { if (r.ok) profile.loadout = validLoadout(r.data.loadout); })
    .catch(() => { /* sem conexão: fica a versão local até o próximo login */ });
}

// soma XP e devolve o que mudou: {before, after, unlocked: [ids liberados agora]}
export function addXp(n) {
  const before = myLevel();
  profile.xp += n; refresh();
  const after = myLevel();
  if (profile.username) {
    api.addXp(n).then(r => { if (r.ok) { profile.xp = r.data.xp; refresh(); } }).catch(() => {});
  }
  return { before, after, unlocked: unlockedAt(after).filter(id => !unlockedAt(before).includes(id)) };
}

// só para testes no console: muda o XP nesta aba, sem salvar na conta
export function setXp(n) { profile.xp = Math.max(0, n); refresh(); }
