# Testing guide

## Automated checks

```bash
cd ascend
npm run typecheck      # TypeScript, no emit
npm test               # Vitest: XP, evidence, validation, store logic
npm run build          # Production build (Next.js, includes type checking)
```

### Smoke test against a running server

The smoke test needs a running server and local mode (it reads `.data/db.json` for an achievement type
and uses the seeded reviewer account).

```bash
# terminal 1
cd ascend
npm run build
npx next start -H 127.0.0.1 -p 3100

# terminal 2
cd ascend
SMOKE_BASE_URL=http://127.0.0.1:3100 npm run smoke
```

It creates two throwaway accounts, submits an achievement, uploads a valid PDF and a fake PNG, tries
forbidden actions (self-review, guest evidence download, other-user evidence download), approves the
achievement as the demo reviewer, checks the XP formula and idempotency, public visibility, the
leaderboard, and mission rules. Exit code is 0 only when every check passes.

> Run `npm run seed:local` and restart the server to remove the smoke-test accounts and other local
> test data.

## What the automated tests cover

| File | Covers |
| ---- | ------ |
| `tests/xp.test.ts` | Weights sum to 1; weighted score formula and clamping; `XP = baseXP * Score / 100`; 100 levels; exact anchor values; geometric interpolation; strict monotonicity; level boundaries; progress; custom anchors; skill curve and cap |
| `tests/evidence.test.ts` | Magic-byte detection; allowed PDF/JPG/PNG/WebP; rejection of HTML, executables, archives, dangerous extensions; declared-MIME mismatch; empty and oversized files; avatar rules; random storage paths; http(s)-only links |
| `tests/validation.test.ts` | Email normalisation; password strength; username rules and reserved names; onboarding; achievement payload rules (lengths, dates, link schemes, limits); review scores; mission notes; reports; XP adjustment bounds |
| `tests/store.test.ts` | `BaseStore` on an in-memory adapter: new users start at level 1 / 0 XP; unique usernames; onboarding once; duplicate achievement fingerprint blocked and resubmission after rejection; withdraw rules; self-approval and non-reviewer review blocked; exact XP award, skill XP, ledger entry, level-up detection, double-approval and duplicate ledger key idempotency; base XP read from the type table; rejection / evidence request award no XP; evidence requeues; evidence privacy (owner/staff only); private profiles; privacy toggles; leaderboard ranking, filters, verified-only scoring, mission XP exclusion, privacy and block handling; mission gating, duplicate period, daily cap; follow/block; reactions; comments; reports and moderation; role changes; admin adjustments; export and account deletion |

Not covered by automated tests: Supabase SQL migrations, RLS policies, storage policies, Google OAuth,
real email delivery and visual layout. Check these manually as listed below.

## Manual checklist (local mode)

1. Open `/`, `/leaderboard`, `/discover`, `/famous`, `/famous/elon-musk` and `/@maya_chen` as a guest.
2. Open `/dashboard` as a guest; it must redirect to `/login?next=/dashboard`.
3. Register a new account, complete onboarding (level 1, 0 XP on the dashboard).
4. Submit an achievement without evidence. Check that it moves to the review queue and that XP is 0.
5. Upload a PDF certificate, then try uploading a `.exe` renamed to `.png`; it must be rejected.
6. Log in as `reviewer@ascend.demo`; open `/admin/review`, review the submission, approve it with scores.
7. Log back in as the member; check the level-up overlay, XP total, ledger row, skill progress and
   notification. Approve the same achievement again as the reviewer; XP must not increase.
8. Open `/achievements/[id]` as a guest: the page loads, the evidence list is empty, and
   `/api/evidence/[id]` returns 401.
9. Log in as `admin@ascend.demo`; open `/admin`, try adjusting XP, changing a role, resolving a report,
   editing an achievement type base XP and the threshold anchors.
10. Complete a daily mission; check that XP is added to the total but not to verified XP, and that the
    same mission cannot be completed twice in one period.
11. Export data in `/settings`; then delete the account and check that it is removed from leaderboards.

## Manual checklist (Supabase mode)

1. Apply the three migrations and both seeds; re-run `supabase/seed.sql` to confirm it is idempotent.
2. Confirm RLS is enabled: `select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace;`
3. Confirm the evidence bucket is private: `select id, public from storage.buckets;`
4. Call `select public.award_xp(...)` twice with the same idempotency key; the second call must not add XP.
5. Register with email (and confirm the email if enabled), complete onboarding.
6. Upload evidence; check that the object is stored under `<user_id>/<achievement_id>/...` and that a
   guest cannot read it through the API or through a public URL.
7. Test password reset and (if configured) Google login.
8. Promote an admin, then approve an achievement as a reviewer and check the ledger row.

## Known limitations

- Supabase mode was implemented against the SQL in `supabase/migrations` but was **not executed**
  against a live Supabase project during development (no credentials were available). Run the
  Supabase checklist above before relying on it in production.
- `next/font/google` failed in the build environment, so fonts (Inter, Sora) load through a `<link>`
  tag at runtime with system fallbacks. No visual difference when the fonts CDN is reachable.
- Rate limits are in-memory per instance.
- The heuristic AI rubric is deliberately conservative and is not a substitute for human review.
