import { z } from "zod";
import { api, ok, readJson } from "@/lib/api";
import { requireAuth } from "@/lib/auth/session";
import { logout } from "@/lib/auth/service";
import { getStore } from "@/lib/data";
import { badRequest } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";

const schema = z.object({ confirm: z.literal("DELETE") });

export const DELETE = api(async (req) => {
  const auth = await requireAuth();
  rateLimit(`delete-account:${auth.id}`, 3, 24 * 60 * 60 * 1000);
  const body = await readJson(req, schema).catch(() => {
    throw badRequest('Type "DELETE" to confirm.');
  });
  void body;
  const store = await getStore();
  await store.deleteUserData(auth.id);
  await logout();
  return ok({ deleted: true });
});
