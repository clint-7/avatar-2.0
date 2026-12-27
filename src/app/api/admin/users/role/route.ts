import { api, ok, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { rateLimit } from "@/lib/rate-limit";
import { roleUpdateSchema } from "@/lib/validation";

export const POST = api(async (req) => {
  const auth = await requireAdmin();
  rateLimit(`role-change:${auth.id}`, 30, 10 * 60 * 1000);
  const body = await readJson(req, roleUpdateSchema);
  const store = await getStore();
  const profile = await store.setUserRole(body.user_id, body.role, auth.id);
  return ok({ profile });
});
