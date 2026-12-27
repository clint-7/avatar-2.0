import { z } from "zod";
import { api, ok, readJson } from "@/lib/api";
import { requireAuth } from "@/lib/auth/session";
import { changePassword } from "@/lib/auth/service";
import { rateLimit } from "@/lib/rate-limit";
import { passwordSchema } from "@/lib/validation";

const schema = z.object({ password: passwordSchema });

export const POST = api(async (req) => {
  const auth = await requireAuth();
  rateLimit(`change-password:${auth.id}`, 5, 15 * 60 * 1000);
  const body = await readJson(req, schema);
  await changePassword(body.password);
  return ok({ ok: true });
});
