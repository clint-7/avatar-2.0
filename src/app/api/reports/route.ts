import { api, ok, readJson } from "@/lib/api";
import { requireAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { rateLimit } from "@/lib/rate-limit";
import { reportSchema } from "@/lib/validation";

export const POST = api(async (req) => {
  const auth = await requireAuth();
  rateLimit(`report:${auth.id}`, 10, 60 * 60 * 1000);
  const body = await readJson(req, reportSchema);
  const store = await getStore();
  const report = await store.createReport(auth.id, body);
  return ok({ report: { id: report.id, status: report.status } }, 201);
});
