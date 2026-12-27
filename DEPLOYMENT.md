# Deployment guide

Ascend has two storage modes:

1. **Local mode** (default when Supabase variables are missing): JSON store in `./.data`. For
   development, tests and demos only. Do not use it in production.
2. **Supabase mode** (when `NEXT_PUBLIC_SUPABASE_URL` and the keys are set): Postgres, Auth and
   Storage with row-level security, RPC `award_xp`, and signed access to private evidence.

## 1. Create the Supabase project

1. Create a project at https://supabase.com.
2. Copy from **Project Settings → API**:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` public key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (server only)
3. Set the same variables in `.env.local` (and in your hosting provider).

## 2. Apply migrations

Run the SQL files in order with the Supabase CLI or the SQL editor:

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

Or paste each file in `supabase/migrations/` into the SQL editor, in this order:

1. `20261226000001_schema.sql` — tables, indexes, triggers, immutable `xp_ledger`
2. `20261226000002_functions.sql` — `level_for_xp`, `skill_level_for_xp`, `award_xp`, role helpers
3. `20261226000003_rls.sql` — enable RLS on all tables, policies, private storage bucket and policies

Then seed the catalog:

4. `supabase/seed.sql` — categories, achievement types, skills, missions, level thresholds 1–100
5. `supabase/seed_public_figures.sql` — the six public figures with sources (generated from
   `src/lib/catalog.ts` by `scripts/export-figure-seed.ts`)

All seed files use `on conflict` and are safe to run more than once.

The RLS migration creates a **private** storage bucket named `achievement-evidence` (10 MB limit;
PDF, JPEG, PNG, WebP) and storage policies that only allow a user to access objects under their own
`<user_id>/` prefix. Avatar files use the `avatars` bucket; create it as public if you enable custom
avatar uploads in Supabase mode.

## 3. Auth configuration

In **Authentication → URL Configuration**:

- Site URL: `https://your-domain.example`
- Redirect URLs: `https://your-domain.example/auth/callback`, `http://127.0.0.1:3000/auth/callback`
- Email confirmation: turn on if you want new accounts to confirm their email. The callback route
  exchanges the code and sends the user to `/onboarding`.

### Google OAuth (optional)

1. In Google Cloud Console create an OAuth 2.0 Client ID (Web application).
2. Authorized redirect URI: `https://<your-project-ref>.supabase.co/auth/v1/callback`.
3. In Supabase **Authentication → Providers → Google**, enable it and paste the client ID and secret.
4. The "Continue with Google" button shows on the login and register pages when Supabase is configured.
   It redirects through `/auth/callback?next=/onboarding`.

## 4. First admin user

Every new account starts with role `user`. Create your account in the app, then promote it in the
Supabase SQL editor:

```sql
update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'you@example.com');
```

Reviewers and moderators can then be assigned from **Admin → Users**, or with the same SQL using
`'reviewer'` / `'moderator'`.

Alternative: set `ASCEND_ADMIN_EMAILS=you@example.com` in the environment. On first login that email is
promoted to admin (both modes).

## 5. Deploy (for example Vercel)

1. Import the repository and set the project root to `ascend/`.
2. Framework preset: Next.js. Build command `npm run build`, start command `npm start`.
3. Add the environment variables from `.env.example` (never commit real values).
4. Set `NEXT_PUBLIC_APP_URL` to the production URL and add its `/auth/callback` to Supabase redirect URLs.
5. Deploy and register a test account end to end.

For other hosts use any Node.js 20+ runtime that can run `next build` and `next start`.

## 6. Production checklist

- [ ] Supabase variables set; `GET /api/auth/session` reports `mode: "supabase"`
- [ ] Migrations applied, including RLS and the private evidence bucket
- [ ] Catalog and public figure seeds applied
- [ ] At least one admin promoted
- [ ] Google OAuth redirect URLs configured (if used)
- [ ] `SUPABASE_SERVICE_ROLE_KEY` is present only on the server, never as `NEXT_PUBLIC_*`
- [ ] Local `.data` directory does not exist in the deployment

## Notes and limits

- **Rate limiting** is fixed-window and in-memory per server instance, keyed by user or by
  `x-forwarded-for`. Behind a proxy (Vercel, nginx) this works per instance; for multiple instances
  replace `src/lib/rate-limit.ts` with a shared store (for example Upstash Redis or a Postgres table).
- **AI triage** is optional. Without `AI_API_KEY` the built-in heuristic rubric runs and is labeled as
  such. With an OpenAI-compatible endpoint set `AI_API_BASE_URL`, `AI_API_KEY`, `AI_MODEL`.
  AI output is advisory only; XP is never awarded automatically.
- **Local mode** returns a development password-reset link in the API response (no email sender). In
  Supabase mode, reset emails are sent by Supabase.
- **Leaderboard snapshots** can be created from the admin dashboard or via
  `POST /api/admin/leaderboard/snapshot`.
