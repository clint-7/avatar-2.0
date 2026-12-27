"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Shows a level-up celebration once when the stored level for this user is
 * lower than the current level. The stored value lives in localStorage only
 * for presentation; the real level always comes from the server.
 */
export function LevelUpOverlay({ level, username }: { level: number; username: string }) {
  const [show, setShow] = useState(false);
  const [displayLevel, setDisplayLevel] = useState(level);

  useEffect(() => {
    const key = `ascend:level:${username}`;
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(key);
    } catch {
      return;
    }
    if (stored === null) {
      try {
        localStorage.setItem(key, String(level));
      } catch {
        // ignore
      }
      return;
    }
    const prev = Number(stored);
    if (Number.isFinite(prev) && level > prev) {
      setDisplayLevel(level);
      setShow(true);
      try {
        localStorage.setItem(key, String(level));
      } catch {
        // ignore
      }
    } else if (prev !== level) {
      try {
        localStorage.setItem(key, String(level));
      } catch {
        // ignore
      }
    }
  }, [level, username]);

  useEffect(() => {
    if (!show) return;
    const t = setTimeout(() => setShow(false), 6000);
    return () => clearTimeout(t);
  }, [show]);

  const particles = Array.from({ length: 18 }, (_, i) => i);

  return (
    <AnimatePresence>
      {show ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label={`Level up to level ${displayLevel}`}
        >
          <div className="relative w-full max-w-md">
            {particles.map((i) => {
              const angle = (i / particles.length) * Math.PI * 2;
              const dist = 160 + (i % 3) * 60;
              return (
                <motion.span
                  key={i}
                  className="absolute left-1/2 top-1/2 h-2 w-2 rounded-full bg-violetx-400"
                  initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
                  animate={{
                    x: Math.cos(angle) * dist,
                    y: Math.sin(angle) * dist - 20,
                    opacity: [0, 1, 0],
                    scale: [0.4, 1.1, 0.2],
                  }}
                  transition={{ duration: 2.2, delay: 0.1 + (i % 4) * 0.05, ease: "easeOut" }}
                  style={{ backgroundColor: i % 2 ? "#a78bfa" : "#818cf8" }}
                />
              );
            })}
            <motion.div
              initial={{ scale: 0.85, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 20 }}
              className="glow-ring relative overflow-hidden rounded-3xl border border-violetx-500/30 bg-surface-900 p-8 text-center"
            >
              <div className="pointer-events-none absolute inset-0 grid-lines opacity-40" />
              <button
                onClick={() => setShow(false)}
                className="absolute right-4 top-4 rounded-lg p-1 text-muted-foreground hover:bg-white/[0.06] hover:text-foreground"
                aria-label="Dismiss"
              >
                <X className="h-4 w-4" />
              </button>
              <motion.div
                initial={{ rotate: -12, scale: 0.6 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={{ delay: 0.15, type: "spring", stiffness: 200 }}
                className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violetx-500 to-indigo-600 shadow-[0_0_40px_-4px_rgba(139,92,246,0.9)]"
              >
                <Sparkles className="h-7 w-7 text-white" />
              </motion.div>
              <p className="eyebrow">Level up</p>
              <motion.div
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.25, type: "spring", stiffness: 240 }}
                className="font-display text-7xl font-bold text-gradient"
              >
                {displayLevel}
              </motion.div>
              <p className="mt-3 text-sm text-muted-foreground">
                Your verified work moved you up. Keep building real accomplishments — each approved achievement adds to your story.
              </p>
              <Button className="mt-6 w-full" onClick={() => setShow(false)}>
                Continue
              </Button>
            </motion.div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
