import { api, ok } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { getStore } from "@/lib/data";

export const GET = api(async () => {
  await requireAdmin();
  const store = await getStore();
  const claims = await store.listFigureClaims();
  return ok({ claims });
});
