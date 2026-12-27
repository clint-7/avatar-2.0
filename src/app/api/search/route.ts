import { api, ok } from "@/lib/api";
import { getAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export const GET = api(async (req) => {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").slice(0, 60);
  rateLimit(`search:${clientIp(req)}`, 60, 60 * 1000);
  const auth = await getAuth();
  const store = await getStore();
  const results = await store.searchAll(q, auth?.id ?? null);
  return ok({ query: q, ...results });
});
