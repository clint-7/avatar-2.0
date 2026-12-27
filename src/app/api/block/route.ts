import { z } from "zod";
import { api, ok, readJson } from "@/lib/api";
import { requireAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { rateLimit } from "@/lib/rate-limit";

const schema = z.object({
  userId: z.string().min(1),
  action: z.enum(["block", "unblock"]),
});

export const POST = api(async (req) => {
  const auth = await requireAuth();
  rateLimit(`block:${auth.id}`, 30, 10 * 60 * 1000);
  const body = await readJson(req, schema);
  const store = await getStore();
  const result = body.action === "block" ? await store.blockUser(auth.id, body.userId) : await store.unblockUser(auth.id, body.userId);
  return ok(result);
});
