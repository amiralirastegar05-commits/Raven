-- Raven R13: server-side admin auth, account-bound RPCs, persistent global chat,
-- online/offline leaderboard split, period-claim window keys, root progress-key fixes.

-- ---------------------------------------------------------------------------
-- 1. Auth helpers (zero hardcoded passwords anywhere)
-- ---------------------------------------------------------------------------
create or replace function public.raven_jwt_uid()
returns uuid
language sql
stable
as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid;
$$;

create or replace function public.raven_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
      from public.raven_players p
     where p.user_id = public.raven_jwt_uid()
       and p.is_creator = true
  );
$$;

-- Returns the player row matching p_key, enforcing JWT ownership whenever that
-- player row is linked to a Supabase Auth account (guests stay key-based).
create or replace function public.raven_require_player(p_key text)
returns public.raven_players
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_row public.raven_players;
  v_uid uuid := public.raven_jwt_uid();
begin
  select * into v_row from public.raven_players where player_key = p_key limit 1;
  if v_row.id is null then
    return v_row;
  end if;
  if v_row.user_id is not null and v_uid is distinct from v_row.user_id and not public.raven_is_admin() then
    raise exception 'unauthorized';
  end if;
  return v_row;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Account linking + join hardening
-- ---------------------------------------------------------------------------
create or replace function public.raven_join(p_key text, p_name text, p_avatar text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_id uuid;
  v_uid uuid;
  v_existing_uid uuid;
  v_avatar text;
begin
  if p_key is null or char_length(p_key) < 16 or char_length(p_key) > 80 then
    raise exception 'bad player key';
  end if;
  v_uid := public.raven_jwt_uid();
  select user_id into v_existing_uid from public.raven_players where player_key = p_key limit 1;
  if v_existing_uid is not null and v_uid is distinct from v_existing_uid then
    return jsonb_build_object('ok', false, 'reason', 'unauthorized');
  end if;

  v_name := left(regexp_replace(btrim(coalesce(p_name, '')), '[[:cntrl:]<>]', '', 'g'), 20);
  if char_length(v_name) < 1 then v_name := 'Player'; end if;
  v_avatar := left(coalesce(p_avatar, ''), 32);

  insert into public.raven_players (player_key, name, avatar)
  values (p_key, v_name, nullif(v_avatar, ''))
  on conflict (player_key) do update
     set name = excluded.name,
         avatar = coalesce(excluded.avatar, public.raven_players.avatar),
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
  v_email := nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email';
  select user_id into v_existing from public.raven_players where player_key = p_key limit 1;
  if v_existing is not null and v_existing <> v_uid then
    return jsonb_build_object('ok', false, 'reason', 'already_linked');
  end if;
  update public.raven_players
     set user_id = v_uid,
         email = coalesce(v_email, email),
         last_seen = now()
   where player_key = p_key;
  return jsonb_build_object('ok', true, 'email', v_email);
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Progress get/put (auth-guarded for linked accounts + returns updated_at)
-- ---------------------------------------------------------------------------
create or replace function public.raven_progress_get(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.raven_players;
  v_data jsonb;
begin
  v_row := public.raven_require_player(p_key);
  select data into v_data
    from public.raven_progress
   where player_key = public.raven_progress_key(p_key);
  return coalesce(v_data, '{}'::jsonb);
end;
$$;

create or replace function public.raven_progress_put(p_key text, p_data jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.raven_players;
  v_key text;
begin
  v_row := public.raven_require_player(p_key);
  v_key := public.raven_progress_key(p_key);
  insert into public.raven_progress (player_key, data, updated_at)
  values (v_key, coalesce(p_data, '{}'::jsonb), now())
  on conflict (player_key) do update
     set data = excluded.data,
         updated_at = now();
  return coalesce(p_data, '{}'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Grants / Deposits (guests + signed-in users, JWT-protected when linked)
-- ---------------------------------------------------------------------------
create or replace function public.raven_claim_grants(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.raven_players;
  v_coins int := 0;
  v_gems int := 0;
begin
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
  select coalesce(sum(coins), 0)::int, coalesce(sum(gems), 0)::int
    into v_coins, v_gems
    from claimed;
  return jsonb_build_object('coins', v_coins, 'gems', v_gems);
end;
$$;

-- Drop old password-based admin functions and replace with creator-JWT checks
drop function if exists public.raven_admin_deposit(text, text, integer, integer, text);
drop function if exists public.raven_admin_grant(text, text, integer, integer);
drop function if exists public.raven_admin_grant_log(text, integer);
drop function if exists public.raven_admin_players(text, integer);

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
  v_name text;
  v_email text;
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
    select id, name, email into v_id, v_name, v_email
      from public.raven_players
     where player_key = btrim(p_player_key)
     limit 1;
  end if;

  if v_id is null then
    if v_target = '' then
      return jsonb_build_object('ok', false, 'reason', 'no_player');
    end if;
    select id, name, email into v_id, v_name, v_email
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
    'ok', true, 'name', v_name, 'email', v_email,
    'coins', v_coins, 'gems', v_gems,
    'pending_coins', coalesce((select sum(g.coins) from public.raven_grants g where g.player_id = v_id and g.claimed_at is null), 0),
    'pending_gems', coalesce((select sum(g.gems) from public.raven_grants g where g.player_id = v_id and g.claimed_at is null), 0)
  );
end;
$$;

create or replace function public.raven_admin_players(p_limit integer default 60)
returns table(
  player_key text,
  friend_code text,
  name text,
  email text,
  online boolean,
  last_seen timestamptz,
  coins bigint,
  gems bigint,
  pending bigint,
  pending_coins bigint,
  pending_gems bigint,
  deposited bigint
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
           count(g.id)::bigint as deposited
      from public.raven_players p
      left join public.raven_grants g on g.player_id = p.id
     group by p.id, p.player_key, p.friend_code, p.name, p.email, p.last_seen
     order by p.last_seen desc nulls last
     limit greatest(1, least(coalesce(p_limit, 60), 200));
end;
$$;

create or replace function public.raven_admin_grant_log(p_limit integer default 25)
returns table(
  name text,
  email text,
  coins integer,
  gems integer,
  note text,
  created_at timestamptz,
  claimed boolean
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.raven_is_admin() then raise exception 'forbidden'; end if;
  return query
    select p.name, p.email, g.coins, g.gems, g.note, g.created_at, g.claimed_at is not null
      from public.raven_grants g
      join public.raven_players p on p.id = g.player_id
     order by g.id desc
     limit greatest(1, least(coalesce(p_limit, 25), 100));
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Root Console RPCs (creator-JWT + fixed raven_progress_key joins/writes)
-- ---------------------------------------------------------------------------
drop function if exists public.raven_root_board(text, text, text, integer);
drop function if exists public.raven_root_board_add(text, text, text, numeric, integer, integer);
drop function if exists public.raven_root_board_clear(text, text);
drop function if exists public.raven_root_board_delete(text, bigint);
drop function if exists public.raven_root_board_set(text, bigint, numeric, integer, integer, text);
drop function if exists public.raven_root_log_list(text, integer);
drop function if exists public.raven_root_search(text, text, integer);
drop function if exists public.raven_root_update(text, text, text, text, boolean, jsonb);

create or replace function public.raven_root_search(p_q text default ''::text, p_limit integer default 60)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.raven_is_admin() then raise exception 'forbidden'; end if;
  return coalesce((
    select jsonb_agg(row_to_json(t)) from (
      select pl.id, pl.name, pl.email, pl.player_key as pkey, coalesce(pl.is_creator, false) as creator,
             pl.last_seen, (pl.last_seen > now() - interval '5 minutes') as online,
             coalesce((pr.data->>'coins')::bigint, 0) as coins,
             coalesce((pr.data->>'gems')::bigint, 0) as gems,
             coalesce((pr.data->>'xp')::bigint, 0) as xp,
             coalesce(jsonb_array_length(case when jsonb_typeof(pr.data->'unlocked') = 'array' then pr.data->'unlocked' else '[]'::jsonb end), 0) as skins,
             coalesce(jsonb_array_length(case when jsonb_typeof(pr.data->'weapons') = 'array' then pr.data->'weapons' else '[]'::jsonb end), 0) as weapons,
             coalesce((pr.data->'stats'->>'matches')::int, 0) as matches
        from public.raven_players pl
        left join public.raven_progress pr on pr.player_key = public.raven_progress_key(pl.player_key)
       where coalesce(p_q, '') = ''
          or pl.name ilike '%' || p_q || '%'
          or coalesce(pl.email, '') ilike '%' || p_q || '%'
          or coalesce(pl.friend_code, '') ilike '%' || p_q || '%'
          or pl.player_key = p_q
       order by pl.last_seen desc nulls last
       limit greatest(1, least(coalesce(p_limit, 60), 200))
    ) t
  ), '[]'::jsonb);
end;
$$;

create or replace function public.raven_root_update(
  p_key text,
  p_name text default null::text,
  p_email text default null::text,
  p_creator boolean default null::boolean,
  p_patch jsonb default null::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_pkey text;
begin
  if not public.raven_is_admin() then return jsonb_build_object('ok', false, 'reason', 'forbidden'); end if;
  if coalesce(p_key, '') = '' then return jsonb_build_object('ok', false, 'reason', 'no_key'); end if;
  v_name := nullif(btrim(left(coalesce(p_name, ''), 24)), '');
  update public.raven_players set
    name = coalesce(v_name, name),
    email = coalesce(nullif(btrim(p_email), ''), email),
    is_creator = coalesce(p_creator, is_creator)
  where player_key = p_key;

  if p_patch is not null and p_patch <> '{}'::jsonb then
    v_pkey := public.raven_progress_key(p_key);
    insert into public.raven_progress(player_key, data, updated_at) values (v_pkey, p_patch, now())
    on conflict (player_key) do update
      set data = coalesce(public.raven_progress.data, '{}'::jsonb) || p_patch,
          updated_at = now();
  end if;

  insert into public.raven_root_log(action, detail)
  values ('update', jsonb_build_object('by', public.raven_jwt_uid(), 'key', p_key, 'name', p_name, 'email', p_email, 'creator', p_creator, 'patch', p_patch)::text);
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.raven_root_board(p_mode text default null::text, p_period text default 'all'::text, p_limit integer default 60)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_from timestamptz;
begin
  if not public.raven_is_admin() then raise exception 'forbidden'; end if;
  v_from := case coalesce(p_period, 'all')
    when 'day' then now() - interval '1 day'
    when 'week' then now() - interval '7 days'
    when 'month' then now() - interval '30 days'
    when 'year' then now() - interval '365 days'
    else null end;
  return coalesce((
    select jsonb_agg(row_to_json(t)) from (
      select s.id, pl.name, pl.email, pl.player_key as pkey, s.mode, s.value, s.kills, s.headshots, s.created_at
        from public.raven_scores s
        join public.raven_players pl on pl.id = s.player_id
       where (p_mode is null or s.mode = p_mode)
         and (v_from is null or s.created_at >= v_from)
       order by s.value desc, s.created_at asc
       limit greatest(1, least(coalesce(p_limit, 60), 200))
    ) t
  ), '[]'::jsonb);
end;
$$;

create or replace function public.raven_root_board_set(
  p_id bigint,
  p_value numeric default null::numeric,
  p_kills integer default null::integer,
  p_headshots integer default null::integer,
  p_mode text default null::text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.raven_is_admin() then raise exception 'forbidden'; end if;
  update public.raven_scores set
    value = coalesce(p_value, value),
    kills = coalesce(p_kills, kills),
    headshots = coalesce(p_headshots, headshots),
    mode = coalesce(p_mode, mode),
    better_high = coalesce(p_mode, mode) <> 'speed'
  where id = p_id;
  insert into public.raven_root_log(action, detail)
  values ('board_set', jsonb_build_object('by', public.raven_jwt_uid(), 'id', p_id, 'value', p_value, 'kills', p_kills, 'headshots', p_headshots, 'mode', p_mode)::text);
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.raven_root_board_delete(p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.raven_is_admin() then raise exception 'forbidden'; end if;
  delete from public.raven_scores where id = p_id;
  insert into public.raven_root_log(action, detail) values ('board_delete', jsonb_build_object('by', public.raven_jwt_uid(), 'id', p_id)::text);
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.raven_root_board_clear(p_mode text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_n integer;
begin
  if not public.raven_is_admin() then raise exception 'forbidden'; end if;
  if coalesce(p_mode, '') = '' then raise exception 'no_mode'; end if;
  delete from public.raven_scores where mode = p_mode;
  get diagnostics v_n = row_count;
  insert into public.raven_root_log(action, detail) values ('board_clear', jsonb_build_object('by', public.raven_jwt_uid(), 'mode', p_mode, 'rows', v_n)::text);
  return jsonb_build_object('ok', true, 'rows', v_n);
end;
$$;

create or replace function public.raven_root_board_add(
  p_name text,
  p_mode text,
  p_value numeric default 0,
  p_kills integer default 0,
  p_headshots integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_id uuid; v_name text; v_key text;
begin
  if not public.raven_is_admin() then raise exception 'forbidden'; end if;
  v_name := btrim(left(coalesce(p_name, ''), 24));
  if v_name = '' then raise exception 'no_name'; end if;
  select id into v_id from public.raven_players where lower(name) = lower(v_name) order by created_at limit 1;
  if v_id is null then
    v_key := 'root-' || md5(random()::text || clock_timestamp()::text);
    insert into public.raven_players(player_key, name, last_seen) values (v_key, v_name, now()) returning id into v_id;
  end if;
  insert into public.raven_scores(player_id, mode, value, better_high, kills, headshots, coins)
  values (v_id, p_mode, coalesce(p_value, 0), p_mode <> 'speed', coalesce(p_kills, 0), coalesce(p_headshots, 0), 0);
  insert into public.raven_root_log(action, detail)
  values ('board_add', jsonb_build_object('by', public.raven_jwt_uid(), 'name', v_name, 'mode', p_mode, 'value', p_value)::text);
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.raven_root_log_list(p_limit integer default 40)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.raven_is_admin() then raise exception 'forbidden'; end if;
  return coalesce((
    select jsonb_agg(row_to_json(t)) from (
      select id, action, detail, created_at
        from public.raven_root_log
       order by id desc
       limit greatest(1, least(coalesce(p_limit, 40), 200))
    ) t
  ), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Friends, DMs, Invites (bidirectional remove + auth checks)
-- ---------------------------------------------------------------------------
create or replace function public.raven_friend_remove(p_key text, p_name text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_me public.raven_players;
begin
  v_me := public.raven_require_player(p_key);
  if v_me.id is null then return jsonb_build_object('ok', false, 'reason', 'unknown_player'); end if;
  delete from public.raven_friends f
   using public.raven_players p
   where ((f.player_id = v_me.id and f.friend_id = p.id)
       or (f.friend_id = v_me.id and f.player_id = p.id))
     and lower(p.name) = lower(btrim(p_name));
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.raven_friend_add(p_key text, p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_me public.raven_players; v_them uuid;
begin
  v_me := public.raven_require_player(p_key);
  if v_me.id is null then return jsonb_build_object('ok', false, 'reason', 'unknown_player'); end if;
  select id into v_them from public.raven_players where friend_code = upper(trim(p_code));
  if v_them is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if v_them = v_me.id then return jsonb_build_object('ok', false, 'reason', 'self'); end if;
  insert into public.raven_friends (player_id, friend_id) values (v_me.id, v_them), (v_them, v_me.id)
    on conflict do nothing;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.raven_chat_send(p_key text, p_with text, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_me public.raven_players; you uuid; body text := btrim(coalesce(p_body, ''));
begin
  v_me := public.raven_require_player(p_key);
  if v_me.id is null then return jsonb_build_object('ok', false, 'reason', 'noplayer'); end if;
  select id into you from public.raven_players where lower(name) = lower(btrim(p_with)) order by last_seen desc nulls last limit 1;
  if you is null then return jsonb_build_object('ok', false, 'reason', 'nofriend'); end if;
  if you = v_me.id then return jsonb_build_object('ok', false, 'reason', 'self'); end if;
  if not exists (select 1 from public.raven_friends where player_id = v_me.id and friend_id = you) then
    return jsonb_build_object('ok', false, 'reason', 'nofriend');
  end if;
  if body = '' then return jsonb_build_object('ok', false, 'reason', 'empty'); end if;
  perform public.raven_chat_wipe();
  insert into public.raven_chat (from_player, to_player, body) values (v_me.id, you, left(body, 300));
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.raven_chat_list(p_key text, p_with text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_me public.raven_players; you uuid; out jsonb;
begin
  v_me := public.raven_require_player(p_key);
  if v_me.id is null then return '[]'::jsonb; end if;
  select id into you from public.raven_players where lower(name) = lower(btrim(p_with)) order by last_seen desc nulls last limit 1;
  if you is null then return '[]'::jsonb; end if;
  perform public.raven_chat_wipe();
  update public.raven_chat set read_at = now()
   where to_player = v_me.id and from_player = you and read_at is null;
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', id, 'body', body, 'mine', from_player = v_me.id, 'at', created_at) order by id), '[]'::jsonb)
    into out
    from public.raven_chat
   where ((from_player = v_me.id and to_player = you) or (from_player = you and to_player = v_me.id))
     and created_at > now() - interval '24 hours';
  return out;
end;
$$;

create or replace function public.raven_chat_inbox(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_me public.raven_players; out jsonb;
begin
  v_me := public.raven_require_player(p_key);
  if v_me.id is null then return '{}'::jsonb; end if;
  perform public.raven_chat_wipe();
  select coalesce(jsonb_object_agg(name, jsonb_build_object('unread', n, 'last', last_body, 'at', last_at)), '{}'::jsonb)
    into out
    from (
      select p.name,
             count(*) filter (where c.to_player = v_me.id and c.read_at is null) as n,
             (array_agg(c.body order by c.id desc))[1] as last_body,
             max(c.created_at) as last_at
        from public.raven_chat c
        join public.raven_players p on p.id = case when c.from_player = v_me.id then c.to_player else c.from_player end
       where (c.from_player = v_me.id or c.to_player = v_me.id)
         and c.created_at > now() - interval '24 hours'
       group by p.name
    ) s;
  return out;
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Online / Offline leaderboard split + sanity checks + repeating periods
-- ---------------------------------------------------------------------------
alter table public.raven_scores
  add column if not exists is_online boolean not null default false;

alter table public.raven_period_claims
  add column if not exists window_key text not null default 'legacy';

alter table public.raven_period_claims
  drop constraint if exists raven_period_claims_player_id_period_mode_key;
drop index if exists public.raven_period_claims_player_id_period_mode_key;
create unique index if not exists raven_period_claims_window_uidx
  on public.raven_period_claims (player_id, period, mode, window_key);

drop function if exists public.raven_submit(text, text, numeric, integer, integer, integer);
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
  if p_mode in ('duel', 'br', 'ffa') and v_val > v_kills * 100 + 200 then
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

drop function if exists public.raven_board(text, integer, text);
create or replace function public.raven_board(
  p_mode text,
  p_limit integer default 20,
  p_key text default null::text,
  p_only_online boolean default false
)
returns table(rank integer, name text, avatar text, value numeric, better_high boolean, kills integer, headshots integer, played timestamptz, is_me boolean)
language sql
stable
security definer
set search_path = public
as $$
  with best as (
    select distinct on (s.player_id) s.player_id, s.value, s.better_high, s.kills, s.headshots, s.created_at
      from public.raven_scores s
     where s.mode = p_mode
       and (not coalesce(p_only_online, false) or s.is_online = true)
     order by s.player_id,
              case when s.better_high then s.value end desc nulls last,
              case when not s.better_high then s.value end asc nulls last,
              s.created_at asc
  ), ranked as (
    select p.name, p.avatar, b.value, b.better_high, b.kills, b.headshots, b.created_at, b.player_id,
           row_number() over (
             order by case when b.better_high then b.value end desc nulls last,
                      case when not b.better_high then b.value end asc nulls last,
                      b.created_at asc
           )::int as rnk
      from best b
      join public.raven_players p on p.id = b.player_id
  )
  select r.rnk, r.name, r.avatar, r.value, r.better_high, r.kills, r.headshots, r.created_at,
         (p_key is not null and r.player_id = (select pl.id from public.raven_players pl where pl.player_key = p_key)) as is_me
    from ranked r
   where r.rnk <= greatest(1, least(coalesce(p_limit, 20), 100))
      or r.player_id = (select pl.id from public.raven_players pl where pl.player_key = p_key)
   order by r.rnk;
$$;

drop function if exists public.raven_board_period(text, text, integer, text);
create or replace function public.raven_board_period(
  p_mode text,
  p_period text default 'week'::text,
  p_limit integer default 25,
  p_key text default null::text,
  p_only_online boolean default false
)
returns table(rank integer, name text, avatar text, value numeric, better_high boolean, kills integer, headshots integer, played timestamptz, is_me boolean)
language sql
stable
security definer
set search_path = public
as $$
  with best as (
    select distinct on (s.player_id) s.player_id, s.value, s.better_high, s.kills, s.headshots, s.created_at
      from public.raven_scores s
     where s.mode = p_mode
       and s.created_at >= public.raven_period_start(p_period)
       and (not coalesce(p_only_online, false) or s.is_online = true)
     order by s.player_id,
              case when s.better_high then s.value end desc nulls last,
              case when not s.better_high then s.value end asc nulls last,
              s.created_at asc
  ), ranked as (
    select p.name, p.avatar, b.value, b.better_high, b.kills, b.headshots, b.created_at, b.player_id,
           row_number() over (
             order by case when b.better_high then b.value end desc nulls last,
                      case when not b.better_high then b.value end asc nulls last,
                      b.created_at asc
           )::int as rnk
      from best b
      join public.raven_players p on p.id = b.player_id
  )
  select r.rnk, r.name, r.avatar, r.value, r.better_high, r.kills, r.headshots, r.created_at,
         (p_key is not null and r.player_id = (select pl.id from public.raven_players pl where pl.player_key = p_key)) as is_me
    from ranked r
   where r.rnk <= greatest(1, least(coalesce(p_limit, 25), 100))
      or r.player_id = (select pl.id from public.raven_players pl where pl.player_key = p_key)
   order by r.rnk;
$$;

create or replace function public.raven_claim_period(p_key text, p_period text, p_mode text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.raven_players;
  v_rank int;
  v_coins int := 0;
  v_gems int := 0;
  v_start timestamptz;
  v_end timestamptz;
  v_wkey text;
begin
  v_row := public.raven_require_player(p_key);
  if v_row.id is null then return jsonb_build_object('ok', false, 'reason', 'unknown_player'); end if;
  v_end := public.raven_period_start(p_period);
  v_start := case p_period
    when 'day' then v_end - interval '1 day'
    when 'week' then v_end - interval '1 week'
    when 'month' then v_end - interval '1 month'
    when 'year' then v_end - interval '1 year'
    else timestamptz '1970-01-01' end;
  if v_start <= timestamptz '1970-01-02' then return jsonb_build_object('ok', false, 'reason', 'bad_period'); end if;
  v_wkey := to_char(v_start at time zone 'UTC', 'YYYY-MM-DD');
  if exists (
    select 1 from public.raven_period_claims
     where player_id = v_row.id and period = p_period and mode = p_mode and window_key = v_wkey
  ) then
    return jsonb_build_object('ok', false, 'reason', 'claimed');
  end if;
  with best as (
    select distinct on (s.player_id) s.player_id, s.value, s.better_high, s.created_at
      from public.raven_scores s
     where s.mode = p_mode and s.created_at >= v_start and s.created_at < v_end
     order by s.player_id,
              case when s.better_high then s.value end desc nulls last,
              case when not s.better_high then s.value end asc nulls last,
              s.created_at asc
  ), ranked as (
    select player_id,
           row_number() over (
             order by case when better_high then value end desc nulls last,
                      case when not better_high then value end asc nulls last,
                      created_at asc
           )::int rnk
      from best
  )
  select rnk into v_rank from ranked where player_id = v_row.id;
  if v_rank is null or v_rank > 100 then
    return jsonb_build_object('ok', false, 'reason', 'no_prize', 'rank', v_rank);
  end if;
  if v_rank <= 3 then v_coins := 5000; v_gems := 50;
  elsif v_rank <= 10 then v_coins := 2000; v_gems := 15;
  else v_coins := 600; v_gems := 2; end if;

  insert into public.raven_period_claims (player_id, period, mode, rank, coins, gems, window_key)
  values (v_row.id, p_period, p_mode, v_rank, v_coins, v_gems, v_wkey);
  return jsonb_build_object('ok', true, 'rank', v_rank, 'coins', v_coins, 'gems', v_gems);
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Persistent Global Lobby Chat (24h retention, rate limit, block & report)
-- ---------------------------------------------------------------------------
create table if not exists public.raven_global_chat (
  id bigserial primary key,
  player_id uuid not null references public.raven_players(id) on delete cascade,
  name text not null,
  body text not null,
  created_at timestamptz not null default now()
);
alter table public.raven_global_chat enable row level security;

create index if not exists raven_global_chat_created_idx on public.raven_global_chat (created_at desc);

create table if not exists public.raven_chat_blocks (
  player_id uuid not null references public.raven_players(id) on delete cascade,
  blocked_id uuid not null references public.raven_players(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (player_id, blocked_id)
);
alter table public.raven_chat_blocks enable row level security;

create table if not exists public.raven_chat_reports (
  id bigserial primary key,
  reporter_id uuid not null references public.raven_players(id) on delete cascade,
  message_id bigint not null references public.raven_global_chat(id) on delete cascade,
  reason text,
  created_at timestamptz not null default now()
);
alter table public.raven_chat_reports enable row level security;

create or replace function public.raven_global_send(p_key text, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me public.raven_players;
  v_body text := btrim(left(regexp_replace(coalesce(p_body, ''), '[[:cntrl:]<>]', '', 'g'), 220));
  v_last timestamptz;
  v_row public.raven_global_chat;
begin
  v_me := public.raven_require_player(p_key);
  if v_me.id is null then return jsonb_build_object('ok', false, 'reason', 'noplayer'); end if;
  if v_body = '' then return jsonb_build_object('ok', false, 'reason', 'empty'); end if;

  select max(created_at) into v_last from public.raven_global_chat where player_id = v_me.id;
  if v_last is not null and v_last > now() - interval '3 seconds' then
    return jsonb_build_object('ok', false, 'reason', 'cooldown');
  end if;

  -- light spam / profanity filter (URLs & common abuse words masked)
  v_body := regexp_replace(v_body, 'https?://\S+', '[link]', 'gi');
  v_body := regexp_replace(v_body, '\m(fuck|shit|bitch|asshole|nigger|faggot|کیر|کص|کسکش|جنده|مادرجنده|گاییدم|خارکسه)\M', '***', 'gi');

  delete from public.raven_global_chat where created_at < now() - interval '24 hours';

  insert into public.raven_global_chat (player_id, name, body)
  values (v_me.id, v_me.name, v_body)
  returning * into v_row;

  return jsonb_build_object(
    'ok', true,
    'id', v_row.id,
    'name', v_row.name,
    'body', v_row.body,
    'at', extract(epoch from v_row.created_at) * 1000
  );
end;
$$;

create or replace function public.raven_global_list(p_key text, p_after_id bigint default 0, p_limit integer default 60)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me public.raven_players;
begin
  select * into v_me from public.raven_players where player_key = p_key limit 1;
  delete from public.raven_global_chat where created_at < now() - interval '24 hours';
  return coalesce((
    select jsonb_agg(row_to_json(t) order by t.id asc) from (
      select g.id,
             g.name,
             g.body,
             (v_me.id is not null and g.player_id = v_me.id) as mine,
             (extract(epoch from g.created_at) * 1000)::bigint as at
        from public.raven_global_chat g
       where g.id > coalesce(p_after_id, 0)
         and (v_me.id is null or not exists (
           select 1 from public.raven_chat_blocks b
            where b.player_id = v_me.id and b.blocked_id = g.player_id
         ))
       order by g.id desc
       limit greatest(1, least(coalesce(p_limit, 60), 100))
    ) t
  ), '[]'::jsonb);
end;
$$;

create or replace function public.raven_global_wipe()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_n int;
begin
  if not public.raven_is_admin() then return jsonb_build_object('ok', false, 'reason', 'forbidden'); end if;
  delete from public.raven_global_chat;
  get diagnostics v_n = row_count;
  insert into public.raven_root_log(action, detail) values ('global_wipe', jsonb_build_object('by', public.raven_jwt_uid(), 'rows', v_n)::text);
  return jsonb_build_object('ok', true, 'rows', v_n);
end;
$$;

create or replace function public.raven_global_report(p_key text, p_msg_id bigint, p_reason text default 'spam'::text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_me public.raven_players;
begin
  v_me := public.raven_require_player(p_key);
  if v_me.id is null then return jsonb_build_object('ok', false, 'reason', 'noplayer'); end if;
  if not exists (select 1 from public.raven_global_chat where id = p_msg_id) then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  insert into public.raven_chat_reports (reporter_id, message_id, reason)
  values (v_me.id, p_msg_id, left(coalesce(p_reason, 'spam'), 120));
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.raven_player_block(p_key text, p_target_name text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_me public.raven_players; v_them uuid;
begin
  v_me := public.raven_require_player(p_key);
  if v_me.id is null then return jsonb_build_object('ok', false, 'reason', 'noplayer'); end if;
  select id into v_them from public.raven_players where lower(name) = lower(btrim(p_target_name)) order by last_seen desc nulls last limit 1;
  if v_them is null or v_them = v_me.id then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  insert into public.raven_chat_blocks (player_id, blocked_id) values (v_me.id, v_them) on conflict do nothing;
  return jsonb_build_object('ok', true);
end;
$$;
