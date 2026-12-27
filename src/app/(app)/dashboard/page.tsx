import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Award,
  Bell,
  CheckCircle2,
  Circle,
  Crown,
  Flame,
  Plus,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";
import { AchievementRow } from "@/components/achievement-row";
import { Icon } from "@/components/icon";
import { CategoryBarChart, XpAreaChart } from "@/components/charts";
import { LevelUpOverlay } from "@/components/level-up-overlay";
import { StatCard } from "@/components/stat-card";
import { UserAvatar } from "@/components/user-avatar";
import { XpProgress } from "@/components/xp-progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { formatNumber, timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const auth = await requireAuth();
  if (!auth.profile.onboarded) redirect("/onboarding");
  const store = await getStore();
  const [data, catalog, badges] = await Promise.all([
    store.getDashboardData(auth.id),
    store.getCatalog(),
    store.getPublicBadges(auth.id),
  ]);
  const { profile } = data;
  const categoryMap = new Map(catalog.categories.map((c) => [c.id, c]));
  const earnedBadges = badges.filter((b) => b.earned);
  const firstName = profile.display_name.split(" ")[0];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <LevelUpOverlay level={profile.level} username={profile.username} />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Dashboard</p>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">Welcome back, {firstName}</h1>
          <p className="mt-1 text-sm text-muted-foreground">Your progress, verified achievements and next steps.</p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="secondary">
            <Link href={`/@${profile.username}`}>
              <Sparkles /> View public profile
            </Link>
          </Button>
          <Button asChild>
            <Link href="/achievements/new">
              <Plus /> Submit achievement
            </Link>
          </Button>
        </div>
      </div>

      {/* Hero progression card */}
      <div className="surface relative overflow-hidden p-6 sm:p-7">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-violetx-600/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center">
          <div className="flex items-center gap-4">
            <UserAvatar name={profile.display_name} src={profile.avatar_url} className="h-16 w-16 ring-2 ring-violetx-500/40 ring-offset-2 ring-offset-background" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl font-bold">{profile.display_name}</h2>
                {profile.is_demo ? <Badge variant="warning">Demo profile</Badge> : null}
                {profile.role !== "user" ? <Badge variant="info">{profile.role}</Badge> : null}
              </div>
              <p className="text-sm text-muted-foreground">@{profile.username}{profile.country ? ` · ${profile.country}` : ""}</p>
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <XpProgress totalXp={profile.total_xp} thresholds={catalog.thresholds} size="lg" />
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Verified achievements" value={data.counts.approved} hint={`${data.counts.pending} awaiting review`} icon={ShieldCheck} accent="text-emerald-300" />
        <StatCard label="Verified XP" value={formatNumber(profile.verified_xp)} hint={`${formatNumber(profile.total_xp)} lifetime XP`} icon={Award} accent="text-violetx-300" />
        <StatCard
          label="Global rank"
          value={data.rank.global ? `#${data.rank.global}` : "—"}
          hint={data.rank.global ? `of ${data.rank.totalRanked} ranked achievers` : "Earn verified XP to enter the board"}
          icon={Crown}
          accent="text-amber-300"
        />
        <StatCard
          label="Country rank"
          value={data.rank.country ? `#${data.rank.country}` : "—"}
          hint={profile.country ? profile.country : "Add your country in settings"}
          icon={Flame}
          accent="text-rose-300"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle>Recent accomplishments</CardTitle>
              <Link href="/achievements" className="inline-flex items-center gap-1 text-xs text-violetx-300 hover:underline">
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardHeader>
            <CardContent>
              {data.recentAchievements.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/[0.1] p-6 text-center">
                  <Trophy className="mx-auto h-6 w-6 text-violetx-300" />
                  <p className="mt-3 text-sm font-medium">No achievements yet</p>
                  <p className="mt-1 text-xs text-muted-foreground">Submit your first real-world accomplishment. After a reviewer approves it, you earn XP.</p>
                  <Button asChild size="sm" className="mt-4">
                    <Link href="/achievements/new">Submit your first achievement</Link>
                  </Button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {data.recentAchievements.map((a) => (
                    <AchievementRow key={a.id} achievement={a} category={categoryMap.get(a.category_id)} />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Verified XP activity</CardTitle>
              <p className="text-xs text-muted-foreground">XP from approved achievements in the last 14 days.</p>
            </CardHeader>
            <CardContent>
              <XpAreaChart data={data.xpSeries} />
            </CardContent>
          </Card>

          {data.categoryBreakdown.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>XP by category</CardTitle>
              </CardHeader>
              <CardContent>
                <CategoryBarChart data={data.categoryBreakdown} />
              </CardContent>
            </Card>
          ) : null}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="flex items-center gap-2 text-base">
                <Target className="h-4 w-4 text-violetx-300" /> Today&apos;s missions
              </CardTitle>
              <Link href="/missions" className="text-xs text-violetx-300 hover:underline">
                All missions
              </Link>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.missions.slice(0, 5).map((m) => (
                <div key={m.id} className="flex items-center gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3.5 py-2.5">
                  {m.completed ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" /> : <Circle className="h-4 w-4 shrink-0 text-muted-foreground/50" />}
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-sm ${m.completed ? "text-muted-foreground line-through" : ""}`}>{m.title}</p>
                    <p className="text-[11px] text-muted-foreground">+{m.xpReward} XP</p>
                  </div>
                </div>
              ))}
              <Button asChild variant="secondary" size="sm" className="mt-2 w-full">
                <Link href="/missions">Open missions</Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 text-violetx-300" /> Skill progression
              </CardTitle>
              <Link href="/skills" className="text-xs text-violetx-300 hover:underline">
                Skill tree
              </Link>
            </CardHeader>
            <CardContent className="space-y-3.5">
              {data.skills.filter((s) => s.xp > 0).length === 0 ? (
                <p className="text-xs text-muted-foreground">Link skills when you submit achievements. Approved achievements raise those skills.</p>
              ) : (
                data.skills
                  .filter((s) => s.xp > 0)
                  .map((s) => (
                    <div key={s.skill.id}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 text-foreground/90">
                          <Icon name={s.skill.icon} className="h-3.5 w-3.5 text-violetx-300" /> {s.skill.name}
                        </span>
                        <span className="font-semibold text-violetx-200">Lv {s.level}</span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                        <div className="h-full rounded-full bg-gradient-to-r from-violetx-500 to-indigo-400" style={{ width: `${Math.min(100, Math.round((s.xp / Math.max(1, nextSkillXp(s.level))) * 100))}%` }} />
                      </div>
                    </div>
                  ))
              )}
            </CardContent>
          </Card>

          {earnedBadges.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Badges</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {earnedBadges.map((b) => (
                  <span key={b.id} className="inline-flex items-center gap-1.5 rounded-lg border border-violetx-500/25 bg-violetx-500/10 px-2.5 py-1.5 text-xs text-violetx-100" title={b.description}>
                    <Icon name={b.icon} className="h-3.5 w-3.5" /> {b.name}
                  </span>
                ))}
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Suggested goals</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {data.suggestedGoals.length === 0 ? (
                <p className="text-xs text-muted-foreground">You have achievements across all categories. Keep raising your scores and skills.</p>
              ) : (
                data.suggestedGoals.map((g) => (
                  <Link key={g.title} href={g.href} className="block rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3 transition-colors hover:border-violetx-500/30 hover:bg-white/[0.04]">
                    <p className="text-sm font-medium">{g.title}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{g.description}</p>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="flex items-center gap-2 text-base">
                <Bell className="h-4 w-4 text-violetx-300" /> Recent notifications
              </CardTitle>
              <Link href="/notifications" className="text-xs text-violetx-300 hover:underline">
                All
              </Link>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {data.notifications.length === 0 ? (
                <p className="text-xs text-muted-foreground">No notifications yet.</p>
              ) : (
                data.notifications.map((n) => (
                  <Link key={n.id} href={n.link ?? "/notifications"} className="block rounded-xl px-2 py-1.5 hover:bg-white/[0.04]">
                    <p className={`text-sm ${n.read_at ? "text-muted-foreground" : "font-medium text-foreground"}`}>{n.title}</p>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">{n.body}</p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground/70">{timeAgo(n.created_at)}</p>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function nextSkillXp(level: number): number {
  return 100 * (level * (level + 1)) / 2 - 100 * ((level - 1) * level) / 2;
}
