"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, ExternalLink, FileText, Link2, Loader2, Sparkles, XCircle } from "lucide-react";
import { toast } from "sonner";
import type { AchievementDetail, ReviewDecisionResult } from "@/lib/data/store-types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/client";
import { formatDate, formatDateTime } from "@/lib/utils";
import { computeScore, computeXpAward } from "@/lib/xp-client";

const DIMS: { key: "difficulty" | "impact" | "consistency" | "originality" | "evidence_quality"; label: string; weight: number; aiKey: "difficulty" | "impact" | "consistency" | "originality" | "evidence_quality" }[] = [
  { key: "difficulty", label: "Difficulty", weight: 25, aiKey: "difficulty" },
  { key: "impact", label: "Impact", weight: 25, aiKey: "impact" },
  { key: "consistency", label: "Consistency", weight: 15, aiKey: "consistency" },
  { key: "originality", label: "Originality", weight: 20, aiKey: "originality" },
  { key: "evidence_quality", label: "Evidence quality", weight: 15, aiKey: "evidence_quality" },
];

type Scores = Record<(typeof DIMS)[number]["key"], number>;
type Decision = "approve" | "reject" | "request_evidence";

export function ReviewConsole({ detail, reviewerName }: { detail: AchievementDetail; reviewerName: string }) {
  const router = useRouter();
  const { achievement: a, author, category, type, skills, evidence, reviews } = detail;
  const ai = reviews
    .filter((r) => r.kind === "ai")
    .sort((x, y) => y.created_at.localeCompare(x.created_at))[0];
  const humanReviews = reviews.filter((r) => r.kind === "human").sort((x, y) => y.created_at.localeCompare(x.created_at));

  const baseXp = type?.base_xp ?? 0;
  const [scores, setScores] = useState<Scores>({
    difficulty: ai?.difficulty ?? 60,
    impact: ai?.impact ?? 55,
    consistency: ai?.consistency ?? 60,
    originality: ai?.originality ?? 55,
    evidence_quality: ai?.evidence_quality ?? 60,
  });
  const [notes, setNotes] = useState("");
  const [pending, setPending] = useState<Decision | null>(null);
  const [result, setResult] = useState<ReviewDecisionResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const forEngine = {
    difficulty: scores.difficulty,
    impact: scores.impact,
    consistency: scores.consistency,
    originality: scores.originality,
    evidence: scores.evidence_quality,
  };
  const weighted = computeScore(forEngine);
  const estimatedXp = computeXpAward(baseXp, forEngine);
  const decided = a.status === "approved" || a.status === "withdrawn";

  async function submit(decision: Decision) {
    if (notes.trim().length < 3) {
      setError("Add a reviewer note (at least 3 characters).");
      return;
    }
    setPending(decision);
    setError(null);
    try {
      const res = await apiFetch<ReviewDecisionResult>(`/api/admin/achievements/${a.id}/decision`, {
        json: {
          decision,
          difficulty: scores.difficulty,
          impact: scores.impact,
          consistency: scores.consistency,
          originality: scores.originality,
          evidence_quality: scores.evidence_quality,
          notes: notes.trim(),
        },
      });
      setResult(res);
      if (decision === "approve") {
        toast.success(res.alreadyProcessed ? "This achievement was already approved." : `Approved. +${res.xpAwarded} XP awarded${res.leveledUp ? ` — level up to ${res.newLevel}!` : ""}.`);
      } else {
        toast.success(decision === "reject" ? "Achievement rejected." : "More evidence requested.");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the decision.");
    } finally {
      setPending(null);
    }
  }

  if (result) {
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-400" /> Decision recorded
            </CardTitle>
            <CardDescription>
              {result.review.decision === "approve"
                ? "The achievement is approved and XP was written to the ledger."
                : result.review.decision === "reject"
                  ? "The achievement was rejected. No XP was awarded."
                  : "More evidence was requested. No XP was awarded."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p>
              <span className="text-muted-foreground">Achievement:</span> {result.achievement.title}
            </p>
            <p>
              <span className="text-muted-foreground">Author:</span> @{author.username}
            </p>
            {result.review.decision === "approve" ? (
              <>
                <p>
                  <span className="text-muted-foreground">XP awarded:</span> <span className="font-semibold text-violetx-200">+{result.xpAwarded}</span>
                  {result.alreadyProcessed ? " (already approved earlier — no duplicate award)" : ""}
                </p>
                <p>
                  <span className="text-muted-foreground">Author level:</span> {result.previousLevel} → {result.newLevel}
                  {result.leveledUp ? " (level up)" : ""}
                </p>
              </>
            ) : null}
            <div className="flex flex-wrap gap-2 pt-2">
              <Button asChild>
                <Link href="/admin/review">Back to queue</Link>
              </Button>
              <Button asChild variant="secondary">
                <Link href={`/achievements/${a.id}`}>View achievement page</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Link href="/admin/review" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Review queue
      </Link>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        {/* Left: submission + evidence */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary" style={{ color: category?.accent }}>
                  {category?.name}
                </Badge>
                <Badge variant="secondary">{type?.name}</Badge>
                <Badge variant={a.status === "approved" ? "success" : a.status === "rejected" ? "danger" : a.status === "more_evidence" ? "warning" : "info"}>
                  {a.status.replace("_", " ")}
                </Badge>
              </div>
              <CardTitle className="mt-2 text-xl">{a.title}</CardTitle>
              <CardDescription>
                By{" "}
                <Link href={`/@${author.username}`} className="text-violetx-300 hover:underline">
                  {author.display_name} (@{author.username})
                </Link>{" "}
                · Level {author.level} · completed {formatDate(a.completed_on)} · submitted {formatDateTime(a.created_at)}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">{a.description}</p>
              <div className="flex flex-wrap gap-2 text-xs">
                {skills.map((s) => (
                  <span key={s.id} className="rounded-lg border border-white/[0.06] bg-white/[0.03] px-2 py-1 text-muted-foreground">
                    {s.name}
                  </span>
                ))}
                {a.external_url ? (
                  <a href={a.external_url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-violetx-300 hover:underline">
                    <ExternalLink className="h-3.5 w-3.5" /> {a.external_url.slice(0, 60)}
                  </a>
                ) : null}
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3 text-xs text-muted-foreground">
                Base XP for this type: <span className="font-semibold text-foreground/90">{baseXp}</span>. Maximum possible award:{" "}
                <span className="font-semibold text-foreground/90">{baseXp} XP</span> at score 100. XP is computed on the server from these stored values.
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FileText className="h-4 w-4 text-violetx-300" /> Private evidence ({evidence.length})
              </CardTitle>
              <CardDescription>Opens through a permission-checked, short-lived link. Never shown publicly.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {evidence.length === 0 ? (
                <p className="rounded-xl border border-amber-500/25 bg-amber-500/[0.07] px-3.5 py-3 text-sm text-amber-200">
                  No evidence was attached. Consider requesting evidence before approving.
                </p>
              ) : (
                evidence.map((e) =>
                  e.kind === "document" ? (
                    <a
                      key={e.id}
                      href={`/api/evidence/${e.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3 transition-colors hover:border-violetx-500/30"
                    >
                      <FileText className="h-4 w-4 shrink-0 text-violetx-300" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm">{e.file_name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {e.mime_type} · {e.size_bytes ? `${(e.size_bytes / 1024).toFixed(0)} KB` : ""} · uploaded {formatDate(e.created_at)}
                        </p>
                      </div>
                      <ExternalLink className="h-4 w-4 text-muted-foreground" />
                    </a>
                  ) : (
                    <a
                      key={e.id}
                      href={`/api/evidence/${e.id}`}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3 transition-colors hover:border-violetx-500/30"
                    >
                      <Link2 className="h-4 w-4 shrink-0 text-violetx-300" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm">{e.file_name}</p>
                        <p className="truncate text-[11px] text-muted-foreground">{e.url}</p>
                      </div>
                      <ExternalLink className="h-4 w-4 text-muted-foreground" />
                    </a>
                  ),
                )
              )}
            </CardContent>
          </Card>

          {ai ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
                  <span className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-violetx-300" /> AI pre-assessment
                  </span>
                  <Badge variant="secondary">{ai.engine ?? "ai"}</Badge>
                </CardTitle>
                <CardDescription>
                  Advisory only. It does not authenticate documents. Use the suggested scores as a starting point, then apply your own judgement.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {DIMS.map((d) => (
                    <div key={d.key} className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                      <p className="text-muted-foreground">{d.label}</p>
                      <p className="mt-0.5 font-display text-base font-bold text-violetx-100">{ai[d.aiKey] ?? "—"}</p>
                    </div>
                  ))}
                </div>
                <p className="text-muted-foreground">
                  Recommendation: <span className="font-semibold text-foreground">{ai.decision.replace("_", " ")}</span> · confidence{" "}
                  {Math.round((ai.confidence ?? 0) * 100)}%
                </p>
                {ai.missing_evidence.length > 0 ? (
                  <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-3">
                    <p className="font-semibold text-amber-200">Missing evidence</p>
                    <ul className="mt-1 list-disc pl-4 text-amber-100/85">
                      {ai.missing_evidence.map((m) => (
                        <li key={m}>{m}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {ai.fraud_flags.length > 0 ? (
                  <div className="rounded-xl border border-rose-500/25 bg-rose-500/[0.06] p-3">
                    <p className="font-semibold text-rose-200">Potential fraud indicators</p>
                    <ul className="mt-1 list-disc pl-4 text-rose-100/85">
                      {ai.fraud_flags.map((m) => (
                        <li key={m}>{m}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                <p className="leading-relaxed text-muted-foreground">{ai.notes}</p>
              </CardContent>
            </Card>
          ) : null}

          {humanReviews.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Previous reviewer notes</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {humanReviews.map((r) => (
                  <div key={r.id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                      <Badge variant={r.decision === "approve" ? "success" : r.decision === "reject" ? "danger" : "warning"}>{r.decision.replace("_", " ")}</Badge>
                      <span>{formatDateTime(r.created_at)}</span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-muted-foreground">{r.notes}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>

        {/* Right: decision form */}
        <div>
          <Card className="lg:sticky lg:top-24">
            <CardHeader>
              <CardTitle className="text-base">Reviewer decision</CardTitle>
              <CardDescription>
                Signed in as {reviewerName}. Self-approval is blocked on the server. Every decision is recorded in the audit log.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {decided ? (
                <p className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-3 text-sm text-muted-foreground">
                  This achievement is {a.status.replace("_", " ")}. No further decision is possible.
                </p>
              ) : (
                <>
                  <div className="space-y-4">
                    {DIMS.map((d) => (
                      <div key={d.key}>
                        <div className="flex items-center justify-between text-xs">
                          <Label htmlFor={`score-${d.key}`} className="normal-case tracking-normal text-foreground/90">
                            {d.label} <span className="text-muted-foreground">· {d.weight}%</span>
                          </Label>
                          <Input
                            id={`score-${d.key}`}
                            type="number"
                            min={0}
                            max={100}
                            value={scores[d.key]}
                            onChange={(e) => {
                              const v = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)));
                              setScores((p) => ({ ...p, [d.key]: v }));
                            }}
                            className="h-8 w-20 text-right text-xs"
                          />
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={scores[d.key]}
                          onChange={(e) => setScores((p) => ({ ...p, [d.key]: Number(e.target.value) }))}
                          className="mt-2 w-full accent-violet-500"
                          aria-label={`${d.label} score`}
                        />
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl border border-violet-500/30 bg-violetx-500/[0.1] p-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Weighted score</span>
                      <span className="font-display text-lg font-bold text-violetx-100">{weighted} / 100</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">XP on approval</span>
                      <span className="font-display text-lg font-bold text-violetx-200">+{estimatedXp}</span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-muted-foreground">
                      Preview only: {baseXp} base XP × {weighted} ÷ 100. The server recomputes this value when you approve.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="review-notes">Reviewer note (visible to the author)</Label>
                    <Textarea
                      id="review-notes"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      maxLength={2000}
                      required
                      placeholder="Explain the decision. For requests, say exactly which evidence is needed."
                      className="min-h-[100px]"
                    />
                  </div>
                </>
              )}

              {error ? <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200">{error}</p> : null}

              {!decided ? (
                <div className="space-y-2">
                  <Button className="w-full" disabled={pending !== null} onClick={() => void submit("approve")}>
                    {pending === "approve" ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Approve &amp; award {estimatedXp} XP
                  </Button>
                  <Button variant="secondary" className="w-full" disabled={pending !== null} onClick={() => void submit("request_evidence")}>
                    {pending === "request_evidence" ? <Loader2 className="animate-spin" /> : <FileText />} Request more evidence
                  </Button>
                  <Button variant="destructive" className="w-full" disabled={pending !== null} onClick={() => void submit("reject")}>
                    {pending === "reject" ? <Loader2 className="animate-spin" /> : <XCircle />} Reject
                  </Button>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
