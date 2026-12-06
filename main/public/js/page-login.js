import { api, qs, setMsg, getParam } from '/js/app.js';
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
    location.href = next && next.startsWith('/') ? next : '/jobs.html';
  } catch (err) {
    setMsg(msg, err.message || 'Could not log in.');
  } finally {
    btn.disabled = false; btn.textContent = 'Log in';
  }
});
  
