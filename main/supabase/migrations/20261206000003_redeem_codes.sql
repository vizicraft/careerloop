-- CareerLoop Redeem / Gift Card Codes
-- Security: RLS enabled and REVOKE ALL from anon/authenticated; accessed via service_role only.

create table if not exists public.redeem_codes (
  code text primary key,
  credits integer not null check (credits >= 1),
  max_uses integer not null default 1 check (max_uses >= 1),
  uses_count integer not null default 0 check (uses_count >= 0),
  expires_at timestamptz,
  is_active boolean not null default true,
  created_by text,
  created_at timestamptz not null default now()
);

create table if not exists public.redeem_code_claims (
  code text not null references public.redeem_codes (code) on delete cascade,
  user_id text not null references public.users (id) on delete cascade,
  credits integer not null,
  created_at timestamptz not null default now(),
  primary key (code, user_id)
);

alter table public.redeem_codes enable row level security;
alter table public.redeem_code_claims enable row level security;

revoke all on public.redeem_codes, public.redeem_code_claims from anon, authenticated;

-- Allow 'redeem' transaction type in wallet_transactions
alter table public.wallet_transactions
  drop constraint if exists wallet_transactions_type_check;
alter table public.wallet_transactions
  add constraint wallet_transactions_type_check
  check (type in ('daily_reset', 'recharge', 'redeem', 'interview_spend', 'refund'));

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

revoke all on function public.redeem_wallet_code(text, text) from public, anon, authenticated;
grant execute on function public.redeem_wallet_code(text, text) to service_role;
