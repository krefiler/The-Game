import { game, ui, isOnline } from '../model/state.js';
import { showLogin, hideLogin, setLoginError, setLoginBusy, onLoginSubmit } from '../view/loginView.js';
import { api } from './api.js';
import { setProfile } from './profile.js';
import { reconnect, leaveOnline } from './network.js';

// Login: ao abrir a página pergunta ao servidor se já há sessão; senão mostra o formulário.
// Cada conta tem seu próprio nível e arsenal, salvos no servidor.

export async function initAuth() {
  onLoginSubmit(submit);
  if (location.protocol === 'file:') { askLogin('abra pelo servidor: python3 server.py'); return; }
  try {
    const r = await api.me();
    if (r.ok) loggedIn(r.data); else askLogin();
  } catch { askLogin('sem conexão com o servidor'); }
}

function askLogin(msg = '') {
  game.phase = 'login';
  showLogin(msg);
}

async function submit(action, username, password) {
  setLoginBusy(true);
  try {
    const r = action === 'register' ? await api.register(username, password) : await api.login(username, password);
    if (r.ok) { hideLogin(); loggedIn(r.data); }
    else setLoginError(r.data.erro || 'não deu certo, tente de novo');
  } catch {
    setLoginError('sem conexão com o servidor');
  } finally {
    setLoginBusy(false);
  }
}

function loggedIn(data) {
  setProfile(data);
  ui.msg = '';
  game.phase = 'menu';
  reconnect();                                   // o WebSocket passa a saber quem é o jogador
  document.getElementById('game').focus();
}

export async function logout() {
  if (isOnline() || game.phase === 'lobby') leaveOnline();
  try { await api.logout(); } catch { /* mesmo sem resposta, sai localmente */ }
  setProfile(null);
  reconnect();
  askLogin('você saiu da conta');
}
