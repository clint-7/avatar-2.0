import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { AchievementRow } from "@/components/achievement-row";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requireAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { formatNumber } from "@/lib/utils";

export const metadata: Metadata = { title: "My achievements" };
export const dynamic = "force-dynamic";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "approved", label: "Approved" },
  { value: "pending", label: "In review" },
  { value: "more_evidence", label: "Needs evidence" },
  { value: "rejected", label: "Not approved" },
  { value: "withdrawn", label: "Withdrawn" },
];

export default async function AchievementsHistoryPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const auth = await requireAuth();
  if (!auth.profile.onboarded) redirect("/onboarding");
  const params = await searchParams;
  const filter = FILTERS.some((f) => f.value === params.status) ? (params.status as string) : "all";

  const store = await getStore();
  const [all, catalog, ledger] = await Promise.all([
    store.listAchievementsByUser(auth.id, { limit: 200 }),
    store.getCatalog(),
    store.listXpLedger(auth.id, 30),
  ]);
  const categoryMap = new Map(catalog.categories.map((c) => [c.id, c]));

  const filtered = all.filter((a) => {
    if (filter === "all") return true;
    if (filter === "pending") return ["submitted", "under_review"].includes(a.status);
    return a.status === filter;
  });

  const counts = {
    approved: all.filter((a) => a.status === "approved").length,
    pending: all.filter((a) => ["submitted", "under_review"].includes(a.status)).length,
    rejected: all.filter((a) => a.status === "rejected").length,
  };
  const totalAwarded = all.filter((a) => a.status === "approved").reduce((s, a) => s + (a.awarded_xp ?? 0), 0);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Achievement history</p>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">Your verified track record</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {counts.approved} approved · {counts.pending} in review · {counts.rejected} not approved · {formatNumber(totalAwarded)} XP earned from achievements
          </p>
        </div>
        <Button asChild>
          <Link href="/achievements/new">
            <Plus /> Submit achievement
          </Link>
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const active = f.value === filter;
          const count =
            f.value === "all" ? all.length : f.value === "pending" ? counts.pending : all.filter((a) => a.status === f.value).length;
          return (
            <Link
              key={f.value}
              href={f.value === "all" ? "/achievements" : `/achievements?status=${f.value}`}
              className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                active ? "border-violetx-500/50 bg-violetx-500/20 text-violetx-100" : "border-white/[0.08] text-muted-foreground hover:border-violetx-500/30 hover:text-foreground"
              }`}
            >
              {f.label} <span className="ml-1 opacity-70">{count}</span>
            </Link>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <p className="text-sm font-medium">No achievements in this view</p>
            <p className="max-w-sm text-xs text-muted-foreground">
              {filter === "all" ? "Submit your first achievement to start your progression." : "Try another filter or submit a new achievement."}
            </p>
            {filter === "all" ? (
              <Button asChild size="sm">
                <Link href="/achievements/new">Submit achievement</Link>
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((a) => (
            <AchievementRow key={a.id} achievement={a} category={categoryMap.get(a.category_id)} />
          ))}
        </div>
      )}

      {ledger.length > 0 ? (
        <Card>
          <CardContent className="pt-5 sm:pt-6">
            <h2 className="font-display text-lg font-semibold">XP ledger (append-only)</h2>
            <p className="mt-1 text-xs text-muted-foreground">Every XP change is recorded. Entries cannot be edited or deleted.</p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="pb-2 pr-4">Date</th>
                    <th className="pb-2 pr-4">Entry</th>
                    <th className="pb-2 pr-4">Kind</th>
                    <th className="pb-2 text-right">XP</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.map((entry) => (
                    <tr key={entry.id} className="border-t border-white/[0.05]">
                      <td className="whitespace-nowrap py-2.5 pr-4 text-xs text-muted-foreground">{new Date(entry.created_at).toLocaleDateString()}</td>
                      <td className="py-2.5 pr-4">{entry.description}</td>
                      <td className="py-2.5 pr-4 text-xs capitalize text-muted-foreground">
                        {entry.kind.replace("_", " ")}
                        {entry.verified ? " · verified" : ""}
                      </td>
                      <td className={`py-2.5 text-right font-semibold ${entry.amount >= 0 ? "text-violetx-200" : "text-rose-300"}`}>
                        {entry.amount >= 0 ? "+" : ""}
                        {entry.amount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
