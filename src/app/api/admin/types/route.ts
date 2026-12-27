import { api, ok, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { categoryTypeUpdateSchema } from "@/lib/validation";

export const GET = api(async () => {
  await requireAdmin();
  const store = await getStore();
  const catalog = await store.getCatalog();
  return ok({ types: catalog.types, categories: catalog.categories, thresholds: catalog.thresholds });
});

export const PATCH = api(async (req) => {
  const auth = await requireAdmin();
  const body = await readJson(req, categoryTypeUpdateSchema);
  const store = await getStore();
  const updated = await store.updateAchievementType(body.id, { base_xp: body.base_xp, active: body.active }, auth.id);
  return ok({ type: updated });
});
