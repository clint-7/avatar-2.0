import { api, ok } from "@/lib/api";
import { getAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { unauthorized } from "@/lib/errors";

export const GET = api(async (req) => {
  const auth = await getAuth();
  const url = new URL(req.url);
  const following = url.searchParams.get("following") === "1";
  if (following && !auth) throw unauthorized();
  const offset = Math.max(0, Number(url.searchParams.get("offset") ?? 0) || 0);
  const store = await getStore();
  const items = await store.listPublicFeed({
    viewerId: auth?.id ?? null,
    followingOnly: following,
    categoryId: url.searchParams.get("category") || null,
    limit: 12,
    offset,
  });
  return ok({ items });
});
