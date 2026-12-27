import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MissionsBoard } from "@/components/missions/missions-board";
import { requireAuth } from "@/lib/auth/session";
import { MISSION_RULES } from "@/lib/catalog";
import { getStore } from "@/lib/data";

export const metadata: Metadata = { title: "Missions" };
export const dynamic = "force-dynamic";

export default async function MissionsPage() {
  const auth = await requireAuth();
  if (!auth.profile.onboarded) redirect("/onboarding");
  const store = await getStore();
  const [missions, catalog] = await Promise.all([store.getMissionsForUser(auth.id), store.getCatalog()]);
  const skillNames: Record<string, string> = {};
  for (const s of catalog.skills) skillNames[s.id] = s.name;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <p className="eyebrow">Missions</p>
        <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">Build consistency, one day at a time</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Small, concrete daily and weekly goals. Each mission can be completed once per period, with a short description of what you did.
          Limits prevent repetitive XP farming.
        </p>
      </div>
      <MissionsBoard
        missions={missions}
        hasVerifiedXp={auth.profile.verified_xp > 0}
        dailyCap={MISSION_RULES.maxDailyCompleted}
        weeklyCap={MISSION_RULES.maxWeeklyCompleted}
        skillNames={skillNames}
      />
    </div>
  );
}
