import { api, escapeHtml, fmtDate, getParam, setMsg } from './app.js';
import { startPayuRecharge } from './wallet-widget.js';

async function loadAccountWallet() {
  const root = document.getElementById('wallet-card');
  if (!root) return;

  const statusParam = getParam('wallet');
  const creditsParam = getParam('credits');
  const banner = document.getElementById('wallet-banner');
  if (banner && statusParam) {
    if (statusParam === 'success') {
      setMsg(banner, `Recharge successful! Added ${creditsParam || ''} credits to your wallet.`, 'ok');
    } else if (statusParam === 'failed') {
      setMsg(banner, 'Payment was not completed. No credits were added.', 'error');
    } else if (statusParam === 'invalid_signature') {
      setMsg(banner, 'Payment verification failed. Contact support if you were charged.', 'error');
    } else if (statusParam === 'not_configured') {
      setMsg(banner, 'PayU gateway keys are not configured on the server yet.', 'error');
    } else {
      setMsg(banner, 'Could not process wallet callback.', 'error');
    }
  }

  try {
    const data = await api('/api/wallet');
    const w = data.wallet;
    const txs = data.transactions || [];
    root.innerHTML = `
      <div class="stack">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
          <div>
            <div class="muted" style="font-size:13px">Available Balance ($1 = 1 credit)</div>
            <div style="font-size:28px;font-weight:500">${w.total_credits} credits <span class="muted" style="font-size:14px">($${w.total_credits})</span></div>
            <div class="muted" style="font-size:13px">${w.daily_free_credits} daily free ($10/day reset) · ${w.paid_credits} paid</div>
          </div>
          <a class="btn primary interview-desktop-only" href="/interview.html" target="_blank" rel="noopener noreferrer">Start Interview (1 credit)</a>
        </div>
        <p class="interview-mobile-note" style="margin:0">For Interview Prep, please switch to a desktop or laptop browser.</p>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:6px">
          <input id="acct-recharge-credits" type="number" min="1" max="1000" step="1" value="10" style="max-width:160px" aria-label="Credits to recharge" />
          <button id="acct-recharge-btn" type="button" class="btn primary">Recharge via PayU ($10 = 10 cr)</button>
        </div>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          <input id="acct-redeem-code" type="text" maxlength="40" style="max-width:220px;text-transform:uppercase" aria-label="Redeem gift or promo code" placeholder="Gift / redeem code" />
          <button id="acct-redeem-btn" type="button" class="btn">Redeem code</button>
        </div>
        <div id="acct-recharge-msg" class="msg" style="display:none"></div>
        <div>
          <div class="muted" style="font-size:13px;margin-bottom:6px">Recent wallet activity</div>
          ${txs.length ? `
            <div class="table-wrap">
              <table>
                <thead><tr><th>Type</th><th>Credits</th><th>Bucket</th><th>Status</th><th>Date</th></tr></thead>
                <tbody>
                  ${txs.map((t) => `
                    <tr>
                      <td>${escapeHtml(t.type)}</td>
                      <td>${t.amount > 0 ? `+${t.amount}` : t.amount}</td>
                      <td>${escapeHtml(t.bucket)}</td>
                      <td>${escapeHtml(t.status)}</td>
                      <td>${fmtDate(t.created_at)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : '<p class="muted" style="margin:0">No transactions yet.</p>'}
        </div>
      </div>
    `;

    const input = document.getElementById('acct-recharge-credits');
    const btn = document.getElementById('acct-recharge-btn');
    const redeemInput = document.getElementById('acct-redeem-code');
    const redeemBtn = document.getElementById('acct-redeem-btn');
    const msg = document.getElementById('acct-recharge-msg');
    input.addEventListener('input', () => {
      const n = Math.max(1, Math.min(1000, Math.floor(Number(input.value) || 0)));
      btn.textContent = `Recharge via PayU ($${n} = ${n} cr)`;
    });
    btn.addEventListener('click', async () => {
      setMsg(msg, '');
      const n = Math.floor(Number(input.value));
      if (!Number.isInteger(n) || n < 1 || n > 1000) {
        setMsg(msg, 'Enter a whole credit amount between 1 and 1000.', 'error');
        return;
      }
      btn.disabled = true;
      btn.textContent = 'Redirecting to PayU...';
      try {
        await startPayuRecharge(n);
      } catch (err) {
        setMsg(msg, err.message || 'Could not start PayU recharge.', 'error');
        btn.disabled = false;
        btn.textContent = `Recharge via PayU ($${n} = ${n} cr)`;
      }
    });

    redeemBtn.addEventListener('click', async () => {
      setMsg(msg, '');
      const code = String(redeemInput.value || '').trim();
      if (!code) {
        setMsg(msg, 'Enter a gift or redeem code.', 'error');
        return;
      }
      redeemBtn.disabled = true;
      redeemBtn.textContent = 'Redeeming...';
      try {
        const res = await api('/api/wallet/redeem', {
          method: 'POST',
          body: JSON.stringify({ code }),
        });
        setMsg(msg, `Redeemed +${res.creditsAdded} credits!`, 'ok');
        redeemInput.value = '';
        await loadAccountWallet();
      } catch (err) {
        setMsg(msg, err.message || 'Could not redeem code.', 'error');
      } finally {
        redeemBtn.disabled = false;
        redeemBtn.textContent = 'Redeem code';
      }
    });
  } catch {
    root.innerHTML = '<p class="muted">Sign in to view your wallet.</p>';
  }
}

loadAccountWallet();
