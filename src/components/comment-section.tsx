"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { CommentWithAuthor } from "@/lib/data/store-types";
import { ReportDialog } from "@/components/report-dialog";
import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/client";
import { timeAgo } from "@/lib/utils";

export function CommentSection({
  achievementId,
  initialComments,
  currentUserId,
  canComment,
}: {
  achievementId: string;
  initialComments: CommentWithAuthor[];
  currentUserId: string | null;
  canComment: boolean;
}) {
  const [comments, setComments] = useState(initialComments);
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUserId) {
      window.location.href = "/login";
      return;
    }
    if (body.trim().length === 0 || pending) return;
    setPending(true);
    try {
      const res = await apiFetch<{ comment: CommentWithAuthor }>(`/api/achievements/${achievementId}/comments`, {
        json: { body: body.trim() },
      });
      setComments((prev) => [...prev, res.comment]);
      setBody("");
      toast.success("Comment posted.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not post the comment.";
      toast.error(message);
      if (/signed in/i.test(message)) window.location.href = "/login";
    } finally {
      setPending(false);
    }
  }

  async function remove(id: string) {
    try {
      await apiFetch(`/api/comments/${id}`, { method: "DELETE" });
      setComments((prev) => prev.filter((c) => c.id !== id));
      toast.success("Comment deleted.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete the comment.");
    }
  }

  return (
    <section className="space-y-4">
      <h2 className="font-display text-lg font-semibold">Comments <span className="text-sm font-normal text-muted-foreground">({comments.length})</span></h2>

      {canComment ? (
        <form onSubmit={submit} className="space-y-2">
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={currentUserId ? "Share support, ask a question or give useful feedback…" : "Sign in to comment."}
            maxLength={600}
            disabled={!currentUserId || pending}
            className="min-h-[80px]"
          />
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">{body.length}/600</span>
            <Button type="submit" size="sm" disabled={pending || body.trim().length === 0 || !currentUserId}>
              {pending ? <Loader2 className="animate-spin" /> : <Send />} Post comment
            </Button>
          </div>
        </form>
      ) : (
        <p className="surface p-4 text-sm text-muted-foreground">Comments are turned off for this achievement.</p>
      )}

      {comments.length === 0 ? (
        <p className="text-sm text-muted-foreground">No comments yet. Be the first to respond.</p>
      ) : (
        <ul className="space-y-3">
          {comments.map((c) => (
            <li key={c.id} className="surface p-4">
              <div className="flex items-start gap-3">
                <Link href={`/@${c.author.username}`}>
                  <UserAvatar name={c.author.display_name} src={c.author.avatar_url} className="h-8 w-8" />
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Link href={`/@${c.author.username}`} className="font-semibold text-foreground hover:text-violetx-200">
                      {c.author.display_name}
                    </Link>
                    <span>@{c.author.username}</span>
                    <span>·</span>
                    <span>{timeAgo(c.created_at)}</span>
                    {c.status !== "visible" ? <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-rose-300">{c.status}</span> : null}
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap break-words text-sm text-foreground/90">{c.body}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  {currentUserId === c.user_id ? (
                    <button
                      type="button"
                      onClick={() => void remove(c.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  ) : currentUserId ? (
                    <ReportDialog targetType="comment" targetId={c.id} compact label="Report" />
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
