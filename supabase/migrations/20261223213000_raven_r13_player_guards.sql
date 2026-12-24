-- Follow-up R13 hardening: enforce raven_require_player(p_key) on the
-- remaining player-scoped RPCs so linked accounts require matching auth.uid().

CREATE OR REPLACE FUNCTION public.raven_me(p_key text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_row public.raven_players; v_code text;
begin
  v_row := public.raven_require_player(p_key);
  if v_row.id is null then return null; end if;
  if v_row.friend_code is null then
    loop
      v_code := upper(substr(md5(random()::text || v_row.id::text), 1, 6));
      begin
        update public.raven_players set friend_code = v_code where id = v_row.id;
        exit;
      exception when unique_violation then
        continue;
      end;
    end loop;
    v_row.friend_code := v_code;
  end if;
  return jsonb_build_object('name', v_row.name, 'avatar', v_row.avatar, 'code', v_row.friend_code, 'email', v_row.email);
end;
$function$;

CREATE OR REPLACE FUNCTION public.raven_friends_list(p_key text)
 RETURNS TABLE(name text, avatar text, online boolean, last_seen timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_me public.raven_players;
begin
  v_me := public.raven_require_player(p_key);
  if v_me.id is null then return; end if;
  return query
    select p.name, p.avatar, p.last_seen > now() - interval '5 minutes', p.last_seen
    from public.raven_friends f
    join public.raven_players p on p.id = f.friend_id
    where f.player_id = v_me.id
    order by p.last_seen desc
    limit 100;
end;
$function$;

CREATE OR REPLACE FUNCTION public.raven_room_invite(p_key text, p_code text, p_map text, p_mode text, p_target text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_me public.raven_players; v_them uuid;
begin
  v_me := public.raven_require_player(p_key);
  if v_me.id is null then return jsonb_build_object('ok', false, 'reason', 'unknown_player'); end if;
  if coalesce(trim(p_code), '') = '' then return jsonb_build_object('ok', false, 'reason', 'no_code'); end if;
  select p.id into v_them
  from public.raven_friends f
  join public.raven_players p on p.id = f.friend_id
  where f.player_id = v_me.id and (p.friend_code = upper(trim(p_target)) or lower(p.name) = lower(trim(p_target)))
  limit 1;
  if v_them is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  insert into public.raven_room_invites (from_player, to_player, code, map, mode)
  values (v_me.id, v_them, upper(trim(p_code)), p_map, p_mode);
  return jsonb_build_object('ok', true);
end;
$function$;

CREATE OR REPLACE FUNCTION public.raven_room_invite_online(p_key text, p_code text, p_map text, p_mode text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_me public.raven_players; v_n int := 0;
begin
  v_me := public.raven_require_player(p_key);
  if v_me.id is null then return jsonb_build_object('ok', false, 'reason', 'unknown_player'); end if;
  insert into public.raven_room_invites (from_player, to_player, code, map, mode)
  select v_me.id, p.id, upper(trim(p_code)), p_map, p_mode
  from public.raven_friends f join public.raven_players p on p.id = f.friend_id
  where f.player_id = v_me.id and p.last_seen > now() - interval '5 minutes';
  get diagnostics v_n = row_count;
  return jsonb_build_object('ok', true, 'sent', v_n);
end;
$function$;

CREATE OR REPLACE FUNCTION public.raven_invites_in(p_key text)
 RETURNS TABLE(id bigint, from_name text, from_avatar text, from_skin text, code text, map text, mode text, age integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_me public.raven_players;
begin
  v_me := public.raven_require_player(p_key);
  if v_me.id is null then return; end if;
  return query
    select i.id, p.name, p.avatar, coalesce(p.avatar, ''), i.code, i.map, i.mode,
           greatest(0, extract(epoch from (now() - i.created_at))::int)
    from public.raven_room_invites i
    join public.raven_players p on p.id = i.from_player
    where i.to_player = v_me.id and i.seen_at is null and i.expires_at > now()
    order by i.created_at desc
    limit 5;
end;
$function$;

CREATE OR REPLACE FUNCTION public.raven_invite_seen(p_key text, p_id bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_me public.raven_players;
begin
  v_me := public.raven_require_player(p_key);
  if v_me.id is null then return; end if;
  update public.raven_room_invites i set seen_at = now()
  where i.to_player = v_me.id and i.id = p_id;
end;
$function$;
