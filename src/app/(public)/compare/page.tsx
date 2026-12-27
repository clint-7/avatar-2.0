import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, GitCompareArrows, Search } from "lucide-react";
import { CompareRadar } from "@/components/compare-radar";
import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getStore } from "@/lib/data";
import { formatNumber } from "@/lib/utils";

export const metadata: Metadata = { title: "Compare profiles" };
export const dynamic = "force-dynamic";

interface Side {
  username: string;
  display_name: string;
  avatar_url: string | null;
  country: string | null;
  level: number;
  total_xp: number;
  verified_xp: number;
  achievements: number;
  categories: number;
  followers: number;
  following: number;
}

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ a?: string; b?: string }> }) {
  const params = await searchParams;
  const a = (params.a ?? "").trim().toLowerCase();
  const b = (params.b ?? "").trim().toLowerCase();
  const store = await getStore();

  let comparison: { a: Side; b: Side; skills: { name: string; a: { xp: number; level: number }; b: { xp: number; level: number } }[] } | null = null;
  let error: string | null = null;

  if (a && b) {
    try {
      if (a === b) throw new Error("Choose two different usernames to compare.");
      const [pa, pb] = await Promise.all([store.getProfileByUsername(a), store.getProfileByUsername(b)]);
      if (!pa || !pb) throw new Error("One of the profiles was not found.");
      const [sa, sb, achievementsA, achievementsB, fa, fb, fa2, fb2] = await Promise.all([
        store.getUserSkills(pa.id),
        store.getUserSkills(pb.id),
        store.listAchievementsByUser(pa.id, { status: ["approved"] }),
        store.listAchievementsByUser(pb.id, { status: ["approved"] }),
        store.getFollowCounts(pa.id),
        store.getFollowCounts(pb.id),
        store.getProfileSettings(pa.id),
        store.getProfileSettings(pb.id),
      ]);
      if (!fa2.is_public || !fb2.is_public) throw new Error("One of the profiles is private.");

      const skillIds = [...new Set([...sa, ...sb].map((s) => s.skill.id))];
      const skills = skillIds.map((id) => {
        const x = sa.find((s) => s.skill.id === id);
        const y = sb.find((s) => s.skill.id === id);
        return {
          name: x?.skill.name ?? y?.skill.name ?? "Skill",
          a: { xp: x?.xp ?? 0, level: x?.level ?? 1 },
          b: { xp: y?.xp ?? 0, level: y?.level ?? 1 },
        };
      });

      const side = (p: typeof pa, ach: typeof achievementsA, f: { followers: number; following: number }): Side => ({
        username: p.username,
        display_name: p.display_name,
        avatar_url: p.avatar_url,
        country: p.country,
        level: p.level,
        total_xp: p.total_xp,
        verified_xp: p.verified_xp,
        achievements: ach.length,
        categories: new Set(ach.map((x) => x.category_id)).size,
        followers: f.followers,
        following: f.following,
      });
      comparison = { a: side(pa, achievementsA, fa), b: side(pb, achievementsB, fb), skills };
    } catch (e) {
      error = e instanceof Error ? e.message : "Could not compare these profiles.";
    }
  }

  const rows: { label: string; get: (s: Side) => number; format?: (n: number) => string; higherBetter?: boolean }[] = [
    { label: "Level", get: (s) => s.level, format: (n) => `Lv ${n}` },
    { label: "Verified XP", get: (s) => s.verified_xp, format: formatNumber },
    { label: "Lifetime XP", get: (s) => s.total_xp, format: formatNumber },
    { label: "Approved achievements", get: (s) => s.achievements },
    { label: "Categories covered", get: (s) => s.categories },
    { label: "Followers", get: (s) => s.followers, format: formatNumber },
    { label: "Following", get: (s) => s.following, format: formatNumber, higherBetter: false },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <p className="eyebrow">Compare</p>
        <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">Profile comparison</h1>
        <p className="mt-1 text-sm text-muted-foreground">Compare verified progress side by side. Private profiles are excluded.</p>
      </div>

      <form method="get" action="/compare" className="surface grid gap-3 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div className="space-y-1.5">
          <label htmlFor="a" className="text-[11px] uppercase tracking-wider text-muted-foreground">First username</label>
          <Input id="a" name="a" defaultValue={a} placeholder="username" />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="b" className="text-[11px] uppercase tracking-wider text-muted-foreground">Second username</label>
          <Input id="b" name="b" defaultValue={b} placeholder="username" />
        </div>
        <Button type="submit">
          <Search /> Compare
        </Button>
      </form>

      {error ? <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{error}</p> : null}

      {!comparison && !error ? (
        <div className="surface flex flex-col items-center gap-2 px-6 py-14 text-center">
          <GitCompareArrows className="h-6 w-6 text-violetx-300" />
          <p className="text-sm font-medium">Enter two usernames to compare</p>
          <p className="text-xs text-muted-foreground">You can also open any profile and press Compare.</p>
          <Button asChild variant="secondary" size="sm" className="mt-2">
            <Link href="/discover">Browse people</Link>
          </Button>
        </div>
      ) : null}

      {comparison ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            {[comparison.a, comparison.b].map((side) => (
              <Link key={side.username} href={`/@${side.username}`} className="surface surface-hover flex items-center gap-4 p-5">
                <UserAvatar name={side.display_name} src={side.avatar_url} className="h-14 w-14" />
                <div className="min-w-0">
                  <p className="truncate font-display text-lg font-semibold">{side.display_name}</p>
                  <p className="text-sm text-muted-foreground">@{side.username} · Level {side.level}</p>
                  {side.country ? <p className="text-xs text-muted-foreground">{side.country}</p> : null}
                </div>
              </Link>
            ))}
          </div>

          <div className="surface overflow-hidden">
            <table className="w-full text-sm">
              <thead className="text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr className="border-b border-white/[0.05]">
                  <th className="px-4 py-3 text-left">Metric</th>
                  <th className="px-4 py-3 text-right">@{comparison.a.username}</th>
                  <th className="px-4 py-3 text-right">@{comparison.b.username}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const va = row.get(comparison.a);
                  const vb = row.get(comparison.b);
                  const fmt = row.format ?? ((n: number) => String(n));
                  const aWins = row.higherBetter === false ? va < vb : va > vb;
                  const bWins = row.higherBetter === false ? vb < va : vb > va;
                  return (
                    <tr key={row.label} className="border-b border-white/[0.04]">
                      <td className="px-4 py-3 text-muted-foreground">{row.label}</td>
                      <td className={`px-4 py-3 text-right font-medium ${aWins ? "text-violetx-200" : ""}`}>{fmt(va)}</td>
                      <td className={`px-4 py-3 text-right font-medium ${bWins ? "text-violetx-200" : ""}`}>{fmt(vb)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="surface p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
              <BarChart3 className="h-4 w-4 text-violetx-300" /> Skill comparison
            </h2>
            {comparison.skills.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">Neither profile has skill progress yet.</p>
            ) : (
              <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_1fr]">
                <div className="space-y-2.5">
                  {comparison.skills
                    .slice()
                    .sort((x, y) => Math.max(y.a.xp, y.b.xp) - Math.max(x.a.xp, x.b.xp))
                    .map((s) => (
                      <div key={s.name} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3.5 py-2.5 text-sm">
                        <span>{s.name}</span>
                        <span className="text-right font-semibold text-violetx-200">A: Lv {s.a.level}</span>
                        <span className="text-right font-semibold text-cyan-300">B: Lv {s.b.level}</span>
                      </div>
                    ))}
                </div>
                <CompareRadar data={comparison.skills.slice(0, 6).map((s) => ({ name: s.name, a: s.a.level, b: s.b.level }))} />
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
