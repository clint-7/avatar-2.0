-- Project Ascend — Row Level Security and privileges
-- Model: default deny. Server-side API routes use the service role for all
-- writes. Client roles (anon/authenticated) only get the minimum they need,
-- and can never touch XP, review scores or private evidence.

alter table public.profiles enable row level security;
alter table public.profile_settings enable row level security;
alter table public.categories enable row level security;
alter table public.achievement_types enable row level security;
alter table public.skills enable row level security;
alter table public.level_thresholds enable row level security;
alter table public.missions enable row level security;
alter table public.achievements enable row level security;
alter table public.achievement_skills enable row level security;
alter table public.achievement_evidence enable row level security;
alter table public.achievement_reviews enable row level security;
alter table public.xp_ledger enable row level security;
alter table public.user_skills enable row level security;
alter table public.user_missions enable row level security;
alter table public.follows enable row level security;
alter table public.blocks enable row level security;
alter table public.reactions enable row level security;
alter table public.comments enable row level security;
alter table public.notifications enable row level security;
alter table public.reports enable row level security;
alter table public.leaderboard_snapshots enable row level security;
alter table public.audit_logs enable row level security;
alter table public.public_figures enable row level security;
alter table public.public_figure_sources enable row level security;
alter table public.public_figure_claims enable row level security;

-- Start from default deny for client roles on every table.
revoke all on all tables in schema public from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Catalog: public read
-- ---------------------------------------------------------------------------
grant select on public.categories, public.achievement_types, public.skills, public.level_thresholds, public.missions to anon, authenticated;
create policy "catalog_read_categories" on public.categories for select to anon, authenticated using (true);
create policy "catalog_read_types" on public.achievement_types for select to anon, authenticated using (true);
create policy "catalog_read_skills" on public.skills for select to anon, authenticated using (true);
create policy "catalog_read_levels" on public.level_thresholds for select to anon, authenticated using (true);
create policy "catalog_read_missions" on public.missions for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
grant select on public.profiles to anon, authenticated;
grant update (username, display_name, bio, avatar_url, country, region) on public.profiles to authenticated;

create policy "profiles_select_public" on public.profiles for select to anon, authenticated
  using (
    exists (select 1 from public.profile_settings s where s.user_id = profiles.id and s.is_public)
    or auth.uid() = id
    or public.is_staff()
  );
create policy "profiles_update_own" on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

-- profile_settings: owner only
grant select, insert, update on public.profile_settings to authenticated;
create policy "settings_select_own" on public.profile_settings for select to authenticated using (auth.uid() = user_id);
create policy "settings_insert_own" on public.profile_settings for insert to authenticated with check (auth.uid() = user_id);
create policy "settings_update_own" on public.profile_settings for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Achievements: public only when approved + public visibility
-- ---------------------------------------------------------------------------
grant select on public.achievements to anon, authenticated;
create policy "achievements_select_visible" on public.achievements for select to anon, authenticated
  using (
    (status = 'approved' and visibility = 'public'
      and exists (select 1 from public.profile_settings s where s.user_id = achievements.user_id and s.is_public))
    or auth.uid() = user_id
    or public.is_staff()
  );

grant select on public.achievement_skills to anon, authenticated;
create policy "achievement_skills_select" on public.achievement_skills for select to anon, authenticated
  using (exists (select 1 from public.achievements a where a.id = achievement_skills.achievement_id));

-- Evidence: PRIVATE. Only the owner or staff. Never exposed to anon.
grant select on public.achievement_evidence to authenticated;
create policy "evidence_select_owner_or_staff" on public.achievement_evidence for select to authenticated
  using (auth.uid() = user_id or public.is_staff());

-- Reviews: owner sees AI feedback on own achievements; staff sees everything.
grant select on public.achievement_reviews to authenticated;
create policy "reviews_select_owner_or_staff" on public.achievement_reviews for select to authenticated
  using (
    public.is_staff()
    or exists (select 1 from public.achievements a where a.id = achievement_reviews.achievement_id and a.user_id = auth.uid())
  );

-- XP ledger: read-only to the owner and staff. No client writes at all.
grant select on public.xp_ledger to authenticated;
create policy "ledger_select_own_or_staff" on public.xp_ledger for select to authenticated
  using (auth.uid() = user_id or public.is_staff());

-- Skills: public read (progress is part of the public profile)
grant select on public.user_skills to anon, authenticated;
create policy "user_skills_select_public" on public.user_skills for select to anon, authenticated
  using (
    exists (select 1 from public.profile_settings s where s.user_id = user_skills.user_id and s.is_public and s.show_skills)
    or auth.uid() = user_id
    or public.is_staff()
  );

-- Missions: owner only
grant select on public.user_missions to authenticated;
create policy "user_missions_select_own" on public.user_missions for select to authenticated
  using (auth.uid() = user_id or public.is_staff());

-- ---------------------------------------------------------------------------
-- Social
-- ---------------------------------------------------------------------------
grant select on public.follows to anon, authenticated;
grant insert, delete on public.follows to authenticated;
create policy "follows_select_all" on public.follows for select to anon, authenticated using (true);
create policy "follows_insert_own" on public.follows for insert to authenticated with check (auth.uid() = follower_id);
create policy "follows_delete_own" on public.follows for delete to authenticated using (auth.uid() = follower_id);

grant select, insert, delete on public.blocks to authenticated;
create policy "blocks_select_own" on public.blocks for select to authenticated using (auth.uid() = blocker_id or auth.uid() = blocked_id);
create policy "blocks_insert_own" on public.blocks for insert to authenticated with check (auth.uid() = blocker_id);
create policy "blocks_delete_own" on public.blocks for delete to authenticated using (auth.uid() = blocker_id);

grant select on public.reactions to anon, authenticated;
grant insert, delete on public.reactions to authenticated;
create policy "reactions_select_all" on public.reactions for select to anon, authenticated using (true);
create policy "reactions_insert_own" on public.reactions for insert to authenticated with check (auth.uid() = user_id);
create policy "reactions_delete_own" on public.reactions for delete to authenticated using (auth.uid() = user_id);

grant select on public.comments to anon, authenticated;
grant insert on public.comments to authenticated;
grant delete on public.comments to authenticated;
create policy "comments_select_visible" on public.comments for select to anon, authenticated
  using (status = 'visible' or auth.uid() = user_id or public.is_staff());
create policy "comments_insert_own" on public.comments for insert to authenticated with check (auth.uid() = user_id);
create policy "comments_delete_own" on public.comments for delete to authenticated using (auth.uid() = user_id or public.is_moderator());

-- Notifications: owner only
grant select, update (read_at) on public.notifications to authenticated;
create policy "notifications_select_own" on public.notifications for select to authenticated using (auth.uid() = user_id);
create policy "notifications_update_own" on public.notifications for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Reports: reporter can create and see own; staff see all.
grant select, insert on public.reports to authenticated;
create policy "reports_select_own_or_staff" on public.reports for select to authenticated using (auth.uid() = reporter_id or public.is_moderator());
create policy "reports_insert_own" on public.reports for insert to authenticated with check (auth.uid() = reporter_id);

-- Audit + snapshots: staff only, read only.
grant select on public.audit_logs to authenticated;
create policy "audit_select_admin" on public.audit_logs for select to authenticated using (public.is_admin());
grant select on public.leaderboard_snapshots to authenticated;
create policy "snapshots_select_staff" on public.leaderboard_snapshots for select to authenticated using (public.is_staff());

-- ---------------------------------------------------------------------------
-- Public figures: public read; claims by owner; staff review through API
-- ---------------------------------------------------------------------------
grant select on public.public_figures, public.public_figure_sources to anon, authenticated;
create policy "figures_select_all" on public.public_figures for select to anon, authenticated using (true);
create policy "figure_sources_select_all" on public.public_figure_sources for select to anon, authenticated using (true);

grant select, insert on public.public_figure_claims to authenticated;
create policy "claims_select_own_or_staff" on public.public_figure_claims for select to authenticated using (auth.uid() = user_id or public.is_admin());
create policy "claims_insert_own" on public.public_figure_claims for insert to authenticated with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Storage: private evidence bucket, public avatar bucket
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('achievement-evidence', 'achievement-evidence', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
  ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- No client read or write policies on achievement-evidence: access only
-- happens through server-issued short-lived signed URLs.
drop policy if exists "evidence_objects_deny_clients" on storage.objects;
create policy "evidence_objects_deny_clients" on storage.objects for all to anon, authenticated
  using (bucket_id <> 'achievement-evidence')
  with check (bucket_id <> 'achievement-evidence');

-- Avatars: anyone can view, only the owner can write inside their own folder.
drop policy if exists "avatars_public_read" on storage.objects;
create policy "avatars_public_read" on storage.objects for select to anon, authenticated
  using (bucket_id = 'avatars');
drop policy if exists "avatars_owner_write" on storage.objects;
create policy "avatars_owner_write" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
