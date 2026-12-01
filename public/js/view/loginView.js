// Tela de login: formulário HTML (index.html) por cima do canvas.
const box = document.getElementById('login');
const form = document.getElementById('login-form');
const errorEl = form.querySelector('.login-erro');

export function showLogin(msg = '') {
  box.hidden = false;
  errorEl.textContent = msg;
  (form.username.value ? form.password : form.username).focus();
}

export function hideLogin() { box.hidden = true; form.password.value = ''; }
export function setLoginError(msg) { errorEl.textContent = msg; }
export function setLoginBusy(busy) { for (const el of form.elements) el.disabled = busy; }

// handler(acao, usuario, senha) — acao = 'login' | 'register'
export function onLoginSubmit(handler) {
  form.addEventListener('submit', e => {
    e.preventDefault();
    const action = e.submitter?.value === 'register' ? 'register' : 'login';
    handler(action, form.username.value.trim(), form.password.value);
  });
}
