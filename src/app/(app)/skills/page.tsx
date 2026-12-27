import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Network, Sparkles } from "lucide-react";
import { SkillRadarChart } from "@/components/charts";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { formatNumber } from "@/lib/utils";
import { skillProgress } from "@/lib/xp";

export const metadata: Metadata = { title: "Skill tree" };
export const dynamic = "force-dynamic";

export default async function SkillsPage() {
  const auth = await requireAuth();
  if (!auth.profile.onboarded) redirect("/onboarding");
  const store = await getStore();
  const [skills, catalog] = await Promise.all([store.getUserSkills(auth.id), store.getCatalog()]);
  const active = skills.filter((s) => s.xp > 0);
  const radarData = skills
    .slice()
    .sort((a, b) => b.xp - a.xp)
    .slice(0, 6)
    .map((s) => ({ name: s.skill.name, level: s.level }));
  const totalSkillLevels = skills.reduce((sum, s) => sum + s.level, 0);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Skill tree</p>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">Separate progression for every skill</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Each approved achievement adds its XP to every linked skill. Skills level from 1 to 20 on their own curve: level 2 needs 100 skill XP, level 3 needs 300, and so on.
          </p>
        </div>
        <Button asChild>
          <Link href="/achievements/new">
            <Sparkles /> Submit achievement
          </Link>
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Network className="h-4 w-4 text-violetx-300" /> Top skills radar
            </CardTitle>
          </CardHeader>
          <CardContent>
            {active.length === 0 ? (
              <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.1] text-center">
                <p className="text-sm font-medium">No skill XP yet</p>
                <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                  Link skills when you submit an achievement. When a reviewer approves it, those skills start leveling.
                </p>
              </div>
            ) : (
              <SkillRadarChart data={radarData} />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Skill summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Skills started</p>
                <p className="mt-1 font-display text-2xl font-bold">{active.length}<span className="text-base font-medium text-muted-foreground">/{skills.length}</span></p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Total skill levels</p>
                <p className="mt-1 font-display text-2xl font-bold">{totalSkillLevels}</p>
              </div>
            </div>
            <div className="space-y-2 text-xs text-muted-foreground">
              <p className="font-semibold uppercase tracking-wider text-muted-foreground/80">How skill XP works</p>
              <p>• Every approved achievement awards its full XP to each linked skill (max 5 skills per achievement).</p>
              <p>• Skill levels are tracked separately from your overall level and never affect verified XP rankings.</p>
              <p>• Administrators cannot buy or grant skill XP; it comes only from approved achievements.</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {skills.map((s) => {
          const p = skillProgress(s.xp);
          return (
            <div key={s.skill.id} className={`surface p-5 ${s.xp === 0 ? "opacity-70" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violetx-500/12 text-violetx-300">
                    <Icon name={s.skill.icon} className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="font-display text-base font-semibold">{s.skill.name}</h3>
                    <p className="text-[11px] text-muted-foreground">{s.skill.description}</p>
                  </div>
                </div>
                <span className="flex h-9 min-w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violetx-500 to-indigo-600 px-2 font-display text-sm font-bold text-white">{p.level}</span>
              </div>
              <div className="mt-4">
                <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                  <div className="h-full rounded-full bg-gradient-to-r from-violetx-500 to-indigo-400" style={{ width: `${p.percent}%` }} />
                </div>
                <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
                  <span>{formatNumber(s.xp)} skill XP</span>
                  <span>{p.nextLevel ? `Lv ${p.nextLevel} at ${formatNumber(p.nextLevelXp ?? 0)} XP` : "Max level"}</span>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-white/[0.05] pt-3 text-xs text-muted-foreground">
                <span>{s.achievements} approved achievement{s.achievements === 1 ? "" : "s"}</span>
                <Link href="/achievements/new" className="inline-flex items-center gap-1 text-violetx-300 hover:underline">
                  Add progress <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          );
        })}
        {catalog.skills.length === 0 ? <p className="text-sm text-muted-foreground">No skills configured yet.</p> : null}
      </div>
    </div>
  );
}
