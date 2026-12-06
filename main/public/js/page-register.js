import { api, qs, setMsg, getParam, getMe } from '/js/app.js';

getMe().then((user) => {
  if (user) {
    const next = getParam('next');
    location.replace(next && next.startsWith('/') ? next : '/account.html');
  }
});
const form = qs('#register-form');
const msg = qs('#msg');
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  setMsg(msg, '');
  const name = qs('#name').value.trim();
  const email = qs('#email').value.trim();
  const password = qs('#password').value;
  if (!name || !email || !password) return setMsg(msg, 'Please fill in all fields.');
  if (password.length < 8) return setMsg(msg, 'Password must be at least 8 characters.');
  const btn = form.querySelector('button[type="submit"]');
  btn.disabled = true; btn.textContent = 'Creating account...';
  try {
    await api('/api/auth/register', { method:'POST', body: JSON.stringify({ name, email, password }) });
    const next = getParam('next');
    location.href = next && next.startsWith('/') ? next : '/account.html';
  } catch (err) {
    setMsg(msg, err.data?.issues?.[0]?.message || err.message || 'Could not create account.');
  } finally {
    btn.disabled = false; btn.textContent = 'Create account';
  }
});
  
