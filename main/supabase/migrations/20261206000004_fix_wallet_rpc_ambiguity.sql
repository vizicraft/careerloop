-- Fix PL/pgSQL OUT parameter vs table column name ambiguity ("user_id is ambiguous")
create or replace function public.ensure_daily_wallet(p_user_id text)
returns table (
  user_id text,
  daily_free_credits integer,
  paid_credits integer,
  total_credits integer,
  last_daily_grant_date date
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_today date := (now() at time zone 'utc')::date;
  v_wallet public.wallets%rowtype;
begin
  insert into public.wallets (user_id, daily_free_credits, paid_credits, last_daily_grant_date)
  values (p_user_id, 10, 0, v_today)
  on conflict (user_id) do nothing;

  select * into v_wallet
  from public.wallets w
  where w.user_id = p_user_id
  for update;

  if found and v_wallet.last_daily_grant_date < v_today then
    update public.wallets w
    set daily_free_credits = 10,
        last_daily_grant_date = v_today,
        updated_at = now()
    where w.user_id = p_user_id
    returning * into v_wallet;

    insert into public.wallet_transactions (id, user_id, type, amount, bucket, status, provider, meta)
    values (
      'wtx_' || replace(gen_random_uuid()::text, '-', ''),
      p_user_id,
      'daily_reset',
      10,
      'daily_free',
      'completed',
      'system',
      jsonb_build_object('date', v_today::text)
    );
  end if;

  return query
  select
    v_wallet.user_id,
    v_wallet.daily_free_credits,
    v_wallet.paid_credits,
    (v_wallet.daily_free_credits + v_wallet.paid_credits) as total_credits,
    v_wallet.last_daily_grant_date;
end;
$$;

create or replace function public.consume_interview_credit(
  p_user_id text,
  p_meta jsonb default '{}'::jsonb
)
returns table (
  ok boolean,
  bucket text,
  daily_free_credits integer,
  paid_credits integer,
  total_credits integer
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_wallet public.wallets%rowtype;
  v_bucket text;
begin
  perform public.ensure_daily_wallet(p_user_id);

  select * into v_wallet
  from public.wallets w
  where w.user_id = p_user_id
  for update;

  if v_wallet.daily_free_credits >= 1 then
    v_bucket := 'daily_free';
    update public.wallets w
    set daily_free_credits = w.daily_free_credits - 1,
        updated_at = now()
    where w.user_id = p_user_id
    returning * into v_wallet;
  elsif v_wallet.paid_credits >= 1 then
    v_bucket := 'paid';
    update public.wallets w
    set paid_credits = w.paid_credits - 1,
        updated_at = now()
    where w.user_id = p_user_id
    returning * into v_wallet;
  else
    return query
    select
      false,
      'none'::text,
      v_wallet.daily_free_credits,
      v_wallet.paid_credits,
      (v_wallet.daily_free_credits + v_wallet.paid_credits);
    return;
  end if;

  insert into public.wallet_transactions (id, user_id, type, amount, bucket, status, provider, meta)
  values (
    'wtx_' || replace(gen_random_uuid()::text, '-', ''),
    p_user_id,
    'interview_spend',
    -1,
    v_bucket,
    'completed',
    'system',
    coalesce(p_meta, '{}'::jsonb)
  );

  return query
  select
    true,
    v_bucket,
    v_wallet.daily_free_credits,
    v_wallet.paid_credits,
    (v_wallet.daily_free_credits + v_wallet.paid_credits);
end;
$$;

create or replace function public.complete_wallet_recharge(
  p_txnid text,
  p_user_id text,
  p_credits integer,
  p_meta jsonb default '{}'::jsonb
)
returns table (
  applied boolean,
  daily_free_credits integer,
  paid_credits integer,
  total_credits integer
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_tx public.wallet_transactions%rowtype;
  v_wallet public.wallets%rowtype;
begin
  if p_credits is null or p_credits < 1 then
    raise exception 'Invalid credit amount: %', p_credits;
  end if;

  perform public.ensure_daily_wallet(p_user_id);

  select * into v_tx
  from public.wallet_transactions t
  where t.txnid = p_txnid
  for update;

  if found then
    if v_tx.status = 'completed' then
      select * into v_wallet from public.wallets w where w.user_id = p_user_id;
      return query
      select
        false,
        v_wallet.daily_free_credits,
        v_wallet.paid_credits,
        (v_wallet.daily_free_credits + v_wallet.paid_credits);
      return;
    end if;

    update public.wallet_transactions t
    set status = 'completed',
        meta = t.meta || coalesce(p_meta, '{}'::jsonb)
    where t.id = v_tx.id;
  else
    insert into public.wallet_transactions (id, user_id, type, amount, bucket, status, provider, txnid, meta)
    values (
      'wtx_' || replace(gen_random_uuid()::text, '-', ''),
      p_user_id,
      'recharge',
      p_credits,
      'paid',
      'completed',
      'payu',
      p_txnid,
      coalesce(p_meta, '{}'::jsonb)
    );
  end if;

  update public.wallets w
  set paid_credits = w.paid_credits + p_credits,
      updated_at = now()
  where w.user_id = p_user_id
  returning * into v_wallet;

  return query
  select
    true,
    v_wallet.daily_free_credits,
    v_wallet.paid_credits,
    (v_wallet.daily_free_credits + v_wallet.paid_credits);
end;
$$;

create or replace function public.redeem_wallet_code(
  p_user_id text,
  p_code text
)
returns table (
  ok boolean,
  error text,
  credits_added integer,
  daily_free_credits integer,
  paid_credits integer,
  total_credits integer
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_norm text := upper(trim(coalesce(p_code, '')));
  v_code public.redeem_codes%rowtype;
  v_wallet public.wallets%rowtype;
begin
  if v_norm = '' then
    return query select false, 'Please enter a redeem code.'::text, 0, 0, 0, 0;
    return;
  end if;

  select * into v_code
  from public.redeem_codes rc
  where rc.code = v_norm
  for update;

  if not found or not v_code.is_active then
    return query select false, 'Invalid or inactive redeem code.'::text, 0, 0, 0, 0;
    return;
  end if;

  if v_code.expires_at is not null and v_code.expires_at <= now() then
    return query select false, 'This redeem code has expired.'::text, 0, 0, 0, 0;
    return;
  end if;

  if v_code.uses_count >= v_code.max_uses then
    return query select false, 'This redeem code has already reached its usage limit.'::text, 0, 0, 0, 0;
    return;
  end if;

  if exists (
    select 1 from public.redeem_code_claims c
    where c.code = v_norm and c.user_id = p_user_id
  ) then
    return query select false, 'You have already redeemed this code.'::text, 0, 0, 0, 0;
    return;
  end if;

  perform public.ensure_daily_wallet(p_user_id);

  insert into public.redeem_code_claims (code, user_id, credits)
  values (v_norm, p_user_id, v_code.credits);

  update public.redeem_codes rc
  set uses_count = rc.uses_count + 1
  where rc.code = v_norm;

  update public.wallets w
  set paid_credits = w.paid_credits + v_code.credits,
      updated_at = now()
  where w.user_id = p_user_id
  returning * into v_wallet;

  insert into public.wallet_transactions (id, user_id, type, amount, bucket, status, provider, meta)
  values (
    'wtx_' || replace(gen_random_uuid()::text, '-', ''),
    p_user_id,
    'redeem',
    v_code.credits,
    'paid',
    'completed',
    'redeem_card',
    jsonb_build_object('code', v_norm)
  );

  return query
  select
    true,
    ''::text,
    v_code.credits,
    v_wallet.daily_free_credits,
    v_wallet.paid_credits,
    (v_wallet.daily_free_credits + v_wallet.paid_credits);
end;
$$;
