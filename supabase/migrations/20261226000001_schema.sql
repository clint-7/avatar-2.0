-- Project Ascend — core schema
-- Run with `supabase db push` or paste into the Supabase SQL editor in order.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Profiles & settings
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  display_name text not null default 'New Achiever',
  bio text not null default '',
  avatar_url text,
  country text,
  region text,
  level integer not null default 1 check (level between 1 and 100),
  total_xp integer not null default 0 check (total_xp >= 0),
  verified_xp integer not null default 0 check (verified_xp >= 0),
  role text not null default 'user' check (role in ('user', 'reviewer', 'moderator', 'admin')),
  onboarded boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint username_format check (username ~ '^[a-z0-9_]{3,24}$')
);

create index if not exists profiles_verified_xp_idx on public.profiles (verified_xp desc);
create index if not exists profiles_country_idx on public.profiles (country);
create index if not exists profiles_region_idx on public.profiles (region);

create table if not exists public.profile_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  is_public boolean not null default true,
  show_country boolean not null default true,
  show_region boolean not null default true,
  show_skills boolean not null default true,
  show_achievements boolean not null default true,
  allow_follows boolean not null default true,
  allow_comments boolean not null default true,
  email_notifications boolean not null default true,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Catalog
-- ---------------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  icon text not null default 'Sparkles',
  accent text not null default '#8b5cf6',
  sort_order integer not null default 0
);

create table if not exists public.achievement_types (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete cascade,
  slug text not null unique,
  name text not null,
  base_xp integer not null check (base_xp >= 0 and base_xp <= 20000),
  active boolean not null default true
);

create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  icon text not null default 'Sparkles'
);

create table if not exists public.level_thresholds (
  level integer primary key check (level between 1 and 100),
  xp_required bigint not null check (xp_required >= 0)
);

create table if not exists public.missions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null,
  cadence text not null check (cadence in ('daily', 'weekly')),
  xp_reward integer not null check (xp_reward between 0 and 500),
  skill_id uuid references public.skills(id) on delete set null,
  sort_order integer not null default 0,
  active boolean not null default true
);

-- ---------------------------------------------------------------------------
-- Achievements & evidence
-- ---------------------------------------------------------------------------
create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 5 and 120),
  category_id uuid not null references public.categories(id),
  achievement_type_id uuid not null references public.achievement_types(id),
  description text not null check (char_length(description) between 30 and 3000),
  completed_on date not null,
  external_url text,
  status text not null default 'submitted'
    check (status in ('submitted', 'under_review', 'approved', 'rejected', 'more_evidence', 'withdrawn')),
  visibility text not null default 'public' check (visibility in ('public', 'private')),
  fingerprint text not null,
  score_difficulty integer check (score_difficulty between 0 and 100),
  score_impact integer check (score_impact between 0 and 100),
  score_consistency integer check (score_consistency between 0 and 100),
  score_originality integer check (score_originality between 0 and 100),
  score_evidence integer check (score_evidence between 0 and 100),
  score_total numeric(5,2) check (score_total between 0 and 100),
  awarded_xp integer check (awarded_xp >= 0),
  xp_awarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One active submission per user + fingerprint. Rejected/withdrawn can be resubmitted.
create unique index if not exists achievements_active_fingerprint_idx
  on public.achievements (user_id, fingerprint)
  where status not in ('rejected', 'withdrawn');
create index if not exists achievements_user_idx on public.achievements (user_id, created_at desc);
create index if not exists achievements_status_idx on public.achievements (status, created_at);
create index if not exists achievements_category_idx on public.achievements (category_id);

create table if not exists public.achievement_skills (
  achievement_id uuid not null references public.achievements(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete cascade,
  primary key (achievement_id, skill_id)
);

create table if not exists public.achievement_evidence (
  id uuid primary key default gen_random_uuid(),
  achievement_id uuid not null references public.achievements(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('document', 'link')),
  file_name text not null,
  mime_type text,
  size_bytes integer check (size_bytes is null or size_bytes between 1 and 10485760),
  storage_path text,
  url text,
  sha256 text,
  created_at timestamptz not null default now(),
  constraint evidence_kind_fields check (
    (kind = 'document' and storage_path is not null) or (kind = 'link' and url is not null)
  )
);

create index if not exists achievement_evidence_achievement_idx on public.achievement_evidence (achievement_id);
create index if not exists achievement_evidence_user_idx on public.achievement_evidence (user_id);

create table if not exists public.achievement_reviews (
  id uuid primary key default gen_random_uuid(),
  achievement_id uuid not null references public.achievements(id) on delete cascade,
  reviewer_id uuid references public.profiles(id) on delete set null,
  kind text not null check (kind in ('ai', 'human')),
  decision text not null check (decision in ('recommend', 'approve', 'reject', 'request_evidence', 'comment')),
  difficulty integer check (difficulty between 0 and 100),
  impact integer check (impact between 0 and 100),
  consistency integer check (consistency between 0 and 100),
  originality integer check (originality between 0 and 100),
  evidence_quality integer check (evidence_quality between 0 and 100),
  confidence numeric(4,3) check (confidence between 0 and 1),
  notes text not null default '',
  missing_evidence text[] not null default '{}',
  fraud_flags text[] not null default '{}',
  engine text,
  created_at timestamptz not null default now(),
  constraint human_review_needs_reviewer check (kind = 'ai' or reviewer_id is not null)
);

create index if not exists achievement_reviews_achievement_idx on public.achievement_reviews (achievement_id, created_at);

-- ---------------------------------------------------------------------------
-- XP ledger (immutable, append-only)
-- ---------------------------------------------------------------------------
create table if not exists public.xp_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount integer not null,
  kind text not null check (kind in ('achievement', 'mission', 'admin_adjustment')),
  verified boolean not null default false,
  source_id uuid,
  idempotency_key text not null unique,
  description text not null,
  category_id uuid references public.categories(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists xp_ledger_user_idx on public.xp_ledger (user_id, created_at desc);
create index if not exists xp_ledger_category_idx on public.xp_ledger (category_id);
create index if not exists xp_ledger_created_idx on public.xp_ledger (created_at desc);

-- Ledger rows are immutable once written.
create or replace function public.xp_ledger_immutable()
returns trigger language plpgsql as $$
begin
  raise exception 'xp_ledger is append-only; entries cannot be changed or deleted';
end;
$$;

drop trigger if exists xp_ledger_no_update on public.xp_ledger;
create trigger xp_ledger_no_update before update or delete on public.xp_ledger
  for each row execute function public.xp_ledger_immutable();

create table if not exists public.user_skills (
  user_id uuid not null references public.profiles(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete cascade,
  xp integer not null default 0 check (xp >= 0),
  level integer not null default 1 check (level between 1 and 20),
  updated_at timestamptz not null default now(),
  primary key (user_id, skill_id)
);

create table if not exists public.user_missions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  mission_id uuid not null references public.missions(id) on delete cascade,
  period_key text not null,
  note text not null check (char_length(note) between 20 and 600),
  proof_url text,
  status text not null default 'validated' check (status in ('completed', 'validated', 'rejected')),
  xp_awarded integer not null default 0 check (xp_awarded >= 0),
  completed_at timestamptz not null default now(),
  unique (user_id, mission_id, period_key)
);

-- ---------------------------------------------------------------------------
-- Social
-- ---------------------------------------------------------------------------
create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create index if not exists follows_following_idx on public.follows (following_id);

create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table if not exists public.reactions (
  user_id uuid not null references public.profiles(id) on delete cascade,
  achievement_id uuid not null references public.achievements(id) on delete cascade,
  type text not null check (type in ('clap', 'fire', 'inspired', 'respect')),
  created_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

create index if not exists reactions_achievement_idx on public.reactions (achievement_id);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  achievement_id uuid not null references public.achievements(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 600),
  status text not null default 'visible' check (status in ('visible', 'hidden', 'removed')),
  created_at timestamptz not null default now()
);

create index if not exists comments_achievement_idx on public.comments (achievement_id, created_at);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  title text not null,
  body text not null default '',
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('achievement', 'comment', 'profile', 'user')),
  target_id uuid not null,
  reason text not null check (reason in ('spam', 'harassment', 'fraud', 'fake_evidence', 'impersonation', 'inappropriate', 'other')),
  details text not null default '',
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolution_note text,
  resolved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists reports_open_unique_idx
  on public.reports (reporter_id, target_type, target_id) where status = 'open';
create index if not exists reports_status_idx on public.reports (status, created_at desc);

create table if not exists public.leaderboard_snapshots (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('leaderboard', 'level_up')),
  scope text not null,
  key text not null,
  user_id uuid references public.profiles(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);

-- ---------------------------------------------------------------------------
-- Public figures
-- ---------------------------------------------------------------------------
create table if not exists public.public_figures (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  full_name text not null,
  headline text not null,
  bio text not null default '',
  country text,
  field text,
  image_url text,
  skills jsonb not null default '[]'::jsonb,
  timeline jsonb not null default '[]'::jsonb,
  achievements jsonb not null default '[]'::jsonb,
  estimated_xp integer not null default 0,
  estimated_level integer not null default 1,
  estimated_score_note text not null default 'Estimated Ascend score based on public reporting. Not self-reported.',
  status text not null default 'unclaimed' check (status in ('unclaimed', 'claimed', 'verified')),
  claimed_by uuid references public.profiles(id) on delete set null,
  claim_status text not null default 'none' check (claim_status in ('none', 'pending', 'approved', 'rejected')),
  claim_note text,
  identity_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.public_figure_sources (
  id uuid primary key default gen_random_uuid(),
  figure_id uuid not null references public.public_figures(id) on delete cascade,
  title text not null,
  url text not null,
  publisher text not null default '',
  accessed_on date not null default current_date
);

create table if not exists public.public_figure_claims (
  id uuid primary key default gen_random_uuid(),
  figure_id uuid not null references public.public_figures(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  claim_note text not null,
  official_url text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['profiles', 'profile_settings', 'achievements', 'reports', 'public_figures', 'public_figure_claims']
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- New auth user -> profile + settings
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    'user_' || substr(replace(new.id::text, '-', ''), 1, 12),
    coalesce(nullif(new.raw_user_meta_data->>'display_name', ''), split_part(new.email, '@', 1), 'New Achiever')
  )
  on conflict (id) do nothing;

  insert into public.profile_settings (user_id) values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
