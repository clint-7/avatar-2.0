import Link from "next/link";
import { ArrowRight, CheckCircle2, ChevronRight, Lock, Scale, ShieldCheck, Sparkles, Trophy, Users } from "lucide-react";
import { LandingHero } from "@/components/landing/hero";
import { Icon } from "@/components/icon";
import { Logo } from "@/components/logo";
import { SiteHeader } from "@/components/nav/site-header";
import { UserAvatar } from "@/components/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { formatNumber } from "@/lib/utils";
import { LEVEL_ANCHORS, XP_WEIGHTS } from "@/lib/xp";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const auth = await getAuth();
  const store = await getStore();
  const [catalog, stats, globalBoard, figures, feed] = await Promise.all([
    store.getCatalog(),
    store.getAdminStats(),
    store.getLeaderboard({ scope: "global", limit: 5 }),
    store.listPublicFigures(),
    store.listPublicFeed({ limit: 3 }),
  ]);

  const headerUser = auth
    ? {
        username: auth.profile.username,
        displayName: auth.profile.display_name,
        avatarUrl: auth.profile.avatar_url,
        level: auth.profile.level,
        role: auth.profile.role,
      }
    : null;

  return (
    <div className="min-h-screen">
      <SiteHeader user={headerUser} />
      <LandingHero signedIn={Boolean(auth)} />

      {/* Stats strip */}
      <section className="border-y border-white/[0.05] bg-white/[0.015]">
        <div className="container grid grid-cols-2 gap-6 py-8 sm:grid-cols-4">
          {[
            { label: "Verified achievements", value: stats.approved },
            { label: "Verified XP awarded", value: stats.verifiedXpTotal },
            { label: "Achievers on the board", value: stats.totalUsers },
            { label: "Categories to master", value: catalog.categories.length },
          ].map((s) => (
            <div key={s.label}>
              <p className="font-display text-2xl font-bold text-white sm:text-3xl">{formatNumber(s.value)}</p>
              <p className="mt-1 text-xs text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="container py-20">
        <div className="max-w-2xl">
          <p className="eyebrow">How Ascend works</p>
          <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">Proof in. Review. Then XP.</h2>
          <p className="mt-4 text-muted-foreground">
            Ascend is built around one rule: XP comes from real accomplishments that a reviewer approves. No purchases, no
            browser-side tricks, no repeated rewards.
          </p>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {[
            { step: "01", title: "Document it", text: "Add the achievement, the date, a clear description and supporting evidence. Evidence files stay private." },
            { step: "02", title: "Assessment", text: "An AI-assisted pre-assessment scores difficulty, impact, consistency, originality and evidence quality." },
            { step: "03", title: "Human review", text: "A reviewer inspects the evidence and approves, rejects or asks for more. Only approval awards XP." },
            { step: "04", title: "Level up", text: "XP lands in an immutable ledger. Your level, skills and leaderboard position update together." },
          ].map((s) => (
            <div key={s.step} className="surface relative overflow-hidden p-6">
              <span className="font-display text-4xl font-bold text-violetx-500/25">{s.step}</span>
              <h3 className="mt-3 font-display text-lg font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Categories */}
      <section className="container pb-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Eight domains</p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight">One profile for your whole life</h2>
          </div>
          <Button asChild variant="secondary">
            <Link href="/register">
              Create your profile <ArrowRight />
            </Link>
          </Button>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {catalog.categories.map((c) => (
            <div key={c.id} className="surface surface-hover p-5" style={{ boxShadow: `0 24px 60px -44px ${c.accent}` }}>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ backgroundColor: `${c.accent}1f`, color: c.accent }}>
                <Icon name={c.icon} className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-display text-base font-semibold">{c.name}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{c.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* XP engine */}
      <section className="container pb-20">
        <div className="surface overflow-hidden">
          <div className="grid gap-0 lg:grid-cols-2">
            <div className="p-7 sm:p-10">
              <p className="eyebrow">Transparent XP engine</p>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight">Every point has a reason</h2>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                Each approved achievement is scored from 0 to 100 on five dimensions, then multiplied by the category base XP.
                Administrators can tune base values, and every award is written to an append-only ledger with an idempotency key.
              </p>
              <div className="mt-7 space-y-4">
                {(Object.entries(XP_WEIGHTS) as [string, number][]).map(([key, weight]) => (
                  <div key={key}>
                    <div className="flex justify-between text-xs">
                      <span className="capitalize text-foreground/90">{key}</span>
                      <span className="font-semibold text-violetx-200">{Math.round(weight * 100)}%</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                      <div className="h-full rounded-full bg-gradient-to-r from-violetx-500 to-indigo-400" style={{ width: `${weight * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="border-t border-white/[0.06] bg-white/[0.02] p-7 sm:p-10 lg:border-l lg:border-t-0">
              <div className="rounded-2xl border border-white/[0.07] bg-surface-900 p-5 font-mono text-xs leading-6 text-violetx-100/90">
                <span className="text-muted-foreground">{"//"} score = weighted sum of five dimensions</span>
                <br />
                score = D×0.25 + I×0.25 + C×0.15 + O×0.20 + E×0.15
                <br />
                xp = round(baseXP × score / 100)
              </div>
              <div className="mt-6 space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Base XP examples</p>
                {[
                  ["Professional certification", 250],
                  ["Complete a 5K event", 150],
                  ["Launch a business", 500],
                  ["Build a functional application", 300],
                  ["Degree completion", 1, 1000],
                ].map(([name, xp]) => (
                  <div key={name as string} className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5 text-sm">
                    <span className="text-foreground/90">{name}</span>
                    <span className="font-semibold text-violetx-200">{xp} base XP</span>
                  </div>
                ))}
              </div>
              <div className="mt-6 grid grid-cols-2 gap-2 text-[11px] text-muted-foreground sm:grid-cols-3">
                {LEVEL_ANCHORS.filter(([l]) => [1, 5, 10, 25, 50, 100].includes(l)).map(([level, xp]) => (
                  <div key={level} className="rounded-lg border border-white/[0.06] px-2.5 py-1.5">
                    Lv {level}: {formatNumber(xp)} XP
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Leaderboard + feed preview */}
      <section className="container grid gap-6 pb-20 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="surface p-6 sm:p-7">
          <div className="flex items-center justify-between">
            <div>
              <p className="eyebrow">Global leaderboard</p>
              <h2 className="mt-2 font-display text-xl font-semibold">Verified XP only</h2>
            </div>
            <Trophy className="h-5 w-5 text-amber-300" />
          </div>
          <div className="mt-5 space-y-2">
            {globalBoard.length === 0 ? (
              <p className="text-sm text-muted-foreground">No verified achievers yet. Be the first.</p>
            ) : (
              globalBoard.map((row) => (
                <Link key={row.user_id} href={`/@${row.username}`} className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-white/[0.04]">
                  <span className="w-5 text-center font-display text-sm font-bold text-muted-foreground">{row.rank}</span>
                  <UserAvatar name={row.display_name} src={row.avatar_url} className="h-9 w-9" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{row.display_name}</div>
                    <div className="text-xs text-muted-foreground">
                      @{row.username} · Lv {row.level} {row.country ? `· ${row.country}` : ""}
                    </div>
                  </div>
                  <span className="text-sm font-semibold text-violetx-200">{formatNumber(row.verified_xp)}</span>
                </Link>
              ))
            )}
          </div>
          <Button asChild variant="secondary" className="mt-5 w-full">
            <Link href="/leaderboard">
              See the full leaderboard <ChevronRight />
            </Link>
          </Button>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="eyebrow">Latest verified achievements</p>
              <h2 className="mt-2 font-display text-xl font-semibold">Real people, real progress</h2>
            </div>
            <span className="hidden items-center gap-1.5 rounded-full border border-white/[0.07] px-3 py-1 text-[11px] text-muted-foreground sm:inline-flex">
              <Sparkles className="h-3 w-3 text-violetx-300" /> Demo profiles are labeled
            </span>
          </div>
          {feed.length === 0 ? (
            <p className="surface p-6 text-sm text-muted-foreground">No approved achievements yet.</p>
          ) : (
            feed.map((item) => (
              <Link key={item.achievement.id} href={`/achievements/${item.achievement.id}`} className="surface surface-hover block p-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <UserAvatar name={item.author.display_name} src={item.author.avatar_url} className="h-8 w-8" />
                    <div className="text-sm">
                      <span className="font-medium">{item.author.display_name}</span>
                      <span className="text-muted-foreground"> · Lv {item.author.level}</span>
                    </div>
                  </div>
                  <Badge variant="secondary" style={{ color: item.category?.accent }}>
                    {item.category?.name}
                  </Badge>
                </div>
                <h3 className="mt-3 font-display text-base font-semibold">{item.achievement.title}</h3>
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{item.achievement.description}</p>
                <p className="mt-3 text-xs font-semibold text-violetx-200">+{item.achievement.awarded_xp} XP</p>
              </Link>
            ))
          )}
        </div>
      </section>

      {/* Famous profiles */}
      <section className="container pb-20">
        <div className="surface overflow-hidden p-7 sm:p-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="eyebrow">Public figures</p>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight">Study the paths of people who reached the top</h2>
              <p className="mt-3 text-sm text-muted-foreground">
                Independently researched profiles with career timelines, public milestones and source references. Each shows an
                estimated Ascend score and is clearly labeled as unaffiliated unless claimed and verified.
              </p>
            </div>
            <Button asChild variant="secondary">
              <Link href="/famous">
                Browse all profiles <ArrowRight />
              </Link>
            </Button>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {figures.slice(0, 6).map((f) => (
              <Link key={f.id} href={`/famous/${f.slug}`} className="group rounded-2xl border border-white/[0.06] bg-white/[0.02] p-5 transition-colors hover:border-violetx-500/30 hover:bg-white/[0.04]">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-violetx-500/30 to-indigo-500/20 font-display text-base font-bold text-violetx-100">
                    {f.full_name.slice(0, 1)}
                  </div>
                  <Badge variant="secondary">Estimated · Lv {f.estimated_level}</Badge>
                </div>
                <h3 className="mt-4 font-display text-base font-semibold group-hover:text-violetx-200">{f.full_name}</h3>
                <p className="mt-1 text-xs text-muted-foreground">{f.headline}</p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {f.skills.slice(0, 3).map((s) => (
                    <span key={s.name} className="rounded-lg bg-white/[0.04] px-2 py-0.5 text-[11px] text-muted-foreground">
                      {s.name} {s.level}
                    </span>
                  ))}
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-white/[0.05] pt-3 text-[11px]">
                  <span className="text-muted-foreground">Not affiliated · Unclaimed</span>
                  <span className="font-semibold text-violetx-200">{formatNumber(f.estimated_xp)} est. XP</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Trust */}
      <section className="container pb-20">
        <div className="grid gap-5 md:grid-cols-3">
          {[
            { icon: Lock, title: "Evidence stays private", text: "Certificates and documents go to a private bucket. Only you and reviewers can open them, through short-lived signed links." },
            { icon: Scale, title: "Fair by design", text: "No self-approval. No purchasing XP. Duplicate submissions are blocked, and every award is idempotent and logged." },
            { icon: Users, title: "Built for people", text: "Follow achievers, react, comment, compare profiles and set missions that reward consistent real-world progress." },
          ].map((f) => (
            <div key={f.title} className="surface p-6">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violetx-500/12 text-violetx-300">
                <f.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-display text-lg font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="container pb-24">
        <div className="glow-ring relative overflow-hidden rounded-3xl border border-violetx-500/25 bg-gradient-to-br from-violetx-700/25 via-surface-900 to-surface-900 p-8 text-center sm:p-14">
          <div className="pointer-events-none absolute inset-0 grid-lines opacity-40" />
          <ShieldCheck className="mx-auto h-8 w-8 text-violetx-300" />
          <h2 className="mx-auto mt-5 max-w-2xl font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Start building your real-life character today
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm text-muted-foreground sm:text-base">
            Every registered user starts at level 1 with 0 XP. Your first approved achievement starts the climb.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg">
              <Link href={auth ? "/dashboard" : "/register"}>
                {auth ? "Go to dashboard" : "Create your account"} <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="/leaderboard">Explore leaderboards</Link>
            </Button>
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
            {["Free to join", "Private evidence", "Human-reviewed XP", "Export or delete your data anytime"].map((t) => (
              <span key={t} className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> {t}
              </span>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-white/[0.05] py-10">
        <div className="container flex flex-col items-center justify-between gap-4 text-xs text-muted-foreground sm:flex-row">
          <Logo />
          <p>© {new Date().getFullYear()} Project Ascend. Your life is your game.</p>
          <div className="flex gap-4">
            <Link href="/leaderboard" className="hover:text-foreground">Leaderboard</Link>
            <Link href="/famous" className="hover:text-foreground">Famous people</Link>
            <Link href="/login" className="hover:text-foreground">Log in</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
