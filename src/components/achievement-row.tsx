import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Achievement, Category } from "@/lib/types";
import { formatDate, statusLabel } from "@/lib/utils";

const STATUS_VARIANT: Record<string, "success" | "warning" | "danger" | "info" | "secondary"> = {
  approved: "success",
  submitted: "info",
  under_review: "warning",
  more_evidence: "warning",
  rejected: "danger",
  withdrawn: "secondary",
};

export function AchievementRow({
  achievement,
  category,
  href,
}: {
  achievement: Achievement;
  category?: Category | null;
  href?: string;
}) {
  const accent = category?.accent ?? "#8b5cf6";
  return (
    <Link
      href={href ?? `/achievements/${achievement.id}`}
      className="group flex items-center gap-4 rounded-xl border border-white/[0.05] bg-white/[0.02] px-4 py-3.5 transition-colors hover:border-violetx-500/25 hover:bg-white/[0.04]"
    >
      <span className="h-9 w-1 shrink-0 rounded-full" style={{ background: accent }} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-medium text-foreground group-hover:text-violetx-100">{achievement.title}</p>
          <Badge variant={STATUS_VARIANT[achievement.status] ?? "secondary"}>{statusLabel(achievement.status)}</Badge>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {category?.name ?? "Achievement"} · completed {formatDate(achievement.completed_on)}
        </p>
      </div>
      <div className="shrink-0 text-right">
        {achievement.status === "approved" && achievement.awarded_xp !== null ? (
          <span className="text-sm font-semibold text-violetx-200">+{achievement.awarded_xp} XP</span>
        ) : (
          <span className="text-[11px] text-muted-foreground">No XP yet</span>
        )}
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
