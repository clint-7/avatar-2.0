import { z } from "zod";
import { api, ok, readJson } from "@/lib/api";
import { requireAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";

const schema = z.object({ ids: z.array(z.string()).max(100).optional() });

export const POST = api(async (req) => {
  const auth = await requireAuth();
  const raw = await req.text();
  let ids: string[] | undefined;
  if (raw) {
    const parsed = await readJson(new Request(req.url, { method: "POST", headers: { "content-type": "application/json" }, body: raw }), schema);
    ids = parsed.ids;
  }
  const store = await getStore();
  await store.markNotificationsRead(auth.id, ids);
  return ok({ ok: true });
});
