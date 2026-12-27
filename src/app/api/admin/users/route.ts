import { api, ok } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { getStore } from "@/lib/data";

export const GET = api(async (req) => {
  await requireAdmin();
  const url = new URL(req.url);
  const store = await getStore();
  const users = await store.listUsersForAdmin(url.searchParams.get("q"));
  return ok({ users });
});
