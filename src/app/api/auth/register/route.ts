import { api, ok, readJson } from "@/lib/api";
import { registerWithEmail } from "@/lib/auth/service";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { registerSchema } from "@/lib/validation";

export const POST = api(async (req) => {
  rateLimit(`register:${clientIp(req)}`, 5, 10 * 60 * 1000);
  const body = await readJson(req, registerSchema);
  const result = await registerWithEmail(body);
  return ok({ needsConfirmation: result.needsConfirmation }, 201);
});
