import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  FileText,
  Link2,
  Lock,
  MessageCircle,
  ShieldAlert,
  Sparkles,
  XCircle,
} from "lucide-react";
import { CommentSection } from "@/components/comment-section";
import { FollowButton } from "@/components/follow-button";
import { ReactionBar } from "@/components/reaction-bar";
import { ReportDialog } from "@/components/report-dialog";
import { UserAvatar } from "@/components/user-avatar";
import { WithdrawButton } from "@/components/achievements/withdraw-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { formatDate, formatDateTime, statusLabel } from "@/lib/utils";
import { XP_WEIGHTS } from "@/lib/xp";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  try {
    const store = await getStore();
    const achievement = await store.getAchievement(id);
    if (achievement && achievement.status === "approved" && achievement.visibility === "public") {
      return { title: achievement.title, description: achievement.description.slice(0, 150) };
    }
  } catch {
    // fall through
  }
  return { title: "Achievement" };
}

const DIMENSIONS: { key: "score_difficulty" | "score_impact" | "score_consistency" | "score_originality" | "score_evidence"; label: string; weight: number }[] = [
  { key: "score_difficulty", label: "Difficulty", weight: XP_WEIGHTS.difficulty },
  { key: "score_impact", label: "Impact", weight: XP_WEIGHTS.impact },
  { key: "score_consistency", label: "Consistency", weight: XP_WEIGHTS.consistency },
  { key: "score_originality", label: "Originality", weight: XP_WEIGHTS.originality },
  { key: "score_evidence", label: "Evidence quality", weight: XP_WEIGHTS.evidence },
];

export default async function AchievementDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await getAuth();
  const store = await getStore();

  let detail;
  try {
    detail = await store.getAchievementDetail(id, auth?.profile ?? null);
  } catch {
    notFound();
  }

  const { achievement: a, author, category, type, skills, evidence, reviews, comments, canViewEvidence, canReview } = detail;
  const isOwner = auth?.id === a.user_id;
  const signedIn = Boolean(auth);
  const isPrivileged = Boolean(auth && ["reviewer", "moderator", "admin"].includes(auth.profile.role));
  const isPublicView = a.status === "approved" && a.visibility === "public";
  const accent = category?.accent ?? "#8b5cf6";

  const aiReviews = reviews.filter((r) => r.kind === "ai").sort((x, y) => y.created_at.localeCompare(x.created_at));
  const latestAi = aiReviews[0] ?? null;
  const humanReviews = reviews.filter((r) => r.kind === "human").sort((x, y) => y.created_at.localeCompare(x.created_at));
  const latestHuman = humanReviews[0] ?? null;
  const documents = evidence.filter((e) => e.kind === "document");
  const links = evidence.filter((e) => e.kind === "link");
  const showAi = (isOwner || isPrivileged) && latestAi;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href={isOwner ? "/achievements" : "/dashboard"} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> {isOwner ? "My achievements" : "Back"}
      </Link>

      <article className="surface relative overflow-hidden p-6 sm:p-8" style={{ boxShadow: `0 40px 90px -60px ${accent}` }}>
        <span className="pointer-events-none absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }} />
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" style={{ color: accent }}>
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: accent }} /> {category?.name}
          </Badge>
          {type ? <Badge variant="secondary">{type.name}</Badge> : null}
          {a.status !== "approved" ? (
            <Badge variant={a.status === "more_evidence" ? "warning" : a.status === "rejected" ? "danger" : "info"}>{statusLabel(a.status)}</Badge>
          ) : null}
          {a.visibility === "private" ? <Badge variant="secondary">Private</Badge> : null}
        </div>

        <h1 className="mt-4 font-display text-2xl font-bold leading-tight tracking-tight sm:text-3xl">{a.title}</h1>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <Link href={`/@${author.username}`} className="flex items-center gap-3">
            <UserAvatar name={author.display_name} src={author.avatar_url} className="h-10 w-10" />
            <div>
              <div className="text-sm font-semibold">{author.display_name}</div>
              <div className="text-xs text-muted-foreground">@{author.username} · Level {author.level}</div>
            </div>
          </Link>
          {signedIn && !isOwner ? <FollowButton userId={author.id} initialFollowing={detail.viewerFollowing} size="sm" /> : null}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5" /> Completed {formatDate(a.completed_on)}
          </span>
          <span>Submitted {formatDate(a.created_at)}</span>
          {a.external_url ? (
            <a href={a.external_url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-violetx-300 hover:underline">
              <ExternalLink className="h-3.5 w-3.5" /> Proof link
            </a>
          ) : null}
        </div>

        <div className="mt-6 whitespace-pre-wrap text-[15px] leading-relaxed text-foreground/90">{a.description}</div>

        {skills.length > 0 ? (
          <div className="mt-5 flex flex-wrap gap-2">
            {skills.map((s) => (
              <span key={s.id} className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1 text-xs text-muted-foreground">
                {s.name}
              </span>
            ))}
          </div>
        ) : null}

        {a.status === "approved" && a.awarded_xp !== null ? (
          <div className="mt-7 rounded-2xl border border-violetx-500/25 bg-violetx-500/[0.08] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-violetx-100">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Verified by a human reviewer
              </div>
              <div className="text-right">
                <span className="font-display text-2xl font-bold text-violetx-200">+{a.awarded_xp} XP</span>
                <p className="text-[11px] text-muted-foreground">
                  {type ? `${type.name} · base ${type.base_xp} XP` : ""} · score {a.score_total}/100
                </p>
              </div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-5">
              {DIMENSIONS.map((d) => {
                const value = a[d.key] ?? 0;
                return (
                  <div key={d.key}>
                    <div className="flex justify-between text-[11px] text-muted-foreground">
                      <span>{d.label}</span>
                      <span className="font-semibold text-foreground/90">{value}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                      <div className="h-full rounded-full bg-gradient-to-r from-violetx-500 to-indigo-400" style={{ width: `${value}%` }} />
                    </div>
                    <p className="mt-1 text-[10px] text-muted-foreground/70">weight {Math.round(d.weight * 100)}%</p>
                  </div>
                );
              })}
            </div>
            {a.xp_awarded_at ? <p className="mt-3 text-[11px] text-muted-foreground">Awarded {formatDateTime(a.xp_awarded_at)}. Recorded in the append-only XP ledger.</p> : null}
          </div>
        ) : null}

        {isPublicView ? (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.05] pt-5">
            <ReactionBar
              achievementId={a.id}
              initialCounts={detail.reactions}
              initialReaction={detail.viewerReaction}
              signedIn={signedIn}
              canReact={signedIn && !isOwner}
            />
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <MessageCircle className="h-3.5 w-3.5" /> {comments.length} comments
              {signedIn && !isOwner ? <ReportDialog targetType="achievement" targetId={a.id} /> : null}
            </div>
          </div>
        ) : null}
      </article>

      {/* Owner / staff notices */}
      {latestHuman && a.status === "more_evidence" ? (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.08] p-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-amber-200">
            <AlertTriangle className="h-4 w-4" /> The reviewer asked for more evidence
          </p>
          <p className="mt-2 whitespace-pre-wrap text-sm text-amber-100/90">{latestHuman.notes}</p>
          <p className="mt-2 text-xs text-amber-100/70">Add evidence below and it returns to the review queue automatically.</p>
        </div>
      ) : null}
      {latestHuman && a.status === "rejected" ? (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/[0.08] p-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-rose-200">
            <XCircle className="h-4 w-4" /> This achievement was not approved
          </p>
          <p className="mt-2 whitespace-pre-wrap text-sm text-rose-100/90">{latestHuman.notes}</p>
        </div>
      ) : null}

      {showAi ? (
        <section className="surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
              <Sparkles className="h-4 w-4 text-violetx-300" /> AI-assisted pre-assessment
            </h2>
            <Badge variant="secondary">{latestAi.engine ?? "ai"}</Badge>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Advisory only. AI does not verify or authenticate documents. A human reviewer makes the decision.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              ["Difficulty", latestAi.difficulty],
              ["Impact", latestAi.impact],
              ["Consistency", latestAi.consistency],
              ["Originality", latestAi.originality],
              ["Evidence", latestAi.evidence_quality],
            ].map(([label, value]) => (
              <div key={label as string} className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
                <p className="text-[11px] text-muted-foreground">{label}</p>
                <p className="mt-0.5 font-display text-lg font-bold text-violetx-100">{value ?? "—"}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 space-y-2 text-xs">
            <p className="text-muted-foreground">
              Recommendation: <span className="font-semibold text-foreground">{latestAi.decision.replace("_", " ")}</span> · Confidence:{" "}
              {Math.round((latestAi.confidence ?? 0) * 100)}%
            </p>
            {(latestAi.missing_evidence ?? []).length > 0 ? (
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-3">
                <p className="font-semibold text-amber-200">Suggested evidence</p>
                <ul className="mt-1 list-disc pl-4 text-amber-100/85">
                  {latestAi.missing_evidence.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {(latestAi.fraud_flags ?? []).length > 0 ? (
              <div className="rounded-xl border border-rose-500/25 bg-rose-500/[0.06] p-3">
                <p className="flex items-center gap-1.5 font-semibold text-rose-200">
                  <ShieldAlert className="h-3.5 w-3.5" /> Flags for review
                </p>
                <ul className="mt-1 list-disc pl-4 text-rose-100/85">
                  {latestAi.fraud_flags.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <p className="leading-relaxed text-muted-foreground">{latestAi.notes}</p>
          </div>
        </section>
      ) : null}

      {/* Evidence (private) */}
      {canViewEvidence ? (
        <section className="surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold">Evidence</h2>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] px-2.5 py-1 text-[11px] text-muted-foreground">
              <Lock className="h-3 w-3" /> Private — only you and reviewers
            </span>
          </div>
          {documents.length === 0 && links.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">No evidence attached yet.</p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {documents.map((doc) => (
                <a
                  key={doc.id}
                  href={`/api/evidence/${doc.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3 transition-colors hover:border-violetx-500/30 hover:bg-white/[0.04]"
                >
                  <FileText className="h-4 w-4 shrink-0 text-violetx-300" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">{doc.file_name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {doc.mime_type} · {doc.size_bytes ? `${(doc.size_bytes / 1024).toFixed(0)} KB` : ""} · uploaded {formatDate(doc.created_at)}
                    </p>
                  </div>
                  <ExternalLink className="h-4 w-4 text-muted-foreground" />
                </a>
              ))}
              {links.map((link) => (
                <a
                  key={link.id}
                  href={`/api/evidence/${link.id}`}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3 transition-colors hover:border-violetx-500/30 hover:bg-white/[0.04]"
                >
                  <Link2 className="h-4 w-4 shrink-0 text-violetx-300" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">{link.file_name}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{link.url}</p>
                  </div>
                  <ExternalLink className="h-4 w-4 text-muted-foreground" />
                </a>
              ))}
            </div>
          )}

          {isOwner && ["submitted", "under_review", "more_evidence"].includes(a.status) ? (
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Button asChild variant="secondary" size="sm">
                <Link href={`/achievements/${a.id}/evidence`}>Add more evidence</Link>
              </Button>
              <WithdrawButton achievementId={a.id} />
            </div>
          ) : null}
          <p className="mt-3 text-[11px] text-muted-foreground">
            Evidence files are served through short-lived, permission-checked links. Links inside this section open the original source.
          </p>
        </section>
      ) : null}

      {isOwner && ["submitted", "under_review", "more_evidence"].includes(a.status) ? (
        <div className="flex items-center justify-between rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
          <p className="text-xs text-muted-foreground">You can add documents while this achievement is in review or when a reviewer requests more evidence.</p>
          <WithdrawButton achievementId={a.id} />
        </div>
      ) : null}

      {canReview ? (
        <div className="rounded-2xl border border-violetx-500/30 bg-violetx-500/[0.08] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-violetx-100">You have reviewer permissions for this achievement.</p>
            <Button asChild size="sm">
              <Link href={`/admin/review/${a.id}`}>Open review console</Link>
            </Button>
          </div>
        </div>
      ) : null}

      {a.status === "approved" && a.visibility === "public" ? (
        <div className="surface p-5 sm:p-6">
          <CommentSection achievementId={a.id} initialComments={comments} currentUserId={auth?.id ?? null} canComment />
        </div>
      ) : null}
    </div>
  );
}
