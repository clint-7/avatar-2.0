import { api, ok } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { getStore } from "@/lib/data";

export const POST = api(async () => {
  const auth = await requireAdmin();
  const store = await getStore();
  const result = await store.saveLeaderboardSnapshot("global", auth.id);
  return ok(result);
});
