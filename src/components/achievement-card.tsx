import Link from "next/link";
import { CalendarDays, CheckCircle2, Clock, ExternalLink, XCircle, MessageCircle, FileQuestion } from "lucide-react";
import type { FeedItem } from "@/lib/data/store-types";
import { Badge } from "@/components/ui/badge";
import { ReactionBar } from "@/components/reaction-bar";
import { UserAvatar } from "@/components/user-avatar";
import { formatDate, statusLabel, timeAgo } from "@/lib/utils";

const STATUS_VARIANT: Record<string, "success" | "warning" | "danger" | "info" | "secondary"> = {
  approved: "success",
  submitted: "info",
  under_review: "warning",
  more_evidence: "warning",
  rejected: "danger",
  withdrawn: "secondary",
};

const STATUS_ICON: Record<string, typeof CheckCircle2> = {
  approved: CheckCircle2,
  submitted: Clock,
  under_review: Clock,
  more_evidence: FileQuestion,
  rejected: XCircle,
  withdrawn: XCircle,
};

export function AchievementCard({
  item,
  signedIn,
  viewerId = null,
  showAuthor = true,
  showReaction = true,
}: {
  item: FeedItem;
  signedIn: boolean;
  viewerId?: string | null;
  showAuthor?: boolean;
  showReaction?: boolean;
}) {
  const { achievement: a, author, category, type } = item;
  const StatusIcon = STATUS_ICON[a.status] ?? Clock;
  const accent = category?.accent ?? "#8b5cf6";

  return (
    <article
      className="surface surface-hover group relative overflow-hidden p-5 transition-transform sm:p-6"
      style={{ boxShadow: `inset 0 1px 0 0 rgba(255,255,255,0.03), 0 20px 50px -30px ${accent}55` }}
    >
      <span className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-60" style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }} />
      <div className="flex items-start justify-between gap-4">
        {showAuthor ? (
          <Link href={`/@${author.username}`} className="flex min-w-0 items-center gap-3">
            <UserAvatar name={author.display_name} src={author.avatar_url} className="h-10 w-10" />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-foreground group-hover:text-violetx-100">{author.display_name}</div>
              <div className="truncate text-xs text-muted-foreground">
                @{author.username} · Level {author.level}
              </div>
            </div>
          </Link>
        ) : (
          <span className="text-xs text-muted-foreground">{formatDate(a.created_at)}</span>
        )}
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          {a.visibility === "private" ? <Badge variant="secondary">Private</Badge> : null}
          {a.status !== "approved" ? (
            <Badge variant={STATUS_VARIANT[a.status] ?? "secondary"}>
              <StatusIcon className="h-3 w-3" /> {statusLabel(a.status)}
            </Badge>
          ) : null}
          <Badge variant="secondary" className="border-0 bg-white/[0.04]" style={{ color: accent }}>
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: accent }} />
            {category?.name ?? "Achievement"}
          </Badge>
        </div>
      </div>

      <Link href={`/achievements/${a.id}`} className="mt-4 block">
        <h3 className="font-display text-lg font-semibold leading-snug text-white transition-colors group-hover:text-violetx-200 sm:text-xl">{a.title}</h3>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{a.description}</p>
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {item.skills.map((s) => (
          <span key={s.id} className="rounded-lg border border-white/[0.06] bg-white/[0.03] px-2 py-1 text-[11px] text-muted-foreground">
            {s.name}
          </span>
        ))}
        {type ? <span className="text-[11px] text-muted-foreground/70">{type.name}</span> : null}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.05] pt-4">
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5" /> {formatDate(a.completed_on)}
          </span>
          {showAuthor ? <span>{timeAgo(a.created_at)}</span> : null}
          {a.awarded_xp !== null && a.status === "approved" ? (
            <span className="rounded-lg bg-violetx-500/15 px-2 py-0.5 font-semibold text-violetx-200">+{a.awarded_xp} XP</span>
          ) : null}
          {a.external_url ? (
            <a href={a.external_url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-violetx-300 hover:underline">
              <ExternalLink className="h-3 w-3" /> Link
            </a>
          ) : null}
        </div>
        {showReaction ? (
          <ReactionBar
            achievementId={a.id}
            initialReaction={item.viewerReacted ? "clap" : null}
            totalCount={item.reactions}
            compact
            signedIn={signedIn}
            canReact={a.status === "approved" && a.visibility === "public" && viewerId !== a.user_id}
            commentCount={item.comments}
          />
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <MessageCircle className="h-3.5 w-3.5" /> {item.comments}
          </span>
        )}
      </div>
    </article>
  );
}
