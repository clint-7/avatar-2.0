import { api, ok } from "@/lib/api";
import { getAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";

export const GET = api(async (req) => {
  const auth = await getAuth();
  const url = new URL(req.url);
  const sortParam = url.searchParams.get("sort");
  const sort = sortParam === "new" || sortParam === "rising" ? sortParam : "xp";
  const store = await getStore();
  const people = await store.listDiscoverProfiles({
    viewerId: auth?.id ?? null,
    search: url.searchParams.get("search"),
    country: url.searchParams.get("country"),
    sort,
    limit: 24,
  });
  return ok({ people });
});
