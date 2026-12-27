import { api, ok, readJson } from "@/lib/api";
import { requireModerator } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { rateLimit } from "@/lib/rate-limit";
import { reportResolveSchema } from "@/lib/validation";

export const POST = api<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const auth = await requireModerator();
  const { id } = await params;
  rateLimit(`report-resolve:${auth.id}`, 60, 10 * 60 * 1000);
  const body = await readJson(req, reportResolveSchema);
  const store = await getStore();
  const report = await store.resolveReport(id, auth.id, body);
  return ok({ report });
});
