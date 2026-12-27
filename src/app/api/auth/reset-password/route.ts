import { z } from "zod";
import { api, ok, readJson } from "@/lib/api";
import { resetPasswordWithToken } from "@/lib/auth/service";
import { supabaseConfigured } from "@/lib/env";
import { badRequest } from "@/lib/errors";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { passwordSchema } from "@/lib/validation";

const schema = z.object({
  token: z.string().max(200).optional(),
  password: passwordSchema,
});

export const POST = api(async (req) => {
  rateLimit(`reset:${clientIp(req)}`, 10, 15 * 60 * 1000);
  const body = await readJson(req, schema);
  if (supabaseConfigured()) {
    // Supabase recovery links create a short-lived session; updateUser uses it.
    await resetPasswordWithToken("", body.password);
  } else {
    if (!body.token) throw badRequest("The reset link is missing its token.");
    await resetPasswordWithToken(body.token, body.password);
  }
  return ok({ ok: true });
});
