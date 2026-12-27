# Project Ascend

Project Ascend is a full-stack Next.js application for real-life achievements.
Users document accomplishments, upload private evidence, get scored by a human reviewer, and earn
verified XP, levels and skill progress. Your actions earn XP. Your accomplishments build your identity.

Built with Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, shadcn-style UI components,
Framer Motion, Recharts, Lucide icons and Supabase (Postgres, Auth, Storage). When Supabase keys are
missing, the app runs in **local development mode** with a private JSON store in `./.data`.

---

## Quick start (local mode, no Supabase needed)

```bash
cd ascend
npm install
cp .env.example .env.local     # optional for local mode
npm run dev                    # http://127.0.0.1:3000
```

On the first request the local store is created at `.data/db.json` and seeded with clearly labeled demo
data: display names end in `(demo)`, emails use `@ascend.demo`, and every demo achievement has
`is_demo = true`. Evidence files go to `.data/evidence/` and avatars to `.data/avatars/`.

### Demo accounts (local mode only)

| Role     | Email                 | Password           | Username          |
| -------- | --------------------- | ------------------ | ----------------- |
| Admin    | admin@ascend.demo     | `AscendAdmin#2026` | `ascend_admin`    |
| Reviewer | reviewer@ascend.demo  | `AscendReview#2026`| `ascend_reviewer` |
| Member   | demo@ascend.demo      | `AscendDemo#2026`  | `maya_chen`       |

Other demo members (for example `dev_arjun`, `lina_designs`, `coach_ravi`, `sofia_writes`,
`omar_builds`, `grace_finance`, `kenji_sprints`) use the password `AscendDemo#2026`.

To reset the local database, run `npm run seed:local` and start the app again.

---

## Features

- **Cinematic landing page** with hero animation, XP formula, level track and feature sections.
- **Authentication**: email + password, optional Google OAuth (shown when Supabase is configured),
  forgot/reset password, change password, protected routes and onboarding.
- **Achievements**: submit with type, description, date, links and skills. A heuristic rubric (or an
  optional OpenAI-compatible model) pre-screens submissions. Duplicate detection uses a fingerprint of
  user + title + type + date. Users can withdraw pending submissions.
- **Evidence**: PDF, JPG, PNG and WebP only, up to 10 MB. Files are validated by magic bytes, not by
  extension or client MIME type. Evidence is always private: only the owner and staff (reviewer,
  moderator, admin) can view it through authenticated routes.
- **Review workflow**: queue (`submitted`, `under_review`, `more_evidence`), reviewer console with
  scoring sliders (difficulty, impact, consistency, originality, evidence quality), live XP estimate,
  approve / reject / request more evidence, reviewer notes, audit log.
- **XP engine**:
  - `Score = D*0.25 + I*0.25 + C*0.15 + O*0.20 + E*0.15` (each 0–100)
  - `XP = round(baseXP * Score / 100)`; `baseXP` comes from the database achievement type
  - Levels 1–100 with anchors (1,0), (2,100), (3,250), (5,750), (10,3000), (20,12000), (30,30000),
    (50,100000), (75,250000), (100,500000); intermediate levels are geometrically interpolated
  - Immutable ledger (`xp_ledger`), idempotency keys (`achievement:<id>`, `mission:<mission>:<user>:<period>`),
    no self-approval, no double awards, no client-side XP
  - Verified XP = approved achievements + admin adjustments. Mission XP is unverified and is only
    granted to accounts that already have verified XP
- **Skills**: 10 skills, each grows from approved achievements and linked skills (level curve capped at 20).
- **Progress and social**: dashboard with charts, skill tree, daily/weekly missions with caps,
  follow/block, reactions, comments, reports, notifications with unread badge.
- **Leaderboards**: global, country, region, category, weekly, monthly and rising. Only verified XP counts.
  Private profiles, non-onboarded users and blocked users are excluded.
- **Discover** and **compare** (radar chart of two members).
- **Famous directory**: curated public figures with sources and a clear disclaimer. Claims are reviewed
  by admins; no achievements are attributed to a figure without an approved claim.
- **Admin dashboard**: stats, review queue, users and roles, XP adjustments, reports, figure claims,
  achievement types and base XP, level threshold anchors, leaderboard snapshot, audit log.
- **Settings**: profile, privacy (public profile, country, region, skills, achievements, follow/comment
  permissions), password, data export (JSON) and account deletion.

## Routes

| Area | Paths |
| ---- | ----- |
| Public | `/`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/leaderboard`, `/discover`, `/famous`, `/famous/[slug]`, `/@username` (rewritten to `/u/username`), `/compare`, `/achievements/[id]` |
| Signed in | `/onboarding`, `/dashboard`, `/achievements`, `/achievements/new`, `/skills`, `/missions`, `/notifications`, `/settings`, `/friends`, `/admin`, `/admin/review`, `/admin/review/[id]` |
| API | `/api/*` (auth, profile, achievements, evidence, feed, leaderboard, discover, famous, missions, notifications, reports, account, admin) |

Guest access to `/achievements/[id]` shows approved public achievements only. Pending achievements,
private profiles and all evidence require the owner or staff.

## Project structure

```
ascend/
  src/app/            App Router pages, route groups (app)/(auth)/(public), API routes
  src/components/     UI primitives, layout, feature components, charts
  src/lib/            xp, evidence, validation, auth, data layer (BaseStore + adapters), storage, ai
  src/middleware.ts   Session refresh, /@username rewrite, protected-route guard
  supabase/           migrations (schema, functions, RLS) and seed SQL
  tests/              Vitest unit and store tests
  scripts/            seed-local.mjs, smoke.mjs, export-figure-seed.ts
  .env.example        Environment template
```

See [DEPLOYMENT.md](./DEPLOYMENT.md) for Supabase setup, storage buckets, OAuth and Vercel deployment,
and [TESTING.md](./TESTING.md) for test commands and the manual checklist.

## Environment variables

| Variable | Purpose |
| -------- | ------- |
| `NEXT_PUBLIC_APP_URL` | Public base URL of the app |
| `APP_SESSION_SECRET` | Local-mode session secret |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase project (enables Supabase mode) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key for storage and privileged writes. Never expose it |
| `SUPABASE_EVIDENCE_BUCKET`, `SUPABASE_AVATAR_BUCKET` | Bucket names (defaults: `achievement-evidence`, `avatars`) |
| `AI_API_BASE_URL`, `AI_API_KEY`, `AI_MODEL` | Optional OpenAI-compatible triage model |
| `ASCEND_LOCAL_SEED` | `false` disables demo seeding in local mode |
| `ASCEND_ADMIN_EMAILS` | Comma-separated emails promoted to admin on first login |

## Security notes

- Evidence is never on a public URL. Downloads go through `/api/evidence/[id]`, which checks the
  session and the owner/staff rule.
- Service-role keys and all Supabase admin clients are server-only.
- RLS is enabled on every table; storage bucket for evidence is private.
- All API input is validated with Zod. External links must be `http(s)`.
- Rate limits are in-memory per server instance (see DEPLOYMENT.md for multi-instance notes).
