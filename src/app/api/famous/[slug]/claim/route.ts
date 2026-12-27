import { api, ok, readJson } from "@/lib/api";
import { requireAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { rateLimit } from "@/lib/rate-limit";
import { figureClaimSchema } from "@/lib/validation";

export const POST = api<{ params: Promise<{ slug: string }> }>(async (req, { params }) => {
  const auth = await requireAuth();
  const { slug } = await params;
  rateLimit(`claim:${auth.id}`, 5, 24 * 60 * 60 * 1000);
  const body = await readJson(req, figureClaimSchema);
  const store = await getStore();
  const claim = await store.claimPublicFigure(slug, auth.id, body);
  return ok({ claim }, 201);
});
