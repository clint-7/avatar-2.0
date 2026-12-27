import { api, ok, readJson } from "@/lib/api";
import { requireOnboarded } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { rateLimit } from "@/lib/rate-limit";
import { commentSchema } from "@/lib/validation";

export const POST = api<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const auth = await requireOnboarded();
  const { id } = await params;
  rateLimit(`comment:${auth.id}`, 20, 10 * 60 * 1000);
  const body = await readJson(req, commentSchema);
  const store = await getStore();
  const comment = await store.addComment(auth.id, id, body.body);
  return ok({ comment }, 201);
});
