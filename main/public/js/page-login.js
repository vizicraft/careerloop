import { api, qs, setMsg, getParam, getMe } from '/js/app.js';

getMe().then((user) => {
  if (user) {
    const next = getParam('next');
    location.replace(next && next.startsWith('/') ? next : '/account.html');
  }
});
const form = qs('#login-form');
const msg = qs('#msg');
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  setMsg(msg, '');
  const email = qs('#email').value.trim();
  const password = qs('#password').value;
  if (!email || !password) return setMsg(msg, 'Please enter your email and password.');
  const btn = form.querySelector('button[type="submit"]');
  btn.disabled = true; btn.textContent = 'Logging in...';
  try {
    await api('/api/auth/login', { method:'POST', body: JSON.stringify({ email, password }) });
    const next = getParam('next');
    location.href = next && next.startsWith('/') ? next : '/account.html';
  } catch (err) {
    setMsg(msg, err.message || 'Could not log in.');
  } finally {
    btn.disabled = false; btn.textContent = 'Log in';
  }
});
  
