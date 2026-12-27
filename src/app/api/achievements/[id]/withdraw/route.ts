import { api, ok } from "@/lib/api";
import { requireAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { rateLimit } from "@/lib/rate-limit";

export const POST = api<{ params: Promise<{ id: string }> }>(async (_req, { params }) => {
  const auth = await requireAuth();
  const { id } = await params;
  rateLimit(`withdraw:${auth.id}`, 20, 60 * 60 * 1000);
  const store = await getStore();
  const achievement = await store.withdrawAchievement(id, auth.id);
  return ok({ achievement });
});
