-- Project Ascend — progression functions (server-side only)

-- ---------------------------------------------------------------------------
-- Level math (mirrors src/lib/xp.ts)
-- ---------------------------------------------------------------------------
create or replace function public.level_for_xp(p_xp bigint)
returns integer language sql stable as $$
  select coalesce(max(level), 1)::integer
  from public.level_thresholds
  where xp_required <= greatest(p_xp, 0);
$$;

create or replace function public.skill_level_for_xp(p_xp integer)
returns integer language sql immutable as $$
  select greatest(1, least(20, floor((1 + sqrt(1 + (8.0 * greatest(p_xp, 0) / 100.0))) / 2.0)::integer));
$$;

-- ---------------------------------------------------------------------------
-- award_xp: idempotent, transactional XP award.
-- Locks the profile row, inserts the ledger entry (unique idempotency key),
-- updates totals + level and applies skill XP. SECURITY DEFINER so it can
-- write to the ledger, but EXECUTE is revoked from anon/authenticated.
-- ---------------------------------------------------------------------------
create or replace function public.award_xp(
  p_user_id uuid,
  p_amount integer,
  p_kind text,
  p_verified boolean,
  p_source_id uuid,
  p_idempotency_key text,
  p_description text,
  p_category_id uuid default null,
  p_created_by uuid default null,
  p_skill_ids uuid[] default '{}'
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles;
  v_prev_level integer;
  v_inserted uuid;
  v_new_total integer;
  v_new_verified integer;
  v_new_level integer;
  v_skill uuid;
begin
  if p_kind not in ('achievement', 'mission', 'admin_adjustment') then
    raise exception 'invalid_kind';
  end if;

  select * into v_profile from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'profile_not_found';
  end if;

  insert into public.xp_ledger (id, user_id, amount, kind, verified, source_id, idempotency_key, description, category_id, created_by, created_at)
  values (gen_random_uuid(), p_user_id, p_amount, p_kind, p_verified, p_source_id, p_idempotency_key, p_description, p_category_id, p_created_by, now())
  on conflict (idempotency_key) do nothing
  returning id into v_inserted;

  if v_inserted is null then
    return jsonb_build_object(
      'awarded', false,
      'previous_level', v_profile.level,
      'new_level', v_profile.level,
      'profile', to_jsonb(v_profile)
    );
  end if;

  v_prev_level := v_profile.level;
  v_new_total := greatest(0, v_profile.total_xp + p_amount);
  v_new_verified := greatest(0, v_profile.verified_xp + case when p_verified then p_amount else 0 end);
  v_new_level := public.level_for_xp(v_new_total);

  update public.profiles
  set total_xp = v_new_total,
      verified_xp = v_new_verified,
      level = v_new_level
  where id = p_user_id
  returning * into v_profile;

  if p_amount > 0 and coalesce(array_length(p_skill_ids, 1), 0) > 0 then
    for v_skill in select distinct s from unnest(p_skill_ids[1:5]) as s loop
      insert into public.user_skills (user_id, skill_id, xp, level, updated_at)
      values (p_user_id, v_skill, p_amount, public.skill_level_for_xp(p_amount), now())
      on conflict (user_id, skill_id) do update
        set xp = public.user_skills.xp + p_amount,
            level = public.skill_level_for_xp(public.user_skills.xp + p_amount),
            updated_at = now();
    end loop;
  end if;

  return jsonb_build_object(
    'awarded', true,
    'previous_level', v_prev_level,
    'new_level', v_new_level,
    'profile', to_jsonb(v_profile)
  );
end;
$$;

revoke all on function public.award_xp(uuid, integer, text, boolean, uuid, text, text, uuid, uuid, uuid[]) from public, anon, authenticated;
revoke all on function public.level_for_xp(bigint) from public, anon, authenticated;
revoke all on function public.skill_level_for_xp(integer) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Staff helpers (SECURITY DEFINER avoids recursive RLS on profiles)
-- ---------------------------------------------------------------------------
create or replace function public.current_role_name()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.current_role_name() in ('reviewer', 'moderator', 'admin'), false);
$$;

create or replace function public.is_reviewer()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.current_role_name() in ('reviewer', 'admin'), false);
$$;

create or replace function public.is_moderator()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.current_role_name() in ('moderator', 'admin'), false);
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.current_role_name() = 'admin', false);
$$;
