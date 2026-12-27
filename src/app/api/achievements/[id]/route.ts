import { api, ok } from "@/lib/api";
import { getAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";

export const GET = api<{ params: Promise<{ id: string }> }>(async (_req, { params }) => {
  const { id } = await params;
  const auth = await getAuth();
  const store = await getStore();
  const detail = await store.getAchievementDetail(id, auth?.profile ?? null);
  return ok(detail);
});
