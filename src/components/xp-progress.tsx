"use client";

import { motion } from "framer-motion";
import { levelProgress, type LevelThresholdLite } from "@/lib/xp-client";
import { formatNumber } from "@/lib/utils";
import { cn } from "@/lib/utils";

export function XpProgress({
  totalXp,
  thresholds,
  size = "md",
  className,
}: {
  totalXp: number;
  thresholds: LevelThresholdLite[];
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const p = levelProgress(totalXp, thresholds as never);
  return (
    <div className={cn("w-full", className)}>
      <div className="mb-2 flex items-end justify-between gap-3">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "flex items-center justify-center rounded-xl bg-gradient-to-br from-violetx-500 to-indigo-600 font-display font-bold text-white shadow-[0_0_20px_-4px_rgba(139,92,246,0.8)]",
              size === "lg" ? "h-12 min-w-12 px-3 text-lg" : size === "sm" ? "h-7 min-w-7 px-2 text-xs" : "h-9 min-w-9 px-2.5 text-sm",
            )}
          >
            {p.level}
          </span>
          <div>
            <div className={cn("font-display font-semibold text-white", size === "lg" ? "text-lg" : "text-sm")}>Level {p.level}</div>
            <div className="text-xs text-muted-foreground">
              {p.nextLevel ? `${formatNumber(p.xpNeededForNext ?? 0)} XP to level ${p.nextLevel}` : "Maximum level reached"}
            </div>
          </div>
        </div>
        <div className="text-right text-xs text-muted-foreground">
          <span className="font-medium text-violetx-200">{formatNumber(totalXp)}</span> XP total
        </div>
      </div>
      <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${p.percent}%` }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
          className="relative h-full rounded-full bg-gradient-to-r from-violetx-500 via-violetx-400 to-indigo-400"
        >
          <span className="absolute inset-0 animate-shimmer rounded-full opacity-50" />
        </motion.div>
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground/80">
        <span>{formatNumber(p.currentLevelXp)} XP</span>
        <span>{p.nextLevel ? `${formatNumber(p.nextLevelXp ?? 0)} XP` : ""}</span>
      </div>
    </div>
  );
}
