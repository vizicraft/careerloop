// Top-right Wallet pill + popup modal ($1 = 1 credit, $10 daily free, 1 credit/interview)

const STYLE_ID = 'cl-wallet-widget-css';
const MODAL_ID = 'cl-wallet-modal';

function escapeHtml(s = '') {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function fmtShortDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .cl-wallet-pill {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 14px;
      border-radius: 999px;
      border: 1px solid rgba(14, 122, 144, 0.38);
      background: rgba(14, 122, 144, 0.14);
      color: inherit;
      font: 500 13px/1 'Inter Tight', system-ui, sans-serif;
      cursor: pointer;
      white-space: nowrap;
      text-decoration: none;
      transition: transform .15s ease, background .15s ease;
    }
    .cl-wallet-pill:hover {
      background: rgba(14, 122, 144, 0.24);
      transform: translateY(-1px);
    }
    .cl-wallet-pill__badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 18px;
      height: 18px;
      border-radius: 999px;
      background: #0e7a90;
      color: #fff;
      font-size: 13px;
      line-height: 1;
    }
    .cl-wallet-modal[hidden] { display: none; }
    .cl-wallet-modal {
      position: fixed;
      inset: 0;
      z-index: 9999;
      display: grid;
      place-items: center;
      padding: 16px;
      background: rgba(7, 13, 18, 0.68);
      backdrop-filter: blur(6px);
    }
    .cl-wallet-card {
      width: 100%;
      max-width: 460px;
      max-height: 90dvh;
      overflow-y: auto;
      background: #fff;
      color: #163248;
      border-radius: 18px;
      padding: 24px;
      box-shadow: 0 24px 60px rgba(7, 13, 18, 0.32);
      font-family: 'Inter Tight', system-ui, sans-serif;
    }
    .cl-wallet-card__head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-bottom: 14px;
    }
    .cl-wallet-card__title {
      margin: 0;
      font-size: 20px;
      font-weight: 500;
    }
    .cl-wallet-card__close {
      border: 1px solid rgba(22, 50, 72, 0.16);
      background: transparent;
      color: #163248;
      width: 32px;
      height: 32px;
      border-radius: 999px;
      cursor: pointer;
      font-size: 16px;
    }
    .cl-wallet-stats {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin-bottom: 16px;
    }
    .cl-wallet-stat {
      background: #f2f7fa;
      border: 1px solid rgba(22, 50, 72, 0.1);
      border-radius: 12px;
      padding: 10px 12px;
    }
    .cl-wallet-stat span {
      display: block;
      font-size: 11px;
      color: rgba(22, 50, 72, 0.68);
      margin-bottom: 4px;
    }
    .cl-wallet-stat strong {
      font-size: 18px;
      font-weight: 500;
    }
    .cl-wallet-stat small {
      display: block;
      font-size: 11px;
      color: rgba(22, 50, 72, 0.62);
      margin-top: 2px;
    }
    .cl-wallet-presets {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      margin: 10px 0 12px;
    }
    .cl-wallet-preset {
      padding: 9px 6px;
      border-radius: 10px;
      border: 1px solid rgba(22, 50, 72, 0.18);
      background: #fff;
      color: #163248;
      font: 500 13px/1 'Inter Tight', system-ui, sans-serif;
      cursor: pointer;
    }
    .cl-wallet-preset.is-active {
      border-color: #0e7a90;
      background: rgba(14, 122, 144, 0.12);
      color: #0e7a90;
    }
    .cl-wallet-input {
      width: 100%;
      box-sizing: border-box;
      padding: 11px 12px;
      border-radius: 10px;
      border: 1px solid rgba(22, 50, 72, 0.2);
      background: #fff;
      color: #163248;
      font: 400 14px/1.2 'Inter Tight', system-ui, sans-serif;
      margin-bottom: 12px;
    }
    .cl-wallet-submit {
      width: 100%;
      padding: 12px 16px;
      border-radius: 999px;
      border: 0;
      background: #0e7a90;
      color: #fff;
      font: 500 14px/1 'Inter Tight', system-ui, sans-serif;
      cursor: pointer;
    }
    .cl-wallet-submit:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
    .cl-wallet-note {
      font-size: 12px;
      color: rgba(22, 50, 72, 0.72);
      margin: 10px 0 0;
      line-height: 1.45;
    }
    .cl-wallet-err {
      margin-top: 10px;
      font-size: 13px;
      color: #9e3434;
    }
    .cl-wallet-ok {
      margin-top: 10px;
      font-size: 13px;
      color: #286b44;
    }
    .cl-wallet-redeem {
      display: flex;
      gap: 8px;
      margin-top: 12px;
      padding-top: 12px;
      border-top: 1px solid rgba(22, 50, 72, 0.1);
    }
    .cl-wallet-redeem input {
      margin-bottom: 0;
      text-transform: uppercase;
    }
    .cl-wallet-redeem button {
      padding: 0 16px;
      border-radius: 10px;
      border: 1px solid rgba(22, 50, 72, 0.2);
      background: #f2f7fa;
      color: #163248;
      font: 500 13px/1 'Inter Tight', system-ui, sans-serif;
      cursor: pointer;
      white-space: nowrap;
    }
    .cl-wallet-redeem button:hover {
      border-color: #0e7a90;
      color: #0e7a90;
    }
    .cl-wallet-history {
      margin-top: 14px;
      padding-top: 12px;
      border-top: 1px solid rgba(22, 50, 72, 0.1);
    }
    .cl-wallet-history__title {
      font-size: 12px;
      font-weight: 500;
      color: rgba(22, 50, 72, 0.72);
      margin: 0 0 8px;
    }
    .cl-wallet-history__list {
      max-height: 140px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .cl-wallet-tx {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12px;
      padding: 6px 10px;
      border-radius: 8px;
      background: #f7fafc;
      border: 1px solid rgba(22, 50, 72, 0.08);
    }
    .cl-wallet-cta {
      display: block;
      text-align: center;
      margin-top: 12px;
      padding: 10px 14px;
      border-radius: 999px;
      border: 1px solid rgba(22, 50, 72, 0.2);
      color: #163248;
      text-decoration: none;
      font: 500 13px/1 'Inter Tight', system-ui, sans-serif;
    }
    .cl-wallet-cta:hover {
      border-color: #0e7a90;
      color: #0e7a90;
    }
    .cl-wallet-mobile-only { display: none; }
    @media (max-width: 767px) {
      .cl-wallet-cta { display: none; }
      .cl-wallet-mobile-only { display: block; margin-top: 10px; font-size: 12px; color: rgba(22, 50, 72, 0.72); text-align: center; }
    }
    @media (max-width: 640px) {
      .cl-wallet-pill { padding: 7px 11px; font-size: 12px; gap: 6px; }
      .cl-wallet-card { padding: 18px; max-width: calc(100vw - 24px); }
      .cl-wallet-stats { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
      .cl-wallet-stat { padding: 8px; }
      .cl-wallet-stat strong { font-size: 15px; }
      .cl-wallet-presets { grid-template-columns: repeat(2, 1fr); }
    }
  `;
  document.head.appendChild(style);
}

export function submitPayuForm(actionUrl, fields) {
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = actionUrl;
  form.style.display = 'none';
  for (const [k, v] of Object.entries(fields)) {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = k;
    input.value = String(v ?? '');
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}

export async function startPayuRecharge(credits) {
  const res = await fetch('/api/wallet/recharge/payu', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ credits }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Recharge failed (${res.status})`);
  }
  submitPayuForm(data.actionUrl, data.fields);
}

function renderTransactions(modal, transactions) {
  const listEl = modal.querySelector('[data-w-txs]');
  if (!listEl) return;
  if (!transactions || !transactions.length) {
    listEl.innerHTML = '<p class="cl-wallet-note" style="margin:0">No transactions yet.</p>';
    return;
  }
  listEl.innerHTML = transactions
    .slice(0, 8)
    .map((t) => {
      const sign = t.amount > 0 ? `+$${t.amount}` : `-$${Math.abs(t.amount)}`;
      return `<div class="cl-wallet-tx"><span>${escapeHtml(t.type)} · ${escapeHtml(t.status)}</span><span><strong>${sign}</strong> (${escapeHtml(fmtShortDate(t.created_at))})</span></div>`;
    })
    .join('');
}

function updateModalBalance(modal, walletData) {
  modal.querySelector('[data-w-total]').textContent = `$${walletData.total_credits}`;
  modal.querySelector('[data-w-daily]').textContent = `$${walletData.daily_free_credits}`;
  modal.querySelector('[data-w-paid]').textContent = `$${walletData.paid_credits}`;
  const pillStrong = document.querySelector('[data-cl-wallet-btn] strong');
  if (pillStrong) pillStrong.textContent = `$${walletData.total_credits}`;
}

function ensureModal(walletData, transactions, usdToInrRate = 85) {
  let modal = document.getElementById(MODAL_ID);
  if (!modal) {
    modal = document.createElement('div');
    modal.id = MODAL_ID;
    modal.className = 'cl-wallet-modal';
    modal.hidden = true;
    modal.innerHTML = `
      <div class="cl-wallet-card" role="dialog" aria-modal="true" aria-labelledby="cl-wallet-title">
        <div class="cl-wallet-card__head">
          <h2 class="cl-wallet-card__title" id="cl-wallet-title">CareerLoop Wallet</h2>
          <button type="button" class="cl-wallet-card__close" data-wallet-close aria-label="Close">×</button>
        </div>
        <div class="cl-wallet-stats">
          <div class="cl-wallet-stat"><span>Total</span><strong data-w-total>$0</strong></div>
          <div class="cl-wallet-stat"><span>Daily Free</span><strong data-w-daily>$0</strong></div>
          <div class="cl-wallet-stat"><span>Paid</span><strong data-w-paid>$0</strong></div>
        </div>
        <div class="cl-wallet-presets">
          <button type="button" class="cl-wallet-preset" data-preset="5">$5</button>
          <button type="button" class="cl-wallet-preset is-active" data-preset="10">$10</button>
          <button type="button" class="cl-wallet-preset" data-preset="25">$25</button>
          <button type="button" class="cl-wallet-preset" data-preset="50">$50</button>
        </div>
        <input type="number" min="1" max="1000" step="1" value="10" class="cl-wallet-input" data-w-amount aria-label="Recharge amount in USD" placeholder="Amount in USD ($)" />
        <button type="button" class="cl-wallet-submit" data-w-submit>Recharge $10 via PayU</button>
        <p class="cl-wallet-note" data-w-fx style="margin-top:6px;text-align:center"></p>
        <div class="cl-wallet-redeem">
          <input type="text" maxlength="40" class="cl-wallet-input" data-w-code aria-label="Redeem gift or promo code" placeholder="Gift / redeem code (e.g. CL-XXXX)" />
          <button type="button" data-w-redeem>Redeem</button>
        </div>
        <p class="cl-wallet-err" data-w-err hidden></p>
        <p class="cl-wallet-ok" data-w-ok hidden></p>
        <a class="cl-wallet-cta" href="/interview" target="_blank" rel="noopener noreferrer">Start Interview ($1)</a>
        <p class="cl-wallet-mobile-only">Switch to a desktop browser to launch Interview Prep.</p>
        <div class="cl-wallet-history">
          <p class="cl-wallet-history__title">Recent wallet activity</p>
          <div class="cl-wallet-history__list" data-w-txs></div>
        </div>
        <p class="cl-wallet-note">You receive $10 free daily (resets daily). Each interview uses $1.</p>
      </div>
    `;
    document.body.appendChild(modal);

    const amountInput = modal.querySelector('[data-w-amount]');
    const submitBtn = modal.querySelector('[data-w-submit]');
    const codeInput = modal.querySelector('[data-w-code]');
    const redeemBtn = modal.querySelector('[data-w-redeem]');
    const errEl = modal.querySelector('[data-w-err]');
    const okEl = modal.querySelector('[data-w-ok]');
    const presets = [...modal.querySelectorAll('[data-preset]')];

    const fxEl = modal.querySelector('[data-w-fx]');
    const syncLabel = () => {
      const n = Math.max(1, Math.min(1000, Math.floor(Number(amountInput.value) || 0)));
      submitBtn.textContent = `Recharge $${n} via PayU`;
      if (fxEl) {
        const inr = (n * usdToInrRate).toFixed(2);
        fxEl.textContent = `PayU checkout converts $${n} USD → ₹${inr} INR (₹${usdToInrRate}/USD)`;
      }
    };
    syncLabel();

    presets.forEach((btn) => {
      btn.addEventListener('click', () => {
        presets.forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        amountInput.value = btn.dataset.preset;
        syncLabel();
      });
    });

    amountInput.addEventListener('input', () => {
      presets.forEach((b) => b.classList.toggle('is-active', b.dataset.preset === amountInput.value));
      syncLabel();
    });

    modal.querySelector('[data-wallet-close]').addEventListener('click', () => {
      modal.hidden = true;
    });
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.hidden = true;
    });

    submitBtn.addEventListener('click', async () => {
      errEl.hidden = true;
      okEl.hidden = true;
      const credits = Math.floor(Number(amountInput.value));
      if (!Number.isInteger(credits) || credits < 1 || credits > 1000) {
        errEl.textContent = 'Enter a whole dollar amount between $1 and $1000.';
        errEl.hidden = false;
        return;
      }
      submitBtn.disabled = true;
      submitBtn.textContent = 'Redirecting to PayU...';
      try {
        await startPayuRecharge(credits);
      } catch (err) {
        errEl.textContent = err.message || 'Could not start PayU recharge.';
        errEl.hidden = false;
        submitBtn.disabled = false;
        syncLabel();
      }
    });

    redeemBtn.addEventListener('click', async () => {
      errEl.hidden = true;
      okEl.hidden = true;
      const code = String(codeInput.value || '').trim();
      if (!code) {
        errEl.textContent = 'Enter a gift or redeem code.';
        errEl.hidden = false;
        return;
      }
      redeemBtn.disabled = true;
      redeemBtn.textContent = 'Redeeming...';
      try {
        const res = await fetch('/api/wallet/redeem', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ code }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not redeem code.');
        codeInput.value = '';
        if (data.wallet) updateModalBalance(modal, data.wallet);
        const refreshed = await fetch('/api/wallet', { credentials: 'same-origin' }).then((r) => r.ok ? r.json() : null).catch(() => null);
        if (refreshed?.transactions) renderTransactions(modal, refreshed.transactions);
        okEl.textContent = `Redeemed +$${data.creditsAdded}!`;
        okEl.hidden = false;
      } catch (err) {
        errEl.textContent = err.message || 'Could not redeem code.';
        errEl.hidden = false;
      } finally {
        redeemBtn.disabled = false;
        redeemBtn.textContent = 'Redeem';
      }
    });
  }

  updateModalBalance(modal, walletData);
  renderTransactions(modal, transactions);
  return modal;
}

async function initWalletWidget() {
  const navContainer =
    document.querySelector('.l-nav__actions') ||
    document.querySelector('.nav-links');
  if (!navContainer) return;

  injectStyles();

  let walletData = null;
  let transactions = [];
  let usdToInrRate = 85;
  try {
    const res = await fetch('/api/wallet', { credentials: 'same-origin' });
    if (res.ok) {
      const data = await res.json();
      walletData = data.wallet;
      transactions = data.transactions || [];
      if (data.usdToInrRate) usdToInrRate = Number(data.usdToInrRate);
    }
  } catch {
    return;
  }

  if (document.querySelector('[data-cl-wallet-btn]')) return;

  if (!walletData) {
    const loginPill = document.createElement('a');
    loginPill.className = 'cl-wallet-pill';
    loginPill.href = `/login?next=${encodeURIComponent('/account#wallet')}`;
    loginPill.dataset.clWalletBtn = '1';
    loginPill.innerHTML = '<span>Claim $10 now</span>';
    navContainer.prepend(loginPill);
    return;
  }

  document.querySelectorAll('a.c-button[href="/register"], a.c-button[href="/register.html"]').forEach((el) => {
    el.setAttribute('href', '/account');
    el.querySelectorAll('.c-button__label').forEach((lbl) => {
      lbl.textContent = 'Account';
    });
  });

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'cl-wallet-pill';
  btn.dataset.clWalletBtn = '1';
  btn.title = `$${walletData.total_credits} balance ($${walletData.daily_free_credits} daily + $${walletData.paid_credits} paid)`;
  btn.innerHTML = `
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/>
      <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>
    </svg>
    <span>Wallet · <strong>$${walletData.total_credits}</strong></span>
    <span class="cl-wallet-pill__badge" aria-hidden="true">+</span>
  `;

  const modal = ensureModal(walletData, transactions, usdToInrRate);
  btn.addEventListener('click', () => {
    modal.hidden = false;
  });

  navContainer.prepend(btn);

  const params = new URLSearchParams(location.search);
  const walletStatus = params.get('wallet');
  if (walletStatus || location.hash === '#wallet') {
    modal.hidden = false;
    const errEl = modal.querySelector('[data-w-err]');
    const okEl = modal.querySelector('[data-w-ok]');
    if (walletStatus === 'success') {
      okEl.textContent = `Recharge successful! Added $${params.get('credits') || ''} to your wallet.`;
      okEl.hidden = false;
    } else if (walletStatus) {
      errEl.textContent = 'Payment was not completed or could not be verified.';
      errEl.hidden = false;
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initWalletWidget);
} else {
  initWalletWidget();
}
