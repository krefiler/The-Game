// Chamadas HTTP para as contas no servidor (server.py + accounts.py).
// A sessão vai num cookie HttpOnly, que o navegador manda sozinho; o JS nunca vê o token.
async function call(path, body) {
  const r = await fetch('/api/' + path, body === undefined
    ? { credentials: 'same-origin' }
    : { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  let data = {};
  try { data = await r.json(); } catch { /* resposta sem JSON */ }
  return { ok: r.ok, status: r.status, data };
}

export const api = {
  me: () => call('me'),
  login: (username, password) => call('login', { username, password }),
  register: (username, password) => call('register', { username, password }),
  logout: () => call('logout', {}),
  saveProfile: (loadout, appearance) => call('profile', { loadout, appearance }),
  addXp: gain => call('xp', { gain }),
};
