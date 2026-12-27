-- ---------------------------------------------------------------------------
-- R17 · gift codes (کد هدیه)
--
-- A gift code is a short, shareable string with a fixed RayCoin / gem reward
-- written by the creator from the developer panel. A player types the code in
-- the «کد هدیه» screen; the reward is queued in raven_grants exactly like a
-- developer deposit, so the client's existing claim loop pays it out once.
--
--   1. raven_gift_codes    — the codes themselves (reward, uses, expiry)
--   2. raven_gift_redeems  — one row per (code, player): no double dipping
--   3. raven_gift_redeem   — public: redeem a code for the calling player
--   4. raven_gift_create / _list / _set / _delete — creator only
-- ---------------------------------------------------------------------------

create table if not exists public.raven_gift_codes (
  code       text primary key,
  coins      integer not null default 0,
  gems       integer not null default 0,
  max_uses   integer not null default 1,
  uses       integer not null default 0,
  active     boolean not null default true,
  note       text,
  created_by uuid,
  created_at timestamptz not null default now(),
  expires_at timestamptz
);

create table if not exists public.raven_gift_redeems (
  id         bigserial primary key,
  code       text not null,
  player_id  uuid not null,
  player_key text,
  name       text,
  coins      integer not null default 0,
  gems       integer not null default 0,
  created_at timestamptz not null default now()
);

create unique index if not exists raven_gift_redeems_once
  on public.raven_gift_redeems (code, player_id);
create index if not exists raven_gift_redeems_code
  on public.raven_gift_redeems (code, created_at desc);

-- locked down: every read/write goes through the security-definer functions
alter table public.raven_gift_codes    enable row level security;
alter table public.raven_gift_redeems  enable row level security;

/** normalise what the player typed: " raven-abc " -> "RAVEN-ABC" */
create or replace function public.raven_gift_norm(p_code text)
returns text
language sql
immutable
as $$
  select upper(regexp_replace(coalesce(p_code, ''), '\s+', '', 'g'));
$$;

-- ---------------------------------------------------------------------------
-- redeem
-- ---------------------------------------------------------------------------
create or replace function public.raven_gift_redeem(p_key text, p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := public.raven_gift_norm(p_code);
  v_row  public.raven_players;
  v_gift public.raven_gift_codes;
begin
  if v_code = '' or char_length(v_code) > 40 then
    return jsonb_build_object('ok', false, 'reason', 'bad_code');
  end if;

  v_row := public.raven_require_player(p_key);
  if v_row.id is null then
    return jsonb_build_object('ok', false, 'reason', 'no_player');
  end if;

  select * into v_gift from public.raven_gift_codes where code = v_code for update;
  if v_gift.code is null then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if not v_gift.active then
    return jsonb_build_object('ok', false, 'reason', 'inactive');
  end if;
  if v_gift.expires_at is not null and v_gift.expires_at < now() then
    return jsonb_build_object('ok', false, 'reason', 'expired');
  end if;
  if v_gift.uses >= v_gift.max_uses then
    return jsonb_build_object('ok', false, 'reason', 'used_up');
  end if;
  if exists (
    select 1 from public.raven_gift_redeems
     where code = v_code and player_id = v_row.id
  ) then
    return jsonb_build_object('ok', false, 'reason', 'already');
  end if;

  insert into public.raven_gift_redeems (code, player_id, player_key, name, coins, gems)
  values (v_code, v_row.id, v_row.player_key, v_row.name, v_gift.coins, v_gift.gems);

  update public.raven_gift_codes set uses = uses + 1 where code = v_code;

  -- the reward lands through the normal payout queue (raven_claim_grants)
  insert into public.raven_grants (player_id, coins, gems, note)
  values (v_row.id, v_gift.coins, v_gift.gems, left('gift:' || v_code, 120));

  return jsonb_build_object(
    'ok', true,
    'code', v_code,
    'coins', v_gift.coins,
    'gems', v_gift.gems,
    'remaining', greatest(0, v_gift.max_uses - v_gift.uses - 1)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- creator tools
-- ---------------------------------------------------------------------------
create or replace function public.raven_gift_create(
  p_code text,
  p_coins integer,
  p_gems integer,
  p_max_uses integer default 1,
  p_days integer default null,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code  text := public.raven_gift_norm(p_code);
  v_coins integer := greatest(0, least(coalesce(p_coins, 0), 1000000000));
  v_gems  integer := greatest(0, least(coalesce(p_gems, 0), 100000000));
  v_uses  integer := greatest(1, least(coalesce(p_max_uses, 1), 1000000));
  v_days  integer;
begin
  if not public.raven_is_admin() then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;
  if v_coins = 0 and v_gems = 0 then
    return jsonb_build_object('ok', false, 'reason', 'empty');
  end if;
  if char_length(v_code) < 4 or char_length(v_code) > 40 then
    return jsonb_build_object('ok', false, 'reason', 'bad_code');
  end if;
  v_days := case when p_days is null then null else greatest(0, least(p_days, 3650)) end;

  insert into public.raven_gift_codes (code, coins, gems, max_uses, note, created_by, expires_at)
  values (v_code, v_coins, v_gems, v_uses, left(nullif(btrim(coalesce(p_note, '')), ''), 120),
          public.raven_jwt_uid(),
          case when v_days is null then null else now() + make_interval(days => v_days) end)
  on conflict (code) do update
    set coins = excluded.coins,
        gems = excluded.gems,
        max_uses = excluded.max_uses,
        note = excluded.note,
        expires_at = excluded.expires_at,
        active = true;

  return jsonb_build_object('ok', true, 'code', v_code, 'coins', v_coins, 'gems', v_gems);
end;
$$;

create or replace function public.raven_gift_list(p_limit integer default 40)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rows jsonb;
begin
  if not public.raven_is_admin() then
    return jsonb_build_object('ok', false, 'reason', 'forbidden', 'rows', '[]'::jsonb);
  end if;
  select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc), '[]'::jsonb)
    into v_rows
    from (
      select c.code, c.coins, c.gems, c.max_uses, c.uses, c.active, c.note,
             c.created_at, c.expires_at,
             (select count(*)::int from public.raven_gift_redeems d where d.code = c.code) as redeems
        from public.raven_gift_codes c
       order by c.created_at desc
       limit greatest(1, least(coalesce(p_limit, 40), 200))
    ) r;
  return jsonb_build_object('ok', true, 'rows', v_rows);
end;
$$;

create or replace function public.raven_gift_set(p_code text, p_active boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := public.raven_gift_norm(p_code);
begin
  if not public.raven_is_admin() then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;
  update public.raven_gift_codes set active = coalesce(p_active, true) where code = v_code;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  return jsonb_build_object('ok', true, 'code', v_code, 'active', coalesce(p_active, true));
end;
$$;

create or replace function public.raven_gift_delete(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := public.raven_gift_norm(p_code);
begin
  if not public.raven_is_admin() then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;
  delete from public.raven_gift_codes where code = v_code;
  return jsonb_build_object('ok', true, 'code', v_code);
end;
$$;

grant execute on function public.raven_gift_redeem(text, text)              to anon, authenticated;
grant execute on function public.raven_gift_create(text, integer, integer, integer, integer, text) to anon, authenticated;
grant execute on function public.raven_gift_list(integer)                   to anon, authenticated;
grant execute on function public.raven_gift_set(text, boolean)              to anon, authenticated;
grant execute on function public.raven_gift_delete(text)                    to anon, authenticated;
