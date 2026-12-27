import { z } from "zod";
import { api, ok, readJson } from "@/lib/api";
import { requireOnboarded } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { rateLimit } from "@/lib/rate-limit";

const schema = z.object({ type: z.enum(["clap", "fire", "inspired", "respect"]) });

export const POST = api<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const auth = await requireOnboarded();
  const { id } = await params;
  rateLimit(`react:${auth.id}`, 60, 10 * 60 * 1000);
  const body = await readJson(req, schema);
  const store = await getStore();
  const result = await store.toggleReaction(auth.id, id, body.type);
  return ok(result);
});
