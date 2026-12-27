import { api, ok, readJson } from "@/lib/api";
import { requireOnboarded } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { rateLimit } from "@/lib/rate-limit";
import { missionCompleteSchema } from "@/lib/validation";

export const POST = api(async (req) => {
  const auth = await requireOnboarded();
  rateLimit(`mission-complete:${auth.id}`, 12, 60 * 60 * 1000);
  const body = await readJson(req, missionCompleteSchema);
  const store = await getStore();
  const result = await store.completeMission(auth.id, body.mission_id, body.note, body.proof_url || null);
  return ok(result, 201);
});
