import { api, ok } from "@/lib/api";
import { getAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import type { LeaderboardParams } from "@/lib/data/store-types";

const SCOPES = ["global", "country", "region", "category", "weekly", "monthly", "rising"] as const;

export const GET = api(async (req) => {
  const url = new URL(req.url);
  const scopeParam = url.searchParams.get("scope") ?? "global";
  const scope = (SCOPES as readonly string[]).includes(scopeParam)
    ? (scopeParam as LeaderboardParams["scope"])
    : "global";
  const auth = await getAuth();
  const search = url.searchParams.get("search")?.trim() || null;
  const store = await getStore();
  const rows = await store.getLeaderboard({
    scope,
    country: url.searchParams.get("country") || null,
    region: url.searchParams.get("region") || null,
    categoryId: url.searchParams.get("categoryId") || null,
    search,
    viewerId: auth?.id ?? null,
    limit: 50,
  });

  // Collect filter options so the client can build country/region pickers.
  const catalog = await store.getCatalog();
  return ok({
    scope,
    rows,
    categories: catalog.categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug, accent: c.accent })),
    viewerId: auth?.id ?? null,
  });
});
