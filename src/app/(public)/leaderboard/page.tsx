import type { Metadata } from "next";
import Link from "next/link";
import { Crown, Flame, Globe2, MapPin, Search, TrendingUp, Trophy } from "lucide-react";
import { UserAvatar } from "@/components/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectInput } from "@/components/ui/select-input";
import { getAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import type { LeaderboardParams } from "@/lib/data/store-types";
import { cn, formatNumber } from "@/lib/utils";

export const metadata: Metadata = { title: "Leaderboard" };
export const dynamic = "force-dynamic";

const SCOPES: { value: LeaderboardParams["scope"]; label: string; icon: typeof Globe2 }[] = [
  { value: "global", label: "Global", icon: Globe2 },
  { value: "country", label: "Country", icon: MapPin },
  { value: "region", label: "Region", icon: MapPin },
  { value: "category", label: "Category", icon: Trophy },
  { value: "weekly", label: "Weekly", icon: Flame },
  { value: "monthly", label: "Monthly", icon: TrendingUp },
  { value: "rising", label: "Rising achievers", icon: TrendingUp },
];

type Search = { scope?: string; country?: string; region?: string; categoryId?: string; search?: string };

export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const scope = (SCOPES.some((s) => s.value === params.scope) ? params.scope : "global") as LeaderboardParams["scope"];
  const auth = await getAuth();
  const store = await getStore();

  const [catalog, allProfiles] = await Promise.all([store.getCatalog(), store.listDiscoverProfiles({ limit: 60 })]);
  const countries = [...new Set(allProfiles.map((p) => p.profile.country).filter((c): c is string => Boolean(c)))].sort();
  const regions = [...new Set(allProfiles.filter((p) => !params.country || p.profile.country === params.country).map((p) => p.profile.region).filter((r): r is string => Boolean(r)))].sort();

  const categoryId = params.categoryId || (scope === "category" ? catalog.categories[0]?.id ?? null : null);
  const country = params.country || (scope === "country" ? countries[0] ?? null : null);
  const region = params.region || (scope === "region" ? regions[0] ?? null : null);

  const rows = await store.getLeaderboard({
    scope,
    country: scope === "country" ? country : params.country || null,
    region: scope === "region" ? region : params.region || null,
    categoryId: scope === "category" ? categoryId : null,
    search: params.search || null,
    viewerId: auth?.id ?? null,
    limit: 50,
  });

  const categoryName = catalog.categories.find((c) => c.id === categoryId)?.name ?? "Category";
  const scoreLabel =
    scope === "weekly"
      ? "Verified XP this week"
      : scope === "monthly"
        ? "Verified XP this month"
        : scope === "rising"
          ? "Verified XP · last 7 days"
          : scope === "category"
            ? `Verified XP in ${categoryName}`
            : "Verified XP";

  function hrefWith(patch: Partial<Search>) {
    const next: Record<string, string> = {};
    const merged = { scope, country: params.country ?? "", region: params.region ?? "", categoryId: params.categoryId ?? "", search: params.search ?? "", ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) next[k] = v;
    const qs = new URLSearchParams(next).toString();
    return qs ? `/leaderboard?${qs}` : "/leaderboard";
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Leaderboards</p>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">Ranked by verified achievement</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Only human-approved achievement XP and logged admin adjustments count toward verified rankings. Mission XP is excluded.
          </p>
        </div>
      </div>

      {/* Scope tabs */}
      <div className="flex flex-wrap gap-2">
        {SCOPES.map((s) => (
          <Link
            key={s.value}
            href={hrefWith({ scope: s.value })}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors",
              scope === s.value
                ? "border-violetx-500/50 bg-violetx-500/20 text-violetx-100"
                : "border-white/[0.08] text-muted-foreground hover:border-violetx-500/30 hover:text-foreground",
            )}
          >
            <s.icon className="h-3.5 w-3.5" /> {s.label}
          </Link>
        ))}
      </div>

      {/* Filters */}
      <form method="get" action="/leaderboard" className="surface grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <input type="hidden" name="scope" value={scope} />
        <div className="space-y-1.5 lg:col-span-2">
          <label htmlFor="search" className="text-[11px] uppercase tracking-wider text-muted-foreground">Search</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="search" name="search" defaultValue={params.search ?? ""} placeholder="Username or display name" className="pl-9" />
          </div>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="country" className="text-[11px] uppercase tracking-wider text-muted-foreground">Country</label>
          <SelectInput id="country" name="country" defaultValue={params.country ?? ""}>
            <option value="">All countries</option>
            {countries.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </SelectInput>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="region" className="text-[11px] uppercase tracking-wider text-muted-foreground">Region</label>
          <SelectInput id="region" name="region" defaultValue={params.region ?? ""}>
            <option value="">All regions</option>
            {regions.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </SelectInput>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="categoryId" className="text-[11px] uppercase tracking-wider text-muted-foreground">Category</label>
          <SelectInput id="categoryId" name="categoryId" defaultValue={params.categoryId ?? ""}>
            <option value="">{scope === "category" ? `${catalog.categories[0]?.name ?? "All"}` : "All categories"}</option>
            {catalog.categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </SelectInput>
        </div>
        {scope === "category" ? (
          <div className="space-y-1.5 lg:col-span-2">
            <label htmlFor="categoryId2" className="text-[11px] uppercase tracking-wider text-muted-foreground">Category ranking</label>
            <SelectInput id="categoryId2" name="categoryId" defaultValue={categoryId ?? ""}>
              {catalog.categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </SelectInput>
          </div>
        ) : null}
        <div className="lg:col-span-5">
          <Button type="submit" size="sm">
            <Search /> Apply filters
          </Button>
        </div>
      </form>

      <div className="surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.05] px-5 py-3.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Crown className="h-3.5 w-3.5 text-amber-300" /> {scoreLabel}
            {scope === "country" && country ? ` · ${country}` : ""}
            {scope === "region" && region ? ` · ${region}` : ""}
          </span>
          <span>{rows.length} ranked {rows.length === 1 ? "achiever" : "achievers"}</span>
        </div>

        {rows.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Trophy className="mx-auto h-6 w-6 text-violetx-300" />
            <p className="mt-3 text-sm font-medium">No ranked achievers for this view yet</p>
            <p className="mt-1 text-xs text-muted-foreground">Change the filters, or earn verified XP to claim the first spot.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr className="border-b border-white/[0.05]">
                  <th className="px-5 py-3">Rank</th>
                  <th className="px-3 py-3">Achiever</th>
                  <th className="px-3 py-3">Level</th>
                  <th className="px-3 py-3 text-right">{scoreLabel}</th>
                  <th className="px-3 py-3 text-right">Last 7 days</th>
                  <th className="px-3 py-3">Country</th>
                  <th className="px-5 py-3 text-right">Approved</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const isViewer = auth?.id === row.user_id;
                  return (
                    <tr key={row.user_id} className={cn("border-b border-white/[0.04] transition-colors hover:bg-white/[0.03]", isViewer ? "bg-violetx-500/[0.08]" : "")}>
                      <td className="px-5 py-3.5">
                        <span
                          className={cn(
                            "inline-flex h-7 min-w-7 items-center justify-center rounded-lg px-1.5 font-display text-xs font-bold",
                            row.rank === 1
                              ? "bg-amber-400/20 text-amber-200"
                              : row.rank === 2
                                ? "bg-slate-300/15 text-slate-200"
                                : row.rank === 3
                                  ? "bg-orange-400/15 text-orange-200"
                                  : "text-muted-foreground",
                          )}
                        >
                          {row.rank}
                        </span>
                      </td>
                      <td className="px-3 py-3.5">
                        <Link href={`/@${row.username}`} className="flex items-center gap-3">
                          <UserAvatar name={row.display_name} src={row.avatar_url} className="h-9 w-9" />
                          <div className="min-w-0">
                            <div className="truncate font-medium hover:text-violetx-200">
                              {row.display_name} {isViewer ? <span className="text-[10px] text-violetx-300">(you)</span> : null}
                            </div>
                            <div className="truncate text-xs text-muted-foreground">@{row.username}</div>
                          </div>
                        </Link>
                      </td>
                      <td className="px-3 py-3.5">
                        <Badge variant="secondary">Lv {row.level}</Badge>
                      </td>
                      <td className="px-3 py-3.5 text-right font-semibold text-violetx-200">{formatNumber(row.score)}</td>
                      <td className="px-3 py-3.5 text-right text-emerald-300">{row.recent_xp > 0 ? `+${formatNumber(row.recent_xp)}` : "—"}</td>
                      <td className="px-3 py-3.5 text-xs text-muted-foreground">{row.country ?? "—"}</td>
                      <td className="px-5 py-3.5 text-right text-xs text-muted-foreground">{row.achievements_count}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        Rankings are computed live from the immutable XP ledger. Users who hide their country or region are excluded from that scope.
      </p>
    </div>
  );
}
