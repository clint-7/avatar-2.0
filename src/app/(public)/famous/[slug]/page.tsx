import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BadgeCheck, BookOpen as Source, CalendarClock, ExternalLink, Info, Lock, Sparkles } from "lucide-react";
import { ClaimForm } from "@/components/famous/claim-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getAuth } from "@/lib/auth/session";
import { PUBLIC_FIGURE_DISCLAIMER } from "@/lib/catalog";
import { getStore } from "@/lib/data";
import { formatNumber } from "@/lib/utils";
import { levelProgress } from "@/lib/xp";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const store = await getStore();
  const data = await store.getPublicFigureBySlug(slug);
  if (!data) return { title: "Public figure" };
  return { title: `${data.figure.full_name} (estimated profile)`, description: data.figure.headline };
}

export default async function PublicFigurePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const store = await getStore();
  const data = await store.getPublicFigureBySlug(slug);
  if (!data) notFound();
  const { figure: f, sources, claim } = data;
  const auth = await getAuth();
  const isOwner = Boolean(auth && f.claimed_by === auth.id);
  const isPrivileged = Boolean(auth && ["admin", "reviewer", "moderator"].includes(auth.profile.role));
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const progress = levelProgress(f.estimated_xp);
  const latestClaim = claim;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link href="/famous" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Famous people
      </Link>

      <div className="flex items-start gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/[0.07] p-4 text-sm text-amber-100/90">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
        <p>{PUBLIC_FIGURE_DISCLAIMER}</p>
      </div>

      <div className="surface relative overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-violetx-600/20 blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br from-violetx-500 to-indigo-600 font-display text-3xl font-bold text-white shadow-[0_0_40px_-8px_rgba(139,92,246,0.8)]">
              {f.full_name.slice(0, 1)}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{f.full_name}</h1>
                <Badge variant={f.status === "unclaimed" ? "outline" : "success"}>
                  {f.status === "unclaimed" ? "Unclaimed · not affiliated" : f.identity_verified ? "Identity verified representative" : "Claimed representative"}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-violetx-200">{f.headline}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {[f.field, f.country].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Estimated Ascend score</p>
            <p className="font-display text-3xl font-bold text-gradient">Level {f.estimated_level}</p>
            <p className="text-xs text-muted-foreground">{formatNumber(f.estimated_xp)} estimated XP</p>
          </div>
        </div>

        <p className="relative mt-5 text-sm leading-relaxed text-foreground/85">{f.bio}</p>

        <div className="relative mt-6">
          <div className="flex justify-between text-[11px] text-muted-foreground">
            <span>Level {progress.level}</span>
            <span>{progress.nextLevel ? `Level ${progress.nextLevel} at ${formatNumber(progress.nextLevelXp ?? 0)} XP` : "Maximum level"}</span>
          </div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/[0.06]">
            <div className="h-full rounded-full bg-gradient-to-r from-violetx-500 to-indigo-400" style={{ width: `${progress.percent}%` }} />
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">{f.estimated_score_note}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-6">
          <section className="surface p-6">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
              <Sparkles className="h-4 w-4 text-violetx-300" /> Publicly documented milestones
            </h2>
            <div className="mt-4 space-y-3">
              {f.achievements.map((a) => (
                <div key={`${a.title}-${a.date}`} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">{a.title}</h3>
                    <span className="text-xs text-muted-foreground">{a.date}</span>
                  </div>
                  <p className="mt-1.5 text-sm text-muted-foreground">{a.description}</p>
                  {a.source_ids.length > 0 ? (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {a.source_ids.map((sid) => {
                        const src = sourceMap.get(sid);
                        if (!src) return null;
                        return (
                          <a key={sid} href={src.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-[11px] text-violetx-300 hover:underline">
                            <ExternalLink className="h-3 w-3" /> {src.publisher}
                          </a>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </section>

          <section className="surface p-6">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
              <CalendarClock className="h-4 w-4 text-violetx-300" /> Career timeline
            </h2>
            <ol className="relative mt-5 space-y-5 border-l border-white/[0.08] pl-6">
              {f.timeline.map((t) => (
                <li key={`${t.date}-${t.title}`} className="relative">
                  <span className="absolute -left-[31px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-violetx-400" />
                  <p className="text-xs font-semibold text-violetx-200">{t.date}</p>
                  <p className="mt-0.5 text-sm font-medium">{t.title}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{t.description}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="space-y-6">
          <section className="surface p-6">
            <h2 className="font-display text-lg font-semibold">Estimated skills</h2>
            <p className="mt-1 text-xs text-muted-foreground">Mapped from public work. Skill levels run from 1 to 20.</p>
            <div className="mt-4 space-y-3.5">
              {f.skills.map((s) => (
                <div key={s.name}>
                  <div className="flex justify-between text-xs">
                    <span className="text-foreground/90">{s.name}</span>
                    <span className="font-semibold text-violetx-200">Lv {s.level}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <div className="h-full rounded-full bg-gradient-to-r from-violetx-500 to-indigo-400" style={{ width: `${Math.min(100, s.level * 5)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="surface p-6">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
              <Source className="h-4 w-4 text-violetx-300" /> Sources
            </h2>
            <ul className="mt-3 space-y-2.5">
              {sources.map((s) => (
                <li key={s.id}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="group block rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5 transition-colors hover:border-violetx-500/30">
                    <p className="flex items-center gap-1.5 text-sm text-foreground group-hover:text-violetx-200">
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" /> {s.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {s.publisher} · accessed {s.accessed_on}
                    </p>
                  </a>
                </li>
              ))}
            </ul>
          </section>

          <section className="surface p-6">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
              <BadgeCheck className="h-4 w-4 text-violetx-300" /> Claim &amp; verification
            </h2>
            {f.status !== "unclaimed" ? (
              <div className="mt-3 space-y-2 text-sm">
                <Badge variant="success">{f.status === "verified" ? "Identity verified" : "Claimed by an approved representative"}</Badge>
                {latestClaim?.review_note ? <p className="text-xs text-muted-foreground">Review note: {latestClaim.review_note}</p> : null}
                {isOwner ? (
                  <p className="flex items-start gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-xs text-muted-foreground">
                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" /> You represent this profile. You cannot change the estimated score or remove the source references.
                  </p>
                ) : null}
              </div>
            ) : latestClaim && latestClaim.status === "pending" ? (
              <div className="mt-3 space-y-2 text-sm">
                <Badge variant="warning">Claim under review</Badge>
                <p className="text-xs text-muted-foreground">An administrator is checking the submitted claim. Identity is not verified yet.</p>
              </div>
            ) : (
              <div className="mt-3 space-y-3 text-sm text-muted-foreground">
                <p>
                  This profile is independent and unaffiliated. If you are the person named, or an authorised representative, you can request
                  a claim. Claims require manual identity verification and do not imply endorsement by Ascend.
                </p>
                {latestClaim && latestClaim.status === "rejected" ? (
                  <p className="text-xs text-rose-300">A previous claim was not approved. You can submit a new claim with better evidence.</p>
                ) : null}
                {auth ? (
                  <ClaimForm slug={f.slug} name={f.full_name} />
                ) : (
                  <Button asChild variant="secondary">
                    <Link href={`/login?next=/famous/${f.slug}`}>Sign in to claim</Link>
                  </Button>
                )}
                {isPrivileged ? <p className="text-[11px] text-muted-foreground/80">Staff can review claims in the admin dashboard.</p> : null}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
