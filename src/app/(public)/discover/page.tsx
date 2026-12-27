import type { Metadata } from "next";
import Link from "next/link";
import { Compass, Search, Users } from "lucide-react";
import { FollowButton } from "@/components/follow-button";
import { UserAvatar } from "@/components/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectInput } from "@/components/ui/select-input";
import { getAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { formatNumber } from "@/lib/utils";

export const metadata: Metadata = { title: "Discover people" };
export const dynamic = "force-dynamic";

export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; country?: string; sort?: string }>;
}) {
  const params = await searchParams;
  const sort = params.sort === "new" || params.sort === "rising" ? params.sort : "xp";
  const auth = await getAuth();
  const store = await getStore();
  const people = await store.listDiscoverProfiles({
    viewerId: auth?.id ?? null,
    search: params.search ?? null,
    country: params.country ?? null,
    sort,
    limit: 24,
  });
  const all = await store.listDiscoverProfiles({ limit: 60 });
  const countries = [...new Set(all.map((p) => p.profile.country).filter((c): c is string => Boolean(c)))].sort();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Discover</p>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">Find people building real things</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Follow achievers to see their approved accomplishments in your feed, or compare profiles side by side.</p>
        </div>
        {auth ? (
          <Link href="/friends" className="text-sm text-violetx-300 hover:underline">
            Following feed →
          </Link>
        ) : null}
      </div>

      <form method="get" action="/discover" className="surface grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
        <div className="space-y-1.5 lg:col-span-2">
          <label htmlFor="search" className="text-[11px] uppercase tracking-wider text-muted-foreground">Search</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="search" name="search" defaultValue={params.search ?? ""} placeholder="Name, username or bio" className="pl-9" />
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
          <label htmlFor="sort" className="text-[11px] uppercase tracking-wider text-muted-foreground">Sort by</label>
          <SelectInput id="sort" name="sort" defaultValue={sort}>
            <option value="xp">Verified XP</option>
            <option value="rising">Lifetime XP</option>
            <option value="new">Newest members</option>
          </SelectInput>
        </div>
        <div className="lg:col-span-4">
          <Button type="submit" size="sm">
            <Search /> Search people
          </Button>
        </div>
      </form>

      {people.length === 0 ? (
        <div className="surface flex flex-col items-center gap-2 px-6 py-14 text-center">
          <Users className="h-6 w-6 text-violetx-300" />
          <p className="text-sm font-medium">No people match these filters</p>
          <p className="text-xs text-muted-foreground">Try a different search or country.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {people.map((p) => (
            <div key={p.profile.id} className="surface surface-hover flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <Link href={`/@${p.profile.username}`} className="flex min-w-0 items-center gap-3">
                  <UserAvatar name={p.profile.display_name} src={p.profile.avatar_url} className="h-11 w-11" />
                  <div className="min-w-0">
                    <div className="truncate font-semibold hover:text-violetx-200">{p.profile.display_name}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      @{p.profile.username} · Lv {p.profile.level}
                    </div>
                  </div>
                </Link>
                {p.profile.country ? <Badge variant="secondary">{p.profile.country}</Badge> : null}
              </div>
              <p className="mt-3 line-clamp-2 min-h-[2.4rem] text-sm text-muted-foreground">{p.profile.bio || "No bio yet."}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {p.skills.length === 0 ? (
                  <span className="text-[11px] text-muted-foreground/70">No skills started yet</span>
                ) : (
                  p.skills.map((s) => (
                    <span key={s.name} className="rounded-lg border border-white/[0.06] bg-white/[0.03] px-2 py-0.5 text-[11px] text-muted-foreground">
                      {s.name} {s.level}
                    </span>
                  ))
                )}
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/[0.05] pt-3.5 text-center text-xs">
                <div>
                  <p className="font-semibold text-violetx-200">{formatNumber(p.profile.verified_xp)}</p>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Verified XP</p>
                </div>
                <div>
                  <p className="font-semibold">{p.approvedCount}</p>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Approved</p>
                </div>
                <div>
                  <p className="font-semibold">{p.followers}</p>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Followers</p>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-2">
                {auth && auth.id !== p.profile.id ? (
                  <>
                    <FollowButton userId={p.profile.id} initialFollowing={p.isFollowing} size="sm" className="flex-1" />
                    <Button asChild variant="secondary" size="sm">
                      <Link href={`/compare?a=${auth.profile.username}&b=${p.profile.username}`}>Compare</Link>
                    </Button>
                  </>
                ) : (
                  <Button asChild variant="secondary" size="sm" className="flex-1">
                    <Link href={`/@${p.profile.username}`}>
                      <Compass /> View profile
                    </Link>
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
