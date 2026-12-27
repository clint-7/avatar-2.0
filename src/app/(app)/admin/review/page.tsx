import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, ArrowRight, FileCheck2, FileSearch, ShieldAlert, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { cn, formatDate, timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Review queue" };
export const dynamic = "force-dynamic";

const TABS = [
  { value: "queue", label: "Needs decision", statuses: ["submitted", "under_review", "more_evidence"] },
  { value: "approved", label: "Approved", statuses: ["approved"] },
  { value: "rejected", label: "Rejected", statuses: ["rejected"] },
];

export default async function ReviewQueuePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const auth = await requireAuth();
  const role = auth.profile.role;
  if (role !== "admin" && role !== "reviewer") redirect("/dashboard");
  const params = await searchParams;
  const active = TABS.find((t) => t.value === params.tab) ?? TABS[0];

  const store = await getStore();
  const items = await store.getReviewQueue(active.statuses);
  const sorted = [...items].sort((x, y) => {
    // Flagged items first, then oldest first.
    const fx = x.fraudFlags.length > 0 ? 0 : 1;
    const fy = y.fraudFlags.length > 0 ? 0 : 1;
    if (fx !== fy) return fx - fy;
    return x.achievement.created_at.localeCompare(y.achievement.created_at);
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Achievement review</p>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">Review queue</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            You cannot review your own achievements. XP is awarded only on approval, inside one idempotent transaction.
          </p>
        </div>
        <Button asChild variant="secondary">
          <Link href="/admin">Admin dashboard</Link>
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.value}
            href={t.value === "queue" ? "/admin/review" : `/admin/review?tab=${t.value}`}
            className={cn(
              "rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors",
              active.value === t.value
                ? "border-violetx-500/50 bg-violetx-500/20 text-violetx-100"
                : "border-white/[0.08] text-muted-foreground hover:border-violetx-500/30 hover:text-foreground",
            )}
          >
            {t.label} <span className="ml-1 opacity-70">{t.value === active.value ? sorted.length : ""}</span>
          </Link>
        ))}
      </div>

      {sorted.length === 0 ? (
        <div className="surface flex flex-col items-center gap-2 px-6 py-14 text-center">
          <FileCheck2 className="h-6 w-6 text-violetx-300" />
          <p className="text-sm font-medium">Nothing in this view</p>
          <p className="text-xs text-muted-foreground">New submissions will appear here for triage.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {sorted.map((item) => {
            const a = item.achievement;
            const flagged = item.fraudFlags.length > 0;
            return (
              <div key={a.id} className={cn("surface p-5", flagged ? "border-rose-500/25" : "")}>
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={a.status === "approved" ? "success" : a.status === "rejected" ? "danger" : a.status === "more_evidence" ? "warning" : "info"}>
                        {a.status.replace("_", " ")}
                      </Badge>
                      <Badge variant="secondary" style={{ color: item.category?.accent }}>
                        {item.category?.name}
                      </Badge>
                      {flagged ? (
                        <Badge variant="danger">
                          <AlertTriangle className="h-3 w-3" /> {item.fraudFlags.length} flag{item.fraudFlags.length === 1 ? "" : "s"}
                        </Badge>
                      ) : null}
                    </div>
                    <h2 className="mt-2.5 font-display text-lg font-semibold">{a.title}</h2>
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{a.description}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                      <Link href={`/@${item.author.username}`} className="font-medium text-foreground/80 hover:text-violetx-200">
                        {item.author.display_name} (@{item.author.username})
                      </Link>
                      <span>
                        {item.type?.name ?? "Unknown type"} · base {item.type?.base_xp ?? 0} XP
                      </span>
                      <span>completed {formatDate(a.completed_on)}</span>
                      <span className="inline-flex items-center gap-1">
                        <FileSearch className="h-3.5 w-3.5" /> {item.evidenceCount} evidence item{item.evidenceCount === 1 ? "" : "s"}
                      </span>
                      <span>submitted {timeAgo(a.created_at)}</span>
                    </div>
                    {item.aiReview ? (
                      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs text-muted-foreground">
                        <Sparkles className="h-3.5 w-3.5 text-violetx-300" />
                        <span>
                          AI pre-assessment: <span className="text-foreground/80">{item.aiReview.decision.replace("_", " ")}</span> · confidence{" "}
                          {Math.round((item.aiConfidence ?? 0) * 100)}% · engine {item.aiReview.engine}
                        </span>
                        {item.fraudFlags.length > 0 ? (
                          <span className="inline-flex items-center gap-1 text-rose-300">
                            <ShieldAlert className="h-3.5 w-3.5" /> {item.fraudFlags[0]}
                          </span>
                        ) : null}
                      </div>
                    ) : (
                      <p className="mt-3 text-xs text-muted-foreground">No AI pre-assessment recorded.</p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Button asChild variant="secondary">
                      <Link href={`/achievements/${a.id}`}>View page</Link>
                    </Button>
                    <Button asChild>
                      <Link href={`/admin/review/${a.id}`}>
                        Open review <ArrowRight />
                      </Link>
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
