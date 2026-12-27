"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, CheckCircle2, Loader2, Plus, Repeat2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import type { MissionWithState } from "@/lib/data/store-types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/client";
import { timeAgo } from "@/lib/utils";

interface CompleteResult {
  userMission: { id: string; xp_awarded: number; completed_at: string };
  xpAwarded: number;
  leveledUp: boolean;
  newLevel: number;
}

export function MissionsBoard({
  missions,
  hasVerifiedXp,
  dailyCap,
  weeklyCap,
  skillNames,
}: {
  missions: MissionWithState[];
  hasVerifiedXp: boolean;
  dailyCap: number;
  weeklyCap: number;
  skillNames: Record<string, string>;
}) {
  const router = useRouter();
  const [openId, setOpenId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [proof, setProof] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<CompleteResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const daily = missions.filter((m) => m.cadence === "daily");
  const weekly = missions.filter((m) => m.cadence === "weekly");
  const dailyDone = daily.filter((m) => m.completed).length;
  const weeklyDone = weekly.filter((m) => m.completed).length;
  const activeMission = missions.find((m) => m.id === openId) ?? null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeMission || pending) return;
    setPending(true);
    setError(null);
    try {
      const res = await apiFetch<CompleteResult>("/api/missions/complete", {
        json: { mission_id: activeMission.id, note, proof_url: proof.trim() || undefined },
      });
      setResult(res);
      setOpenId(null);
      setNote("");
      setProof("");
      if (res.xpAwarded > 0) {
        toast.success(res.leveledUp ? `Mission complete! Level up to ${res.newLevel}!` : `Mission complete! +${res.xpAwarded} XP`);
      } else {
        toast.success("Mission logged. Mission XP unlocks after your first verified achievement.");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete the mission.");
    } finally {
      setPending(false);
    }
  }

  function renderSection(title: string, icon: React.ReactNode, items: MissionWithState[], done: number, cap: number, period: string) {
    return (
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
            {icon} {title}
          </h2>
          <Badge variant="secondary">
            {done}/{cap} completed · {period}
          </Badge>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((m) => (
            <div key={m.id} className={`surface p-5 ${m.completed ? "border-emerald-500/20" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold">{m.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{m.description}</p>
                </div>
                <span className="shrink-0 rounded-lg bg-violetx-500/15 px-2 py-1 text-xs font-semibold text-violetx-200">+{m.xpReward} XP</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                <span className="rounded-lg border border-white/[0.06] px-2 py-0.5">{period}</span>
                {m.skill_id && skillNames[m.skill_id] ? <span className="rounded-lg border border-white/[0.06] px-2 py-0.5">Skill: {skillNames[m.skill_id]}</span> : null}
              </div>
              <div className="mt-4 border-t border-white/[0.05] pt-3.5">
                {m.completed && m.userMission ? (
                  <div className="space-y-1.5">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Completed {timeAgo(m.userMission.completed_at)} · +{m.userMission.xp_awarded} XP
                    </p>
                    <p className="line-clamp-2 text-xs text-muted-foreground">“{m.userMission.note}”</p>
                  </div>
                ) : (
                  <Dialog
                    open={openId === m.id}
                    onOpenChange={(open) => {
                      setOpenId(open ? m.id : null);
                      setError(null);
                    }}
                  >
                    <DialogTrigger asChild>
                      <Button size="sm" variant="secondary" className="w-full">
                        <Plus /> Complete mission
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>{m.title}</DialogTitle>
                        <DialogDescription>{m.description}</DialogDescription>
                      </DialogHeader>
                      <form onSubmit={submit} className="space-y-4">
                        <div className="space-y-1.5">
                          <Label htmlFor="mission-note">What did you do?</Label>
                          <Textarea
                            id="mission-note"
                            required
                            minLength={20}
                            maxLength={600}
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            placeholder="Describe the concrete activity. Minimum 20 characters. Repeated or trivial entries are limited."
                          />
                          <p className="text-right text-[11px] text-muted-foreground">{note.length}/600</p>
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="mission-proof">Proof link (optional)</Label>
                          <Input id="mission-proof" type="url" value={proof} onChange={(e) => setProof(e.target.value)} placeholder="https://…" />
                        </div>
                        {!hasVerifiedXp ? (
                          <p className="rounded-xl border border-amber-500/25 bg-amber-500/[0.08] px-3 py-2 text-xs text-amber-200">
                            Mission XP unlocks after your first approved achievement. You can still log the mission now.
                          </p>
                        ) : null}
                        {error ? <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{error}</p> : null}
                        <DialogFooter>
                          <Button type="button" variant="secondary" onClick={() => setOpenId(null)}>
                            Cancel
                          </Button>
                          <Button type="submit" disabled={pending || note.trim().length < 20}>
                            {pending ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Log completion
                          </Button>
                        </DialogFooter>
                      </form>
                    </DialogContent>
                  </Dialog>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-8">
      {result && result.xpAwarded > 0 ? (
        <div className="rounded-2xl border border-violetx-500/30 bg-violetx-500/[0.1] px-4 py-3 text-sm text-violetx-100">
          Last mission: +{result.xpAwarded} XP{result.leveledUp ? ` · leveled up to ${result.newLevel}` : ""}. Mission XP is not counted on verified-XP leaderboards.
        </div>
      ) : null}

      {!hasVerifiedXp ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/[0.07] p-4 text-sm text-amber-100/90">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <p>
            Missions log consistent activity, but their small XP reward unlocks only after your first approved achievement. This stops
            throwaway accounts from farming XP with trivial actions.
          </p>
        </div>
      ) : null}

      {renderSection("Daily missions", <CalendarClock className="h-4 w-4 text-violetx-300" />, daily, dailyDone, dailyCap, "today")}
      {renderSection("Weekly missions", <Repeat2 className="h-4 w-4 text-violetx-300" />, weekly, weeklyDone, weeklyCap, "this week")}
    </div>
  );
}
