import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, Info, Star } from "lucide-react";
import { PUBLIC_FIGURE_DISCLAIMER } from "@/lib/catalog";
import { getStore } from "@/lib/data";
import { formatNumber } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Famous people" };
export const dynamic = "force-dynamic";

export default async function FamousDirectoryPage() {
  const store = await getStore();
  const figures = await store.listPublicFigures();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <p className="eyebrow">Famous people</p>
        <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">Public figure directory</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Independently researched profiles of entrepreneurs, athletes, creators and advocates. Each has a documented timeline, public milestones
          and sources. None of these people have joined Ascend or endorsed it.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/[0.07] p-4 text-sm text-amber-100/90">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
        <p>{PUBLIC_FIGURE_DISCLAIMER}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {figures.map((f) => (
          <Link key={f.id} href={`/famous/${f.slug}`} className="surface surface-hover group block p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violetx-500/40 to-indigo-600/25 font-display text-lg font-bold text-violetx-100">
                  {f.full_name.slice(0, 1)}
                </span>
                <div>
                  <h2 className="font-display text-base font-semibold group-hover:text-violetx-200">{f.full_name}</h2>
                  <p className="text-xs text-muted-foreground">{f.headline}</p>
                </div>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge variant="secondary">Estimated · Lv {f.estimated_level}</Badge>
              <Badge variant={f.status === "unclaimed" ? "outline" : "success"}>
                {f.status === "unclaimed" ? "Unclaimed" : f.identity_verified ? "Identity verified" : "Claimed"}
              </Badge>
              {f.country ? <Badge variant="secondary">{f.country}</Badge> : null}
            </div>
            <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">{f.bio}</p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {f.skills.slice(0, 4).map((s) => (
                <span key={s.name} className="rounded-lg border border-white/[0.06] bg-white/[0.03] px-2 py-0.5 text-[11px] text-muted-foreground">
                  {s.name} {s.level}
                </span>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-white/[0.05] pt-3.5 text-xs">
              <span className="text-muted-foreground">{f.achievements.length} public milestones</span>
              <span className="font-semibold text-violetx-200">{formatNumber(f.estimated_xp)} est. XP</span>
            </div>
          </Link>
        ))}
        {figures.length === 0 ? (
          <p className="text-sm text-muted-foreground">No public figure profiles yet.</p>
        ) : null}
      </div>

      <div className="surface flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-start gap-3">
          <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-violetx-300" />
          <div>
            <p className="text-sm font-semibold">Are you the person shown here, or an authorised representative?</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Open the profile and send a claim. Claims are reviewed by an administrator. Claimed profiles stay clearly labeled as estimated and never imply endorsement.
            </p>
          </div>
        </div>
        <Button asChild variant="secondary" size="sm">
          <Link href="/famous">
            <Star /> Choose a profile
          </Link>
        </Button>
      </div>
    </div>
  );
}
