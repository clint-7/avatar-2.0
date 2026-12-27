import { z } from "zod";
import { api, ok, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { rateLimit } from "@/lib/rate-limit";

const schema = z.object({
  decision: z.enum(["approved", "rejected"]),
  note: z.string().trim().min(5, "Add a short note about identity verification.").max(500),
});

export const POST = api<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const auth = await requireAdmin();
  const { id } = await params;
  rateLimit(`claim-resolve:${auth.id}`, 60, 10 * 60 * 1000);
  const body = await readJson(req, schema);
  const store = await getStore();
  const result = await store.resolveFigureClaim(id, auth.id, body.decision, body.note);
  return ok(result);
});
