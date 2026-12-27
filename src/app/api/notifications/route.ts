import { api, ok } from "@/lib/api";
import { requireAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";

export const GET = api(async () => {
  const auth = await requireAuth();
  const store = await getStore();
  const items = await store.listNotifications(auth.id, 60);
  return ok({ items, unread: items.filter((n) => !n.read_at).length });
});
