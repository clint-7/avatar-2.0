import { api, ok } from "@/lib/api";
import { getStore } from "@/lib/data";
import { badRequest, notFound } from "@/lib/errors";

export const GET = api(async (req) => {
  const url = new URL(req.url);
  const a = (url.searchParams.get("a") ?? "").toLowerCase();
  const b = (url.searchParams.get("b") ?? "").toLowerCase();
  if (!a || !b) throw badRequest("Choose two usernames to compare.");
  const store = await getStore();
  const [pa, pb] = await Promise.all([store.getProfileByUsername(a), store.getProfileByUsername(b)]);
  if (!pa || !pb) throw notFound("One of the profiles was not found.");

  const [settingsA, settingsB, skillsA, skillsB, achA, achB, followersA, followersB] = await Promise.all([
    store.getProfileSettings(pa.id),
    store.getProfileSettings(pb.id),
    store.getUserSkills(pa.id),
    store.getUserSkills(pb.id),
    store.listAchievementsByUser(pa.id, { status: ["approved"] }),
    store.listAchievementsByUser(pb.id, { status: ["approved"] }),
    store.getFollowCounts(pa.id),
    store.getFollowCounts(pb.id),
  ]);
  if (!settingsA.is_public || !settingsB.is_public) throw notFound("One of the profiles is private.");

  const skillRows = [...new Set([...skillsA, ...skillsB].map((s) => s.skill.id))].map((id) => {
    const sa = skillsA.find((s) => s.skill.id === id);
    const sb = skillsB.find((s) => s.skill.id === id);
    return {
      name: sa?.skill.name ?? sb?.skill.name ?? "Skill",
      a: { xp: sa?.xp ?? 0, level: sa?.level ?? 1 },
      b: { xp: sb?.xp ?? 0, level: sb?.level ?? 1 },
    };
  });

  const side = (p: typeof pa, ach: typeof achA, followers: number, following: number) => ({
    id: p.id,
    username: p.username,
    display_name: p.display_name,
    avatar_url: p.avatar_url,
    country: p.country,
    level: p.level,
    total_xp: p.total_xp,
    verified_xp: p.verified_xp,
    achievements: ach.length,
    categories: new Set(ach.map((x) => x.category_id)).size,
    followers,
    following,
  });

  return ok({
    a: side(pa, achA, followersA.followers, followersA.following),
    b: side(pb, achB, followersB.followers, followersB.following),
    skills: skillRows,
  });
});
