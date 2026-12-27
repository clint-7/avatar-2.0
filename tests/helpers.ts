import { BaseStore } from "@/lib/data/base-store";
import { LocalAdapter } from "@/lib/data/local-adapter";
import { MISSION_SEED } from "@/lib/catalog";
import { buildLevelThresholds } from "@/lib/xp";
import type { Role } from "@/lib/types";

export interface TestContext {
  store: BaseStore;
  ids: {
    categories: Record<string, string>;
    types: Record<string, string>;
    skills: Record<string, string>;
    missions: Record<string, string>;
  };
}

/** Builds an isolated in-memory store with a small, deterministic catalog. */
export async function makeTestStore(): Promise<TestContext> {
  const adapter = new LocalAdapter(null);
  const ids = { categories: {}, types: {}, skills: {}, missions: {} } as TestContext["ids"];

  const categories = [
    { slug: "technology", name: "Skills & Technology", accent: "#6366f1" },
    { slug: "fitness", name: "Fitness & Health", accent: "#22d3ee" },
    { slug: "education", name: "Education & Knowledge", accent: "#8b5cf6" },
  ];
  let order = 1;
  for (const c of categories) {
    const id = `cat-${c.slug}`;
    ids.categories[c.slug] = id;
    await adapter.insert("categories", { id, slug: c.slug, name: c.name, description: "", icon: "Sparkles", accent: c.accent, sort_order: order++ });
  }

  const types: [string, string, string, number][] = [
    ["technology", "course", "Complete a technical course", 100],
    ["technology", "app", "Build a functional application", 300],
    ["technology", "advanced", "Develop an advanced technical skill", 500],
    ["fitness", "fivek", "Complete a 5K event", 150],
    ["fitness", "training", "Achieve a verified training milestone", 300],
    ["education", "cert", "Professional certification", 250],
    ["education", "degree", "Degree completion", 1000],
  ];
  for (const [cat, slug, name, baseXp] of types) {
    const id = `type-${slug}`;
    ids.types[slug] = id;
    await adapter.insert("achievement_types", { id, category_id: ids.categories[cat], slug, name, base_xp: baseXp, active: true });
  }

  for (const slug of ["programming", "fitness", "languages"]) {
    const id = `skill-${slug}`;
    ids.skills[slug] = id;
    await adapter.insert("skills", { id, slug, name: slug[0].toUpperCase() + slug.slice(1), description: "", icon: "Sparkles" });
  }

  await adapter.insertMany(
    "level_thresholds",
    buildLevelThresholds().map((t) => ({ ...t })),
  );

  for (const m of MISSION_SEED.slice(0, 6)) {
    const id = `mission-${m.slug}`;
    ids.missions[m.slug] = id;
    await adapter.insert("missions", {
      id,
      slug: m.slug,
      title: m.title,
      description: m.description,
      cadence: m.cadence,
      xp_reward: m.xp_reward,
      skill_id: null,
      sort_order: m.sort_order,
      active: true,
    });
  }

  return { store: new BaseStore(adapter), ids };
}

export async function makeUser(
  ctx: TestContext,
  opts: { id: string; username: string; role?: Role; country?: string; region?: string; onboarded?: boolean },
) {
  const { store } = ctx;
  const profile = await store.createProfile({ id: opts.id, username: opts.username, display_name: opts.username, role: opts.role ?? "user" });
  if (opts.onboarded !== false) {
    await store.updateProfile(opts.id, { onboarded: true, country: opts.country ?? null, region: opts.region ?? null });
  }
  return profile;
}

export const REVIEWER = { id: "reviewer-1", role: "reviewer" };
export const ADMIN = { id: "admin-1", role: "admin" };

export function scores(d: number, i: number, c: number, o: number, e: number) {
  return { difficulty: d, impact: i, consistency: c, originality: o, evidence_quality: e };
}
