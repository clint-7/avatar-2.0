import { api, ok } from "@/lib/api";
import { requireOnboarded } from "@/lib/auth/session";
import { getStore } from "@/lib/data";

export const GET = api(async () => {
  const auth = await requireOnboarded();
  const store = await getStore();
  const missions = await store.getMissionsForUser(auth.id);
  return ok({ missions, hasVerifiedXp: auth.profile.verified_xp > 0 });
});
