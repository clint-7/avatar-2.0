import { z } from "zod";
import { api, ok, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { getStore } from "@/lib/data";

const schema = z.object({
  entries: z
    .array(z.object({ level: z.number().int().min(1).max(100), xp_required: z.number().int().min(0).max(100_000_000) }))
    .min(100)
    .max(100),
});

export const POST = api(async (req) => {
  const auth = await requireAdmin();
  const body = await readJson(req, schema);
  const store = await getStore();
  const thresholds = await store.updateLevelThresholds(body.entries, auth.id);
  return ok({ thresholds });
});
