import { getMe, logout, escapeHtml } from '/js/app.js';
const content = document.getElementById('content');
document.getElementById('logout-btn').addEventListener('click', logout);
getMe().then(user => {
  if (!user) { location.href = '/login.html?next=/account.html'; return; }
  content.innerHTML = `
    <div class="stack">
      <div><div class="muted" style="font-size:13px">Name</div><div>${escapeHtml(user.name)}</div></div>
      <div><div class="muted" style="font-size:13px">Email</div><div>${escapeHtml(user.email)}</div></div>
      <div><div class="muted" style="font-size:13px">Role</div><div>${escapeHtml(user.role)}</div></div>
      <div class="actions" style="margin-top:8px">
        <a class="btn primary" href="/jobs.html">Browse jobs</a>
        <a class="btn" href="/events.html">Browse events</a>
        ${user.role === 'admin' ? '<a class="btn" href="/admin.html">Admin</a>' : ''}
      </div>
    </div>`;
}).catch(() => { location.href = '/login.html?next=/account.html'; });
  
