import { z } from "zod";
import { api, ok, readJson } from "@/lib/api";
import { requireModerator } from "@/lib/auth/session";
import { getStore } from "@/lib/data";

const schema = z.object({ status: z.enum(["visible", "hidden", "removed"]) });

export const PATCH = api<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const auth = await requireModerator();
  const { id } = await params;
  const body = await readJson(req, schema);
  const store = await getStore();
  const comment = await store.setCommentStatus(id, body.status);
  await store.addAuditLog(auth.id, "comment.moderated", "comment", id, { status: body.status });
  return ok({ comment });
});
