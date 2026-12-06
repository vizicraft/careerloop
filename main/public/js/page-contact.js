import { api, qs, setMsg } from '/js/app.js';
const form = qs('#contact-form');
const msg = qs('#msg');
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  setMsg(msg, '');
  const name = qs('#name').value.trim();
  const email = qs('#email').value.trim();
  const message = qs('#message').value.trim();
  if (!name || !email || !message) return setMsg(msg, 'Please fill in all fields.');
  const btn = form.querySelector('button[type="submit"]');
  btn.disabled = true; btn.textContent = 'Sending...';
  try {
    await api('/api/contact', { method:'POST', body: JSON.stringify({ name, email, message }) });
    form.reset();
    setMsg(msg, 'Message sent. Thank you.', 'ok');
  } catch (err) {
    setMsg(msg, err.data?.issues?.[0]?.message || err.message || 'Could not send message.');
  } finally {
    btn.disabled = false; btn.textContent = 'Send message';
  }
});
  
