import { api, ok, readJson } from "@/lib/api";
import { requestPasswordReset } from "@/lib/auth/service";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { emailSchema } from "@/lib/validation";
import { z } from "zod";

const schema = z.object({ email: emailSchema });

export const POST = api(async (req) => {
  rateLimit(`forgot:${clientIp(req)}`, 5, 15 * 60 * 1000);
  const body = await readJson(req, schema);
  const result = await requestPasswordReset(body.email);
  return ok({ sent: result.sent, devResetUrl: result.devResetUrl ?? null });
});
