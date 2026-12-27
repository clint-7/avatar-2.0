import { api, ok, readJson } from "@/lib/api";
import { requireAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { rateLimit } from "@/lib/rate-limit";
import { profileSettingsSchema } from "@/lib/validation";

export const GET = api(async () => {
  const auth = await requireAuth();
  const store = await getStore();
  return ok({ settings: await store.getProfileSettings(auth.id) });
});

export const PATCH = api(async (req) => {
  const auth = await requireAuth();
  rateLimit(`settings-update:${auth.id}`, 30, 10 * 60 * 1000);
  const body = await readJson(req, profileSettingsSchema);
  const store = await getStore();
  const settings = await store.updateProfileSettings(auth.id, body);
  await store.addAuditLog(auth.id, "profile.settings_updated", "profile_settings", auth.id, { fields: Object.keys(body) });
  return ok({ settings });
});
