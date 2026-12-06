import crypto from 'node:crypto';
import { Router } from 'express';
import { getSupabase } from '../db/db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { config } from '../config.js';
import { newId, signHandoffToken } from '../utils/auth.js';
import { audit } from '../utils/audit.js';

export const walletRouter = Router();

let cachedFxRate = { rate: config.usdToInrRate, fetchedAt: 0 };

async function getUsdToInrRate() {
  const now = Date.now();
  if (cachedFxRate.fetchedAt && now - cachedFxRate.fetchedAt < 60 * 60 * 1000) {
    return cachedFxRate.rate;
  }
  try {
    const resp = await fetch('https://open.er-api.com/v6/latest/USD', { signal: AbortSignal.timeout(3000) });
    if (resp.ok) {
      const data = await resp.json();
      const liveRate = Number(data?.rates?.INR);
      if (Number.isFinite(liveRate) && liveRate > 50 && liveRate < 200) {
        cachedFxRate = { rate: Number(liveRate.toFixed(2)), fetchedAt: now };
        return cachedFxRate.rate;
      }
    }
  } catch {
    // fallback to configured rate
  }
  return config.usdToInrRate;
}

function sha512Hex(input) {
  return crypto.createHash('sha512').update(input, 'utf8').digest('hex').toLowerCase();
}

function timingSafeHexEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

function resolveBaseUrl(req) {
  if (config.appBaseUrl) return config.appBaseUrl;
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
  const host = req.headers['x-forwarded-host'] || req.get('host');
  return `${proto}://${host}`;
}

walletRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const sb = getSupabase();
    const { data: walletRows, error: wErr } = await sb.rpc('ensure_daily_wallet', {
      p_user_id: req.user.id,
    });
    if (wErr) throw new Error(wErr.message);

    const wallet = Array.isArray(walletRows) ? walletRows[0] : walletRows;
    const { data: transactions, error: tErr } = await sb
      .from('wallet_transactions')
      .select('id, type, amount, bucket, status, provider, txnid, created_at')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false })
      .limit(15);
    if (tErr) throw new Error(tErr.message);

    const usdToInr = await getUsdToInrRate();
    res.json({
      wallet: {
        daily_free_credits: wallet?.daily_free_credits ?? 10,
        paid_credits: wallet?.paid_credits ?? 0,
        total_credits: wallet?.total_credits ?? 10,
        last_daily_grant_date: wallet?.last_daily_grant_date ?? null,
      },
      creditPriceUsd: 1,
      dailyFreeUsd: 10,
      usdToInrRate: usdToInr,
      transactions: transactions || [],
    });
  } catch (e) {
    next(e);
  }
});

walletRouter.get('/handoff', requireAuth, (req, res) => {
  const token = signHandoffToken(req.user);
  res.json({ url: `${config.interviewUrl}/?token=${encodeURIComponent(token)}` });
});

walletRouter.post('/recharge/payu', requireAuth, async (req, res, next) => {
  try {
    if (!config.payuKey || !config.payuSalt) {
      return res.status(503).json({ error: 'PayU payment gateway is not configured yet' });
    }

    const rawUsd = Number(req.body?.credits);
    if (!Number.isInteger(rawUsd) || rawUsd < 1 || rawUsd > 1000) {
      return res.status(400).json({ error: 'Please enter a whole dollar amount between $1 and $1000.' });
    }

    const usdToInr = await getUsdToInrRate();
    const txnid = newId('clw');
    const amount = (rawUsd * usdToInr).toFixed(2);
    const productinfo = `CareerLoop Wallet ($${rawUsd})`;
    const firstname = (req.user.name || 'CareerLoop User').trim().slice(0, 60);
    const email = req.user.email;
    const udf1 = req.user.id;
    const udf2 = String(rawUsd);

    const sb = getSupabase();
    await sb.rpc('ensure_daily_wallet', { p_user_id: req.user.id });

    const { error: txErr } = await sb.from('wallet_transactions').insert({
      id: newId('wtx'),
      user_id: req.user.id,
      type: 'recharge',
      amount: rawUsd,
      bucket: 'paid',
      status: 'pending',
      provider: 'payu',
      txnid,
      meta: { amount_usd: rawUsd, amount_inr: Number(amount), usd_to_inr: usdToInr },
    });
    if (txErr) throw new Error(txErr.message);

    // PayU request hash: key|txnid|amount|productinfo|firstname|email|udf1..udf10|salt
    const hashInput = [
      config.payuKey,
      txnid,
      amount,
      productinfo,
      firstname,
      email,
      udf1,
      udf2,
      '', '', '', '', '', '', '', '',
      config.payuSalt,
    ].join('|');
    const hash = sha512Hex(hashInput);

    const callbackUrl = `${resolveBaseUrl(req)}/api/wallet/payu/callback`;
    audit(req, 'wallet.recharge.init', { userId: req.user.id, txnid, usd: rawUsd, inr: amount });

    res.json({
      actionUrl: config.payuBaseUrl,
      fields: {
        key: config.payuKey,
        txnid,
        amount,
        productinfo,
        firstname,
        email,
        phone: '9999999999',
        surl: callbackUrl,
        furl: callbackUrl,
        udf1,
        udf2,
        hash,
      },
    });
  } catch (e) {
    next(e);
  }
});

walletRouter.post('/payu/callback', async (req, res) => {
  try {
    if (!config.payuKey || !config.payuSalt) {
      return res.redirect(303, '/account.html?wallet=not_configured');
    }

    const p = req.body || {};
    const status = String(p.status || '').toLowerCase();
    const txnid = String(p.txnid || '');
    const amount = String(p.amount || '');
    const productinfo = String(p.productinfo || '');
    const firstname = String(p.firstname || '');
    const email = String(p.email || '');
    const udf1 = String(p.udf1 || '');
    const udf2 = String(p.udf2 || '');
    const receivedHash = String(p.hash || '').toLowerCase();
    const additionalCharges = p.additionalCharges ? String(p.additionalCharges) : '';

    const baseReverse = [
      config.payuSalt,
      status,
      '', '', '', '', '', '', '', '',
      udf2,
      udf1,
      email,
      firstname,
      productinfo,
      amount,
      txnid,
      config.payuKey,
    ].join('|');
    const expectedHash = sha512Hex(additionalCharges ? `${additionalCharges}|${baseReverse}` : baseReverse);

    if (!txnid || !timingSafeHexEqual(receivedHash, expectedHash)) {
      return res.redirect(303, '/account.html?wallet=invalid_signature');
    }

    const sb = getSupabase();
    const { data: txRow } = await sb
      .from('wallet_transactions')
      .select('user_id, amount')
      .eq('txnid', txnid)
      .maybeSingle();

    const userId = txRow?.user_id || udf1;
    const credits = Number(txRow?.amount || udf2 || 0);

    if (status === 'success' && userId && Number.isInteger(credits) && credits >= 1) {
      await sb.rpc('complete_wallet_recharge', {
        p_txnid: txnid,
        p_user_id: userId,
        p_credits: credits,
        p_meta: {
          mihpayid: p.mihpayid || null,
          amount,
          payu_status: status,
        },
      });
      return res.redirect(303, `/account.html?wallet=success&credits=${credits}`);
    }

    if (txRow) {
      await sb
        .from('wallet_transactions')
        .update({
          status: 'failed',
          meta: { mihpayid: p.mihpayid || null, payu_status: status, error: p.error_Message || null },
        })
        .eq('txnid', txnid);
    }
    return res.redirect(303, '/account.html?wallet=failed');
  } catch (e) {
    console.error('[payu callback error]', e);
    return res.redirect(303, '/account.html?wallet=error');
  }
});

walletRouter.post('/redeem', requireAuth, async (req, res, next) => {
  try {
    const code = String(req.body?.code || '').trim().toUpperCase();
    if (!code || code.length < 3 || code.length > 40) {
      return res.status(400).json({ error: 'Please enter a valid redeem code.' });
    }

    const sb = getSupabase();
    const { data, error } = await sb.rpc('redeem_wallet_code', {
      p_user_id: req.user.id,
      p_code: code,
    });
    if (error) throw new Error(error.message);

    const row = Array.isArray(data) ? data[0] : data;
    if (!row?.ok) {
      return res.status(400).json({ error: row?.error || 'Could not redeem code.' });
    }

    audit(req, 'wallet.redeem', { userId: req.user.id, code, credits: row.credits_added });
    res.json({
      ok: true,
      creditsAdded: row.credits_added,
      wallet: {
        daily_free_credits: row.daily_free_credits,
        paid_credits: row.paid_credits,
        total_credits: row.total_credits,
      },
    });
  } catch (e) {
    next(e);
  }
});

walletRouter.get('/admin/codes', requireAdmin, async (_req, res, next) => {
  try {
    const { data, error } = await getSupabase()
      .from('redeem_codes')
      .select('code, credits, max_uses, uses_count, expires_at, is_active, created_at')
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    res.json({ codes: data || [] });
  } catch (e) {
    next(e);
  }
});

walletRouter.post('/admin/codes', requireAdmin, async (req, res, next) => {
  try {
    const credits = Number(req.body?.credits);
    const maxUses = Number(req.body?.maxUses ?? 1);
    const customCode = String(req.body?.code || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');
    const expiresAt = req.body?.expiresAt ? String(req.body.expiresAt) : null;

    if (!Number.isInteger(credits) || credits < 1 || credits > 10000) {
      return res.status(400).json({ error: 'Credits must be an integer between 1 and 10000.' });
    }
    if (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 100000) {
      return res.status(400).json({ error: 'maxUses must be an integer between 1 and 100000.' });
    }

    const code =
      customCode && customCode.length >= 4
        ? customCode.slice(0, 40)
        : `CL-${crypto.randomBytes(3).toString('hex').toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const { data, error } = await getSupabase()
      .from('redeem_codes')
      .insert({
        code,
        credits,
        max_uses: maxUses,
        expires_at: expiresAt,
        created_by: req.user.id,
      })
      .select('code, credits, max_uses, uses_count, expires_at, is_active, created_at')
      .single();
    if (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'That code already exists.' });
      throw new Error(error.message);
    }

    audit(req, 'wallet.admin.create_code', { code, credits, maxUses });
    res.status(201).json({ code: data });
  } catch (e) {
    next(e);
  }
});
