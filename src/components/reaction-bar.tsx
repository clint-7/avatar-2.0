"use client";

import { useState } from "react";
import Link from "next/link";
import { Award, Flame, Hand, MessageCircle, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/client";
import { cn } from "@/lib/utils";

export const REACTIONS = [
  { type: "clap", label: "Clap", Icon: Hand },
  { type: "fire", label: "Fire", Icon: Flame },
  { type: "inspired", label: "Inspired", Icon: Sparkles },
  { type: "respect", label: "Respect", Icon: Award },
] as const;

/**
 * Full reaction bar (achievement detail page) or compact single-button
 * variant (feeds). Server state is authoritative; the UI updates optimistically
 * and reverts on failure.
 */
export function ReactionBar({
  achievementId,
  initialCounts = {},
  initialReaction = null,
  totalCount,
  commentCount,
  signedIn,
  canReact,
  compact = false,
}: {
  achievementId: string;
  initialCounts?: Record<string, number>;
  initialReaction?: string | null;
  totalCount?: number;
  commentCount?: number;
  signedIn: boolean;
  canReact: boolean;
  compact?: boolean;
}) {
  const [counts, setCounts] = useState<Record<string, number>>(initialCounts);
  const [mine, setMine] = useState<string | null>(initialReaction);
  const [total, setTotal] = useState<number>(() => totalCount ?? Object.values(initialCounts).reduce((a, b) => a + b, 0));
  const [pending, setPending] = useState(false);

  async function toggle(type: string) {
    if (!signedIn) {
      toast.error("Sign in to react to achievements.");
      return;
    }
    if (pending) return;
    setPending(true);
    const prevCounts = counts;
    const prevMine = mine;
    const prevTotal = total;

    const next = { ...counts };
    if (mine) next[mine] = Math.max(0, (next[mine] ?? 1) - 1);
    if (mine !== type) next[type] = (next[type] ?? 0) + 1;
    setCounts(next);
    setMine(mine === type ? null : type);
    setTotal(mine === type ? Math.max(0, total - 1) : mine ? total : total + 1);

    try {
      await apiFetch(`/api/achievements/${achievementId}/react`, { json: { type } });
    } catch (error) {
      setCounts(prevCounts);
      setMine(prevMine);
      setTotal(prevTotal);
      toast.error(error instanceof Error ? error.message : "Could not save your reaction.");
    } finally {
      setPending(false);
    }
  }

  if (compact) {
    return (
      <div className="flex items-center gap-1 text-xs text-muted-foreground">
        <button
          type="button"
          onClick={() => void toggle("clap")}
          disabled={(signedIn && !canReact) || pending}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition-colors hover:bg-white/[0.06] hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50",
            mine ? "text-violetx-300" : "",
          )}
          title={signedIn && !canReact ? "You cannot react to this achievement" : "React"}
        >
          <Hand className="h-3.5 w-3.5" />
          {total > 0 ? <span className="tabular-nums">{total}</span> : "React"}
        </button>
        {commentCount !== undefined ? (
          <Link href={`/achievements/${achievementId}`} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition-colors hover:bg-white/[0.06] hover:text-foreground">
            <MessageCircle className="h-3.5 w-3.5" />
            <span className="tabular-nums">{commentCount}</span>
          </Link>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {REACTIONS.map(({ type, label, Icon: IconComp }) => {
        const active = mine === type;
        return (
          <button
            key={type}
            type="button"
            onClick={() => void toggle(type)}
            disabled={(signedIn && !canReact) || pending}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all disabled:cursor-not-allowed disabled:opacity-50",
              active
                ? "border-violetx-500/50 bg-violetx-500/20 text-violetx-100"
                : "border-white/[0.08] bg-white/[0.03] text-muted-foreground hover:border-violetx-500/30 hover:text-foreground",
            )}
          >
            <IconComp className="h-3.5 w-3.5" />
            {label}
            <span className="tabular-nums">{counts[type] ?? 0}</span>
          </button>
        );
      })}
      {!signedIn ? (
        <Link href="/login" className="text-xs text-violetx-300 hover:underline">
          Sign in to react
        </Link>
      ) : null}
    </div>
  );
}
