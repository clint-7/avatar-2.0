import { api, ok } from "@/lib/api";
import { requireModerator } from "@/lib/auth/session";
import { getStore } from "@/lib/data";

export const GET = api(async (req) => {
  await requireModerator();
  const url = new URL(req.url);
  const status = url.searchParams.get("status");
  const store = await getStore();
  const reports = await store.listReports(status && ["open", "resolved", "dismissed"].includes(status) ? status : undefined);
  return ok({ reports });
});
