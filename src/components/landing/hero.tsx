"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles, ShieldCheck, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";

export function LandingHero({ signedIn }: { signedIn: boolean }) {
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 grid-lines opacity-60 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-violetx-600/20 blur-[120px]" />
      <div className="container relative pb-20 pt-16 sm:pt-24 lg:pb-28 lg:pt-28">
        <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2 rounded-full border border-violetx-500/25 bg-violetx-500/10 px-3.5 py-1.5 text-xs font-medium text-violetx-200"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Real accomplishments. Verified XP. No shortcuts.
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.05 }}
              className="mt-6 font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl"
            >
              Your life is your game.
              <span className="mt-2 block text-gradient">Your actions earn XP.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.12 }}
              className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg"
            >
              Ascend turns certifications, apps you shipped, races you finished and communities you built into a verified
              progression system. Submit evidence. Get reviewed. Earn XP that means something.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="mt-8 flex flex-wrap items-center gap-3"
            >
              {signedIn ? (
                <Button asChild size="lg">
                  <Link href="/dashboard">
                    Open your dashboard <ArrowRight />
                  </Link>
                </Button>
              ) : (
                <>
                  <Button asChild size="lg">
                    <Link href="/register">
                      Start your journey <ArrowRight />
                    </Link>
                  </Button>
                  <Button asChild size="lg" variant="secondary">
                    <Link href="/login">Log in</Link>
                  </Button>
                </>
              )}
              <Button asChild size="lg" variant="ghost">
                <Link href="/famous">Explore famous profiles</Link>
              </Button>
            </motion.div>

            <div className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-400" /> Private evidence, never public
              </span>
              <span className="inline-flex items-center gap-2">
                <Trophy className="h-4 w-4 text-violetx-300" /> XP only after human approval
              </span>
              <span className="inline-flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-300" /> Immutable, auditable XP ledger
              </span>
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
            className="relative mx-auto w-full max-w-md"
          >
            <div className="glow-ring relative overflow-hidden rounded-3xl border border-white/[0.07] bg-surface-900/90 p-6">
              <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-violetx-600/30 blur-3xl" />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-violetx-500 to-indigo-600 font-display text-lg font-bold text-white">7</span>
                  <div>
                    <p className="text-sm font-semibold">Level 7</p>
                    <p className="text-xs text-muted-foreground">Rising Builder</p>
                  </div>
                </div>
                <span className="rounded-lg bg-violetx-500/15 px-2.5 py-1 text-xs font-semibold text-violetx-200">1,240 XP</span>
              </div>

              <div className="mt-5">
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>Level 7</span>
                  <span>Level 8 · 1,720 XP</span>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/[0.06]">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: "52%" }}
                    transition={{ duration: 1.2, delay: 0.5, ease: "easeOut" }}
                    className="h-full rounded-full bg-gradient-to-r from-violetx-500 to-indigo-400"
                  />
                </div>
              </div>

              <div className="mt-6 space-y-3">
                {[
                  { title: "Shipped a personal finance app", xp: "+214 XP", tag: "Technology", delay: 0.75 },
                  { title: "Completed a half marathon", xp: "+138 XP", tag: "Fitness", delay: 0.9 },
                  { title: "Merged 5 open-source pull requests", xp: "+121 XP", tag: "Technology", delay: 1.05 },
                ].map((row) => (
                  <motion.div
                    key={row.title}
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.5, delay: row.delay }}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.03] px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{row.title}</p>
                      <p className="text-[11px] text-muted-foreground">{row.tag} · Approved</p>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-violetx-200">{row.xp}</span>
                  </motion.div>
                ))}
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-white/[0.05] pt-4 text-[11px] text-muted-foreground">
                <span>Sample progression card</span>
                <span>Evidence stays private</span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
