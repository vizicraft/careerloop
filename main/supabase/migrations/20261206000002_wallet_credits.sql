-- CareerLoop Wallet & Credit System ($1 = 1 credit, $10 daily free reset, 1 credit/interview)
-- Security: RLS enabled and REVOKE ALL from anon/authenticated; accessed via service_role only.

create table if not exists public.wallets (
  user_id text primary key references public.users (id) on delete cascade,
  daily_free_credits integer not null default 10 check (daily_free_credits >= 0),
  paid_credits integer not null default 0 check (paid_credits >= 0),
  last_daily_grant_date date not null default (now() at time zone 'utc')::date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.wallet_transactions (
  id text primary key,
  user_id text not null references public.users (id) on delete cascade,
  type text not null check (type in ('daily_reset', 'recharge', 'interview_spend', 'refund')),
  amount integer not null,
  bucket text not null check (bucket in ('daily_free', 'paid')),
  status text not null default 'completed' check (status in ('pending', 'completed', 'failed')),
  provider text not null default 'system',
  txnid text unique,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_wallet_tx_user_created
  on public.wallet_transactions (user_id, created_at desc);

alter table public.wallets enable row level security;
alter table public.wallet_transactions enable row level security;

revoke all on public.wallets, public.wallet_transactions from anon, authenticated;

-- Lazily create wallet and reset daily_free_credits to 10 once per UTC day (non-stacking).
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

-- Atomically deduct 1 credit per interview (daily_free first, then paid).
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

-- Idempotently credit paid_credits upon verified PayU recharge callback.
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

revoke all on function
  public.ensure_daily_wallet(text),
  public.consume_interview_credit(text, jsonb),
  public.complete_wallet_recharge(text, text, integer, jsonb)
from public, anon, authenticated;

grant execute on function
  public.ensure_daily_wallet(text),
  public.consume_interview_credit(text, jsonb),
  public.complete_wallet_recharge(text, text, integer, jsonb)
to service_role;
