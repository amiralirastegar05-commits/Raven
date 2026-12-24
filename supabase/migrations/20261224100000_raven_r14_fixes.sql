-- R14-FIX-1:
-- 1. raven_join: attach verified JWT user_id/email on insert and when linking an unlinked guest row.
-- 2. raven_link_account: upsert raven_players row if p_key has not joined yet (fixes silent 0-row update).
-- 3. raven_claim_grants: use bigint sums (no int4 overflow) and claim grants across ALL player rows sharing JWT user_id.
-- 4. raven_admin_deposit: return player_key/online and sum pending_coins/pending_gems as bigint across linked user_id rows.
-- 5. raven_admin_players: expose wallet_coins/wallet_gems from raven_progress alongside grant totals.
-- 6. raven_submit: extend suspicious-score check to 'tdm' and 'zombie'.

create or replace function public.raven_join(
  p_key text,
  p_name text,
  p_avatar text default null::text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_id uuid;
  v_uid uuid;
  v_email text;
  v_existing_uid uuid;
  v_avatar text;
begin
  if p_key is null or char_length(p_key) < 16 or char_length(p_key) > 80 then
    raise exception 'bad player key';
  end if;
  v_uid := public.raven_jwt_uid();
  if v_uid is not null then
    v_email := nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email';
  end if;

  select user_id into v_existing_uid from public.raven_players where player_key = p_key limit 1;
  if v_existing_uid is not null and v_uid is distinct from v_existing_uid then
    return jsonb_build_object('ok', false, 'reason', 'unauthorized');
  end if;

  v_name := left(regexp_replace(btrim(coalesce(p_name, '')), '[[:cntrl:]<>]', '', 'g'), 20);
  if char_length(v_name) < 1 then v_name := 'Player'; end if;
  v_avatar := left(coalesce(p_avatar, ''), 32);

  insert into public.raven_players (player_key, name, avatar, user_id, email)
  values (p_key, v_name, nullif(v_avatar, ''), v_uid, v_email)
  on conflict (player_key) do update
     set name = excluded.name,
         avatar = coalesce(excluded.avatar, public.raven_players.avatar),
         user_id = coalesce(public.raven_players.user_id, excluded.user_id),
         email = coalesce(public.raven_players.email, excluded.email),
         last_seen = now()
  returning id into v_id;

  return jsonb_build_object('ok', true, 'player_id', v_id, 'name', v_name);
end;
$$;

create or replace function public.raven_link_account(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := public.raven_jwt_uid();
  v_email text;
  v_existing uuid;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'reason', 'no_auth');
  end if;
  if p_key is null or char_length(p_key) < 16 or char_length(p_key) > 80 then
    return jsonb_build_object('ok', false, 'reason', 'bad_key');
  end if;
  v_email := nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email';
  select user_id into v_existing from public.raven_players where player_key = p_key limit 1;
  if v_existing is not null and v_existing <> v_uid then
    return jsonb_build_object('ok', false, 'reason', 'already_linked');
  end if;

  insert into public.raven_players (player_key, name, user_id, email, last_seen)
  values (p_key, 'Player', v_uid, v_email, now())
  on conflict (player_key) do update
     set user_id = v_uid,
         email = coalesce(excluded.email, public.raven_players.email),
         last_seen = now();

  return jsonb_build_object('ok', true, 'email', v_email);
end;
$$;

create or replace function public.raven_claim_grants(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := public.raven_jwt_uid();
  v_row public.raven_players;
  v_coins bigint := 0;
  v_gems bigint := 0;
begin
  if v_uid is not null then
    with claimed as (
      update public.raven_grants g
         set claimed_at = now()
       where g.claimed_at is null
         and g.player_id in (
           select p.id from public.raven_players p where p.user_id = v_uid
         )
      returning g.coins, g.gems
    )
    select coalesce(sum(coins), 0)::bigint, coalesce(sum(gems), 0)::bigint
      into v_coins, v_gems
      from claimed;
    return jsonb_build_object('coins', v_coins, 'gems', v_gems);
  end if;

  v_row := public.raven_require_player(p_key);
  if v_row.id is null then
    return jsonb_build_object('coins', 0, 'gems', 0);
  end if;
  with claimed as (
    update public.raven_grants
       set claimed_at = now()
     where player_id = v_row.id
       and claimed_at is null
    returning coins, gems
  )
  select coalesce(sum(coins), 0)::bigint, coalesce(sum(gems), 0)::bigint
    into v_coins, v_gems
    from claimed;
  return jsonb_build_object('coins', v_coins, 'gems', v_gems);
end;
$$;

create or replace function public.raven_admin_deposit(
  p_target text,
  p_coins integer,
  p_gems integer,
  p_note text default 'admin'::text,
  p_player_key text default null::text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_uid uuid;
  v_pkey text;
  v_name text;
  v_email text;
  v_last timestamptz;
  v_coins int := greatest(0, least(coalesce(p_coins, 0), 1000000000));
  v_gems int := greatest(0, least(coalesce(p_gems, 0), 100000000));
  v_target text := btrim(coalesce(p_target, ''));
begin
  if not public.raven_is_admin() then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;
  if v_coins <= 0 and v_gems <= 0 then
    return jsonb_build_object('ok', false, 'reason', 'empty');
  end if;

  if nullif(btrim(coalesce(p_player_key, '')), '') is not null then
    select id, user_id, player_key, name, email, last_seen
      into v_id, v_uid, v_pkey, v_name, v_email, v_last
      from public.raven_players
     where player_key = btrim(p_player_key)
     limit 1;
  end if;

  if v_id is null then
    if v_target = '' then
      return jsonb_build_object('ok', false, 'reason', 'no_player');
    end if;
    select id, user_id, player_key, name, email, last_seen
      into v_id, v_uid, v_pkey, v_name, v_email, v_last
      from public.raven_players
     where player_key = v_target
        or lower(coalesce(email, '')) = lower(v_target)
        or upper(coalesce(friend_code, '')) = upper(v_target)
        or lower(name) = lower(v_target)
     order by (player_key = v_target) desc,
              (lower(coalesce(email, '')) = lower(v_target)) desc,
              (upper(coalesce(friend_code, '')) = upper(v_target)) desc,
              last_seen desc nulls last
     limit 1;
  end if;

  if v_id is null then
    return jsonb_build_object('ok', false, 'reason', 'no_player');
  end if;

  insert into public.raven_grants (player_id, coins, gems, note)
  values (v_id, v_coins, v_gems, left(coalesce(nullif(btrim(p_note), ''), 'admin'), 120));

  return jsonb_build_object(
    'ok', true,
    'name', v_name,
    'email', v_email,
    'player_key', v_pkey,
    'online', coalesce(v_last > now() - interval '5 minutes', false),
    'coins', v_coins,
    'gems', v_gems,
    'pending_coins', coalesce((
      select sum(g.coins)::bigint
        from public.raven_grants g
       where g.claimed_at is null
         and (g.player_id = v_id or (v_uid is not null and g.player_id in (select p.id from public.raven_players p where p.user_id = v_uid)))
    ), 0),
    'pending_gems', coalesce((
      select sum(g.gems)::bigint
        from public.raven_grants g
       where g.claimed_at is null
         and (g.player_id = v_id or (v_uid is not null and g.player_id in (select p.id from public.raven_players p where p.user_id = v_uid)))
    ), 0)
  );
end;
$$;

drop function if exists public.raven_admin_players(integer);
create or replace function public.raven_admin_players(p_limit integer default 60)
returns table(
  player_key text,
  friend_code text,
  name text,
  email text,
  online boolean,
  last_seen timestamp with time zone,
  coins bigint,
  gems bigint,
  pending bigint,
  pending_coins bigint,
  pending_gems bigint,
  deposited bigint,
  wallet_coins bigint,
  wallet_gems bigint
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.raven_is_admin() then raise exception 'forbidden'; end if;
  return query
    select p.player_key,
           p.friend_code,
           p.name,
           p.email,
           p.last_seen > now() - interval '5 minutes' as online,
           p.last_seen,
           coalesce(sum(g.coins), 0)::bigint as coins,
           coalesce(sum(g.gems), 0)::bigint as gems,
           count(g.id) filter (where g.claimed_at is null)::bigint as pending,
           coalesce(sum(g.coins) filter (where g.claimed_at is null), 0)::bigint as pending_coins,
           coalesce(sum(g.gems) filter (where g.claimed_at is null), 0)::bigint as pending_gems,
           count(g.id)::bigint as deposited,
           coalesce((
             select case when (pr.data->>'coins') ~ '^[0-9]{1,18}$' then (pr.data->>'coins')::bigint else 0 end
               from public.raven_progress pr
              where pr.player_key = public.raven_progress_key(p.player_key)
              limit 1
           ), 0)::bigint as wallet_coins,
           coalesce((
             select case when (pr.data->>'gems') ~ '^[0-9]{1,18}$' then (pr.data->>'gems')::bigint else 0 end
               from public.raven_progress pr
              where pr.player_key = public.raven_progress_key(p.player_key)
              limit 1
           ), 0)::bigint as wallet_gems
      from public.raven_players p
      left join public.raven_grants g on g.player_id = p.id
     group by p.id, p.player_key, p.friend_code, p.name, p.email, p.last_seen
     order by p.last_seen desc nulls last
     limit greatest(1, least(coalesce(p_limit, 60), 200));
end;
$$;

grant execute on function public.raven_admin_players(integer) to anon, authenticated;

create or replace function public.raven_submit(
  p_key text,
  p_mode text,
  p_value numeric,
  p_kills integer default 0,
  p_headshots integer default 0,
  p_coins integer default 0,
  p_online boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.raven_players;
  v_high boolean;
  v_val numeric;
  v_kills int;
  v_heads int;
  v_best numeric;
  v_recent timestamptz;
begin
  if p_mode is null or p_mode not in ('ffa','duel','tdm','br','zombie','point','bounty','bomb','rescue','speed','build','deliver','story') then
    raise exception 'bad mode';
  end if;
  v_kills := least(greatest(coalesce(p_kills, 0), 0), 200);
  v_heads := least(greatest(coalesce(p_headshots, 0), 0), v_kills);
  v_val := round(coalesce(p_value, 0)::numeric, 1);
  if v_val is null or v_val < 0 or v_val > 1000000 then raise exception 'bad value'; end if;
  if p_mode in ('duel', 'br', 'ffa', 'tdm', 'zombie') and v_val > v_kills * 100 + 200 then
    return jsonb_build_object('ok', false, 'reason', 'suspicious');
  end if;
  v_high := p_mode <> 'speed';

  v_row := public.raven_require_player(p_key);
  if v_row.id is null then return jsonb_build_object('ok', false, 'reason', 'unknown_player'); end if;

  select max(created_at) into v_recent from public.raven_scores where player_id = v_row.id;
  if v_recent is not null and v_recent > now() - interval '10 seconds' then
    return jsonb_build_object('ok', false, 'reason', 'cooldown');
  end if;

  select case when v_high then max(value) else min(value) end into v_best
    from public.raven_scores
   where player_id = v_row.id
     and mode = p_mode
     and is_online = coalesce(p_online, false);

  if v_best is not null and (case when v_high then v_val <= v_best else v_val >= v_best end) then
    update public.raven_players set last_seen = now() where id = v_row.id;
    return jsonb_build_object('ok', false, 'reason', 'not_better', 'best', v_best);
  end if;

  insert into public.raven_scores (player_id, mode, value, better_high, kills, headshots, coins, is_online)
  values (
    v_row.id, p_mode, v_val, v_high,
    v_kills, v_heads,
    least(greatest(coalesce(p_coins, 0), 0), 100000),
    coalesce(p_online, false)
  );
  update public.raven_players set last_seen = now() where id = v_row.id;
  return jsonb_build_object('ok', true, 'value', v_val, 'previous', v_best);
end;
$$;
