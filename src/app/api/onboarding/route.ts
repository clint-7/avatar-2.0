import { api, ok, readJson } from "@/lib/api";
import { requireAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { conflict } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { onboardingSchema } from "@/lib/validation";

export const POST = api(async (req) => {
  const auth = await requireAuth();
  rateLimit(`onboarding:${auth.id}`, 10, 10 * 60 * 1000);
  const body = await readJson(req, onboardingSchema);
  const store = await getStore();
  const available = await store.usernameAvailable(body.username);
  if (!available) {
    throw conflict("That username is not available. Try another one.");
  }
  const profile = await store.completeOnboarding(auth.id, body);
  await store.addAuditLog(auth.id, "profile.onboarded", "profile", auth.id, { username: body.username });
  return ok({ profile });
});
