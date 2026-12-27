import { api, ok } from "@/lib/api";
import { requireAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { forbidden, notFound } from "@/lib/errors";

export const DELETE = api<{ params: Promise<{ id: string }> }>(async (_req, { params }) => {
  const auth = await requireAuth();
  const { id } = await params;
  const store = await getStore();
  const comment = await store.getComment(id);
  if (!comment) throw notFound("Comment not found.");
  const canModerate = auth.profile.role === "moderator" || auth.profile.role === "admin";
  if (comment.user_id !== auth.id && !canModerate) throw forbidden("You can only delete your own comments.");
  const updated = await store.setCommentStatus(id, "removed");
  if (canModerate && comment.user_id !== auth.id) {
    await store.addAuditLog(auth.id, "comment.removed", "comment", id, {});
  }
  return ok({ comment: updated });
});
