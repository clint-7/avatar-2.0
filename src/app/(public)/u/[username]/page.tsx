import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Award, BarChart3, CalendarDays, Edit3, Layers, MapPin, Settings2, ShieldCheck, Sparkles, UserPlus, Users } from "lucide-react";
import { AchievementCard } from "@/components/achievement-card";
import { BlockButton } from "@/components/block-button";
import { SkillRadarChart } from "@/components/charts";
import { FollowButton } from "@/components/follow-button";
import { Icon } from "@/components/icon";
import { ReportDialog } from "@/components/report-dialog";
import { UserAvatar } from "@/components/user-avatar";
import { XpProgress } from "@/components/xp-progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { formatNumber } from "@/lib/utils";
import { skillProgress } from "@/lib/xp";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const { username } = await params;
  const store = await getStore();
  const profile = await store.getProfileByUsername(decodeURIComponent(username));
  if (!profile) return { title: "Profile" };
  return { title: `${profile.display_name} (@${profile.username})`, description: profile.bio || `Level ${profile.level} achiever on Ascend.` };
}

export default async function PublicProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const auth = await getAuth();
  const store = await getStore();

  let data;
  try {
    data = await store.getProfilePageData(decodeURIComponent(username).toLowerCase(), auth?.profile ?? null);
  } catch {
    notFound();
  }
  const privileged = Boolean(auth && ["admin", "reviewer", "moderator"].includes(auth.profile.role));
  if (!data.settings.is_public && !data.isSelf && !privileged) notFound();

  const { profile: p, settings, skills, achievements, stats } = data;
  const [catalog, badges] = await Promise.all([store.getCatalog(), store.getPublicBadges(p.id)]);
  const radarData = skills
    .slice()
    .sort((a, b) => b.xp - a.xp)
    .slice(0, 6)
    .map((s) => ({ name: s.skill.name, level: s.level }));
  const earned = badges.filter((b) => b.earned);
  const locked = badges.filter((b) => !b.earned).slice(0, 4);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link href="/discover" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Discover people
      </Link>

      {/* Header */}
      <div className="surface relative overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-violetx-600/20 to-transparent" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <UserAvatar name={p.display_name} src={p.avatar_url} className="h-20 w-20 text-2xl ring-2 ring-violetx-500/40 ring-offset-2 ring-offset-background" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-bold tracking-tight">{p.display_name}</h1>
                {p.is_demo ? <Badge variant="warning">Demo profile</Badge> : null}
                {p.role !== "user" ? <Badge variant="info">{p.role}</Badge> : null}
                {!settings.is_public ? <Badge variant="secondary">Private</Badge> : null}
              </div>
              <p className="mt-0.5 text-sm text-muted-foreground">@{p.username}</p>
              {p.bio ? <p className="mt-3 max-w-xl whitespace-pre-wrap text-sm leading-relaxed text-foreground/85">{p.bio}</p> : null}
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                {p.country ? (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" /> {[p.region, p.country].filter(Boolean).join(", ")}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5" /> Joined {new Date(p.created_at).toLocaleDateString("en-US", { month: "short", year: "numeric" })}
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
            {data.isSelf ? (
              <>
                <Button asChild>
                  <Link href="/settings">
                    <Edit3 /> Edit profile
                  </Link>
                </Button>
                <Button asChild variant="secondary">
                  <Link href="/settings">
                    <Settings2 /> Privacy settings
                  </Link>
                </Button>
              </>
            ) : auth ? (
              <>
                {settings.allow_follows && !data.isBlocked ? <FollowButton userId={p.id} initialFollowing={data.isFollowing} /> : null}
                <div className="flex items-center gap-1">
                  <Button asChild variant="secondary" size="sm">
                    <Link href={`/compare?a=${auth.profile.username}&b=${p.username}`}>
                      <BarChart3 /> Compare
                    </Link>
                  </Button>
                  <BlockButton userId={p.id} initialBlocked={data.isBlocked} />
                  <ReportDialog targetType="profile" targetId={p.id} />
                </div>
              </>
            ) : (
              <Button asChild>
                <Link href={`/login?next=/@${p.username}`}>
                  <UserPlus /> Sign in to follow
                </Link>
              </Button>
            )}
          </div>
        </div>

        <div className="relative mt-7 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <XpProgress totalXp={p.total_xp} thresholds={catalog.thresholds} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2">
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3">
              <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground"><ShieldCheck className="h-3 w-3" /> Verified XP</p>
              <p className="mt-1 font-display text-xl font-bold text-violetx-200">{formatNumber(stats.verifiedXp)}</p>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3">
              <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground"><Award className="h-3 w-3" /> Achievements</p>
              <p className="mt-1 font-display text-xl font-bold">{stats.approvedCount}</p>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3">
              <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground"><Users className="h-3 w-3" /> Followers</p>
              <p className="mt-1 font-display text-xl font-bold">{data.followers}</p>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3">
              <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground"><Layers className="h-3 w-3" /> Following</p>
              <p className="mt-1 font-display text-xl font-bold">{data.following}</p>
            </div>
          </div>
        </div>
      </div>

      {data.isBlocked && !data.isSelf ? (
        <div className="rounded-2xl border border-rose-500/25 bg-rose-500/[0.07] p-4 text-sm text-rose-100/90">
          There is a block between you and this account. Follows and comments are disabled.
        </div>
      ) : null}

      {/* Badges */}
      {(earned.length > 0 || data.isSelf) ? (
        <div className="surface p-5 sm:p-6">
          <h2 className="font-display text-lg font-semibold">Badges</h2>
          <p className="mt-1 text-xs text-muted-foreground">Derived from verified progress. They cannot be bought or assigned.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {earned.map((b) => (
              <span key={b.id} className="inline-flex items-center gap-2 rounded-xl border border-violetx-500/30 bg-violetx-500/10 px-3 py-2 text-xs font-medium text-violetx-100" title={b.description}>
                <Icon name={b.icon} className="h-4 w-4" /> {b.name}
              </span>
            ))}
            {data.isSelf
              ? locked.map((b) => (
                  <span key={b.id} className="inline-flex items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs text-muted-foreground/70" title={b.description}>
                    <Icon name={b.icon} className="h-4 w-4" /> {b.name}
                  </span>
                ))
              : null}
            {earned.length === 0 && !data.isSelf ? <p className="text-sm text-muted-foreground">No badges yet.</p> : null}
          </div>
        </div>
      ) : null}

      {/* Skills */}
      {(settings.show_skills || data.isSelf) && (
        <div className="surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold">Skills</h2>
              <p className="mt-1 text-xs text-muted-foreground">Skill XP grows with every approved achievement linked to that skill.</p>
            </div>
            {data.isSelf ? (
              <Button asChild variant="secondary" size="sm">
                <Link href="/skills">Open skill tree</Link>
              </Button>
            ) : null}
          </div>
          {skills.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">No public skills yet.</p>
          ) : (
            <div className="mt-4 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
              <div>
                {radarData.length >= 3 ? (
                  <SkillRadarChart data={radarData} />
                ) : (
                  <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-white/[0.1] text-sm text-muted-foreground">
                    Radar appears at 3+ active skills
                  </div>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {skills.map((s) => {
                  const sp = skillProgress(s.xp);
                  return (
                    <div key={s.skill.id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-sm font-medium">
                          <Icon name={s.skill.icon} className="h-4 w-4 text-violetx-300" /> {s.skill.name}
                        </span>
                        <span className="rounded-lg bg-violetx-500/15 px-2 py-0.5 text-[11px] font-semibold text-violetx-200">Lv {s.level}</span>
                      </div>
                      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                        <div className="h-full rounded-full bg-gradient-to-r from-violetx-500 to-indigo-400" style={{ width: `${sp.percent}%` }} />
                      </div>
                      <p className="mt-1.5 text-[11px] text-muted-foreground">{formatNumber(s.xp)} skill XP</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Achievements */}
      {(settings.show_achievements || data.isSelf) && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold">Achievement timeline</h2>
              <p className="mt-1 text-xs text-muted-foreground">Approved achievements only. Evidence documents stay private.</p>
            </div>
          </div>
          {achievements.length === 0 ? (
            <div className="surface flex flex-col items-center gap-2 px-6 py-12 text-center">
              <Sparkles className="h-6 w-6 text-violetx-300" />
              <p className="text-sm font-medium">No approved achievements yet</p>
              <p className="text-xs text-muted-foreground">{data.isSelf ? "Submit one and wait for review." : "Check back later as this achiever builds their record."}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {achievements.map((item) => (
                <AchievementCard key={item.achievement.id} item={item} signedIn={Boolean(auth)} viewerId={auth?.id ?? null} showAuthor={false} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
