import { api, ok, readJson } from "@/lib/api";
import { loginWithEmail } from "@/lib/auth/service";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation";

export const POST = api(async (req) => {
  const ip = clientIp(req);
  rateLimit(`login-ip:${ip}`, 30, 10 * 60 * 1000);
  const body = await readJson(req, loginSchema);
  rateLimit(`login-email:${body.email}`, 10, 10 * 60 * 1000);
  await loginWithEmail(body);
  return ok({ ok: true });
});
