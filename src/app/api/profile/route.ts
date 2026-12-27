import { api, ok, readJson } from "@/lib/api";
import { requireAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { conflict } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { profileUpdateSchema } from "@/lib/validation";

export const GET = api(async () => {
  const auth = await requireAuth();
  const store = await getStore();
  const [settings, ledger] = await Promise.all([
    store.getProfileSettings(auth.id),
    store.listXpLedger(auth.id, 20),
  ]);
  return ok({ profile: auth.profile, settings, ledger });
});

export const PATCH = api(async (req) => {
  const auth = await requireAuth();
  rateLimit(`profile-update:${auth.id}`, 20, 10 * 60 * 1000);
  const body = await readJson(req, profileUpdateSchema);
  const store = await getStore();
  if (body.username && body.username !== auth.profile.username) {
    const available = await store.usernameAvailable(body.username);
    if (!available) throw conflict("That username is already taken.");
  }
  const profile = await store.updateProfile(auth.id, body);
  await store.addAuditLog(auth.id, "profile.updated", "profile", auth.id, { fields: Object.keys(body) });
  return ok({ profile });
});
