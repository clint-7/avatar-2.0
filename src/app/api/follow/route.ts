import { z } from "zod";
import { api, ok, readJson } from "@/lib/api";
import { requireOnboarded } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { rateLimit } from "@/lib/rate-limit";

const schema = z.object({
  userId: z.string().min(1),
  action: z.enum(["follow", "unfollow"]),
});

export const POST = api(async (req) => {
  const auth = await requireOnboarded();
  rateLimit(`follow:${auth.id}`, 60, 10 * 60 * 1000);
  const body = await readJson(req, schema);
  const store = await getStore();
  const result = body.action === "follow" ? await store.follow(auth.id, body.userId) : await store.unfollow(auth.id, body.userId);
  return ok(result);
});
