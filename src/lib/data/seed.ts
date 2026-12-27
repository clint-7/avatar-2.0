import "server-only";
import {
  ACHIEVEMENT_TYPE_SEED,
  CATEGORY_SEED,
  MISSION_SEED,
  PUBLIC_FIGURE_SEED,
  SKILL_SEED,
} from "@/lib/catalog";
import { hashPassword } from "@/lib/auth/password";
import type { AssessmentScores } from "@/lib/xp";
import { buildLevelThresholds } from "@/lib/xp";
import { newId } from "./adapter";
import { BaseStore } from "./base-store";
import type { LocalAdapter } from "./local-adapter";

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86400000).toISOString();
}

interface SeedAchievement {
  type: string;
  title: string;
  description: string;
  daysAgo: number;
  scores?: [number, number, number, number, number]; // difficulty, impact, consistency, originality, evidence
  skills?: string[];
  links?: string[];
  status?: "approved" | "submitted" | "under_review";
}

interface SeedUser {
  email: string;
  password: string;
  username: string;
  display_name: string;
  bio: string;
  country: string;
  region: string;
  role?: "user" | "reviewer" | "admin";
  achievements: SeedAchievement[];
}

const SEED_USERS: SeedUser[] = [
  {
    email: "admin@ascend.demo",
    password: "AscendAdmin#2026",
    username: "ascend_admin",
    display_name: "Ascend Admin (demo)",
    bio: "Platform administrator account used for the local demo. DEMO DATA.",
    country: "India",
    region: "Assam",
    role: "admin",
    achievements: [],
  },
  {
    email: "reviewer@ascend.demo",
    password: "AscendReview#2026",
    username: "ascend_reviewer",
    display_name: "Ascend Reviewer (demo)",
    bio: "Reviewer account used for the local demo. DEMO DATA.",
    country: "India",
    region: "Assam",
    role: "reviewer",
    achievements: [],
  },
  {
    email: "demo@ascend.demo",
    password: "AscendDemo#2026",
    username: "maya_chen",
    display_name: "Maya Chen (demo)",
    bio: "Software engineer learning in public. DEMO PROFILE with sample data.",
    country: "India",
    region: "Assam",
    achievements: [
      {
        type: "professional-certification",
        title: "AWS Certified Solutions Architect – Associate",
        description:
          "Passed the certification exam after 10 weeks of study while working full time. Covered designing resilient, cost-optimised architectures on AWS.",
        daysAgo: 42,
        scores: [68, 55, 72, 45, 80],
        skills: ["programming"],
        links: ["https://aws.amazon.com/certification/certified-solutions-architect-associate/"],
      },
      {
        type: "functional-application",
        title: "Shipped a personal finance tracker app",
        description:
          "Designed, built and shipped a web app that tracks monthly spending. 40 active users try it every week. Wrote the frontend, API and database schema myself.",
        daysAgo: 18,
        scores: [72, 64, 70, 74, 68],
        skills: ["programming", "finance", "design"],
        links: ["https://github.com/"],
      },
      {
        type: "five-k-event",
        title: "Finished my first 5K run",
        description:
          "Completed a local 5K event in 31 minutes after 8 weeks of training. Attached the race result page and finish-line photo.",
        daysAgo: 9,
        scores: [48, 40, 75, 40, 72],
        skills: ["fitness"],
      },
    ],
  },
  {
    email: "arjun@ascend.demo",
    password: "AscendDemo#2026",
    username: "dev_arjun",
    display_name: "Arjun Patel (demo)",
    bio: "Backend developer. Open-source contributor. DEMO PROFILE with sample data.",
    country: "India",
    region: "Gujarat",
    achievements: [
      {
        type: "technical-course",
        title: "Completed a distributed systems course",
        description: "Finished a 12-week course with a capstone project implementing a replicated key-value store with a Raft consensus layer.",
        daysAgo: 70,
        scores: [60, 45, 80, 50, 76],
        skills: ["programming"],
      },
      {
        type: "open-source-contribution",
        title: "Merged 5 pull requests into an open-source database driver",
        description: "Fixed connection pooling bugs and added tests. All five pull requests were reviewed and merged by the maintainers.",
        daysAgo: 30,
        scores: [66, 58, 85, 62, 82],
        skills: ["programming"],
      },
      {
        type: "advanced-technical-skill",
        title: "Built a production-ready real-time collaboration engine",
        description:
          "Designed and built a conflict-free replicated data type engine for collaborative editing, stress-tested to 500 concurrent editors. Documented the architecture and benchmark results.",
        daysAgo: 6,
        scores: [86, 74, 78, 82, 78],
        skills: ["programming"],
        links: ["https://github.com/"],
      },
      {
        type: "hackathon-result",
        title: "Runner-up at a regional 36-hour hackathon",
        description: "Led a team of four to build an offline-first health record app for rural clinics. Placed second out of 48 teams.",
        daysAgo: 2,
        status: "under_review",
        skills: ["programming", "leadership"],
      },
    ],
  },
  {
    email: "lina@ascend.demo",
    password: "AscendDemo#2026",
    username: "lina_designs",
    display_name: "Lina Oliveira (demo)",
    bio: "Product designer and illustrator based in São Paulo. DEMO PROFILE with sample data.",
    country: "Brazil",
    region: "São Paulo",
    achievements: [
      {
        type: "finished-artwork",
        title: "Completed a 30-piece illustration series",
        description: "Created and published a 30-part illustration series exploring urban wildlife. Wrote a short process post for each piece.",
        daysAgo: 55,
        scores: [55, 50, 88, 74, 70],
        skills: ["creativity", "design"],
        links: ["https://www.behance.net/"],
      },
      {
        type: "design-award",
        title: "Won a national student design award",
        description: "Received first place in a national design competition for an accessible public transport wayfinding system. Judged by a panel of 9 industry designers.",
        daysAgo: 26,
        scores: [78, 70, 70, 84, 80],
        skills: ["design", "creativity"],
      },
    ],
  },
  {
    email: "ravi@ascend.demo",
    password: "AscendDemo#2026",
    username: "coach_ravi",
    display_name: "Ravi Kumar (demo)",
    bio: "Runner and strength coach. DEMO PROFILE with sample data.",
    country: "India",
    region: "Assam",
    achievements: [
      {
        type: "fitness-challenge",
        title: "Completed a 75-day movement challenge",
        description: "Moved for at least 30 minutes every day for 75 days, logging each session and sharing weekly progress.",
        daysAgo: 64,
        scores: [50, 42, 92, 40, 66],
        skills: ["fitness"],
      },
      {
        type: "marathon-finish",
        title: "Finished a half marathon in 1:52",
        description: "Completed an official half marathon event, with a chip-timed result available on the race website.",
        daysAgo: 21,
        scores: [74, 55, 82, 45, 84],
        skills: ["fitness"],
      },
      {
        type: "training-milestone",
        title: "Reached a 140kg deadlift milestone",
        description: "Reached a verified 140kg deadlift after 14 months of structured training. Coached by a certified trainer who witnessed the lift.",
        daysAgo: 4,
        scores: [70, 45, 86, 48, 72],
        skills: ["fitness"],
      },
    ],
  },
  {
    email: "sofia@ascend.demo",
    password: "AscendDemo#2026",
    username: "sofia_writes",
    display_name: "Sofía García (demo)",
    bio: "Writer and language learner in Madrid. DEMO PROFILE with sample data.",
    country: "Spain",
    region: "Community of Madrid",
    achievements: [
      {
        type: "published-work",
        title: "Published a short story in a literary magazine",
        description: "Wrote and published a 3,000-word short story in a local literary magazine after four rounds of editing.",
        daysAgo: 46,
        scores: [62, 55, 76, 82, 74],
        skills: ["writing", "creativity"],
      },
      {
        type: "language-proficiency",
        title: "Reached B2 level in Japanese",
        description: "Passed the JLPT N3 exam, equivalent to B2 reading proficiency, after 18 months of daily practice.",
        daysAgo: 15,
        scores: [58, 40, 86, 42, 80],
        skills: ["languages"],
      },
      {
        type: "mentorship",
        title: "Mentored 3 new writers for six months",
        description: "Held monthly one-to-one sessions with three new writers. Two of them published their first piece during the programme.",
        daysAgo: 3,
        status: "submitted",
        skills: ["writing", "communication"],
      },
    ],
  },
  {
    email: "omar@ascend.demo",
    password: "AscendDemo#2026",
    username: "omar_builds",
    display_name: "Omar Haddad (demo)",
    bio: "Founder. Building software for small shops. DEMO PROFILE with sample data.",
    country: "United Arab Emirates",
    region: "Dubai",
    achievements: [
      {
        type: "launch-business",
        title: "Launched a point-of-sale product for small shops",
        description: "Launched a point-of-sale product after 7 months of customer interviews and development. Registered the company and onboarded 12 shops in the first month.",
        daysAgo: 58,
        scores: [82, 76, 74, 70, 78],
        skills: ["business", "programming", "leadership"],
      },
      {
        type: "first-paying-customer",
        title: "Signed the first paying customer",
        description: "Converted a bakery that had been trialling the app into a paying customer on a monthly plan, confirmed by a signed invoice.",
        daysAgo: 24,
        scores: [60, 62, 70, 58, 80],
        skills: ["business", "communication"],
      },
      {
        type: "revenue-milestone",
        title: "Reached the first $2,000 in monthly recurring revenue",
        description: "Crossed $2,000 MRR with 18 paying shops. Verified with billing dashboard exports.",
        daysAgo: 5,
        scores: [74, 78, 76, 60, 84],
        skills: ["business", "finance"],
      },
    ],
  },
  {
    email: "grace@ascend.demo",
    password: "AscendDemo#2026",
    username: "grace_finance",
    display_name: "Grace Wanjiku (demo)",
    bio: "Analyst and community organiser in Nairobi. DEMO PROFILE with sample data.",
    country: "Kenya",
    region: "Nairobi County",
    achievements: [
      {
        type: "promotion",
        title: "Promoted to senior financial analyst",
        description: "Promoted after leading a forecasting project that reduced budget variance by 18% across three departments.",
        daysAgo: 50,
        scores: [68, 66, 78, 55, 78],
        skills: ["finance", "leadership"],
      },
      {
        type: "community-initiative",
        title: "Organised a weekend coding club for 25 students",
        description: "Founded and ran a weekend coding club for 25 secondary school students, with 8 volunteers teaching sessions every Saturday.",
        daysAgo: 12,
        scores: [64, 84, 80, 70, 74],
        skills: ["leadership", "communication", "programming"],
      },
    ],
  },
  {
    email: "kenji@ascend.demo",
    password: "AscendDemo#2026",
    username: "kenji_sprints",
    display_name: "Kenji Sato (demo)",
    bio: "Student and hackathon regular in Osaka. DEMO PROFILE with sample data.",
    country: "Japan",
    region: "Osaka",
    achievements: [
      {
        type: "technical-course",
        title: "Completed an algorithms and data structures course",
        description: "Finished the course with distinction and solved all 120 practice problems in the syllabus.",
        daysAgo: 36,
        scores: [58, 40, 82, 44, 78],
        skills: ["programming"],
      },
      {
        type: "hackathon-result",
        title: "Won a university hackathon with a study planner",
        description: "Led a team of three to win first place out of 30 teams with a study planner that schedules revision around exam dates.",
        daysAgo: 7,
        scores: [64, 58, 70, 76, 76],
        skills: ["programming", "design"],
      },
    ],
  },
];

/**
 * Seed the local development database. Clearly labeled demo data only:
 * every demo profile has is_demo = true and a "(demo)" display name.
 * Does nothing when profiles already exist.
 */
export async function seedLocalDatabase(adapter: LocalAdapter): Promise<boolean> {
  const existing = await adapter.select("profiles", { limit: 1 });
  if (existing.length > 0) return false;

  // Catalog -----------------------------------------------------------------
  const categoryIds = new Map<string, string>();
  for (const c of CATEGORY_SEED) {
    const id = newId();
    categoryIds.set(c.slug, id);
    await adapter.insert("categories", { id, ...c });
  }
  const typeIds = new Map<string, string>();
  const typeBase = new Map<string, number>();
  for (const t of ACHIEVEMENT_TYPE_SEED) {
    const id = newId();
    typeIds.set(t.slug, id);
    typeBase.set(t.slug, t.base_xp);
    await adapter.insert("achievement_types", {
      id,
      category_id: categoryIds.get(t.category),
      slug: t.slug,
      name: t.name,
      base_xp: t.base_xp,
      active: true,
    });
  }
  const skillIds = new Map<string, string>();
  for (const s of SKILL_SEED) {
    const id = newId();
    skillIds.set(s.slug, id);
    await adapter.insert("skills", { id, ...s });
  }
  await adapter.insertMany(
    "level_thresholds",
    buildLevelThresholds().map((t) => ({ ...t })),
  );
  for (const m of MISSION_SEED) {
    await adapter.insert("missions", {
      id: newId(),
      slug: m.slug,
      title: m.title,
      description: m.description,
      cadence: m.cadence,
      xp_reward: m.xp_reward,
      skill_id: m.skill ? skillIds.get(m.skill) : null,
      sort_order: m.sort_order,
      active: true,
    });
  }

  const store = new BaseStore(adapter);

  // Public figures ----------------------------------------------------------
  for (const f of PUBLIC_FIGURE_SEED) {
    const figureId = newId();
    const sourceIds = new Map<string, string>();
    for (const s of f.sources) {
      const sid = newId();
      sourceIds.set(s.key, sid);
      await adapter.insert("public_figure_sources", {
        id: sid,
        figure_id: figureId,
        title: s.title,
        url: s.url,
        publisher: s.publisher,
        accessed_on: "2026-12-26",
      });
    }
    await adapter.insert("public_figures", {
      id: figureId,
      slug: f.slug,
      full_name: f.full_name,
      headline: f.headline,
      bio: f.bio,
      country: f.country,
      field: f.field,
      image_url: null,
      skills: f.skills,
      timeline: f.timeline,
      achievements: f.achievements.map((a) => ({
        title: a.title,
        date: a.date,
        description: a.description,
        source_ids: [sourceIds.get(a.source)].filter(Boolean),
      })),
      estimated_xp: f.estimated_xp,
      estimated_level: 1, // filled below
      estimated_score_note:
        "Estimated Ascend score from publicly reported milestones. Not self-reported and not verified by the person named.",
      status: "unclaimed",
      claimed_by: null,
      claim_status: "none",
      claim_note: null,
      identity_verified: false,
      created_at: daysAgo(1),
      updated_at: daysAgo(1),
    });
  }
  const thresholds = buildLevelThresholds();
  {
    const { levelForXp } = await import("@/lib/xp");
    const figures = await adapter.select<{ id: string; estimated_xp: number }>("public_figures");
    for (const fig of figures) {
      await adapter.update("public_figures", { id: fig.id }, { estimated_level: levelForXp(fig.estimated_xp, thresholds) });
    }
  }

  // Demo users --------------------------------------------------------------
  const reviewer = SEED_USERS.find((u) => u.role === "reviewer") ?? SEED_USERS[0];
  const backdates: { table: string; where: Record<string, string>; patch: Record<string, unknown> }[] = [];
  const approvedRefs: { id: string; ownerUsername: string }[] = [];

  for (const u of SEED_USERS) {
    const userId = newId();
    await adapter.insert("local_users", {
      id: userId,
      email: u.email,
      password_hash: hashPassword(u.password),
      created_at: daysAgo(80),
    });
    await store.createProfile({
      id: userId,
      username: u.username,
      display_name: u.display_name,
      role: u.role ?? "user",
      is_demo: true,
    });
    await store.updateProfile(userId, {
      bio: u.bio,
      country: u.country,
      region: u.region,
      onboarded: true,
    });
    await adapter.update("profile_settings", { user_id: userId }, { updated_at: daysAgo(80) });
    await adapter.update("profiles", { id: userId }, { created_at: daysAgo(80), updated_at: daysAgo(80) });
  }

  const reviewerProfile = await store.getProfileByUsername(reviewer.username);

  // Achievements ------------------------------------------------------------
  for (const u of SEED_USERS) {
    const owner = await store.getProfileByUsername(u.username);
    if (!owner) continue;
    for (const a of u.achievements) {
      const typeId = typeIds.get(a.type);
      if (!typeId) continue;
      const completed = daysAgo(a.daysAgo).slice(0, 10);
      const achievement = await store.createAchievement(owner.id, {
        title: a.title,
        description: a.description,
        achievement_type_id: typeId,
        completed_on: completed,
        external_url: a.links?.[0] ?? null,
        links: a.links ?? [],
        skill_ids: (a.skills ?? []).map((s) => skillIds.get(s)).filter((x): x is string => Boolean(x)),
        fingerprint: `seed:${u.username}:${a.type}:${a.title}`,
      });
      const createdIso = daysAgo(a.daysAgo);
      backdates.push({
        table: "achievements",
        where: { id: achievement.id },
        patch: { created_at: createdIso, updated_at: createdIso },
      });

      const status = a.status ?? "approved";
      if (status === "approved" && a.scores && reviewerProfile) {
        const [difficulty, impact, consistency, originality, evidence] = a.scores;
        const scores: AssessmentScores = { difficulty, impact, consistency, originality, evidence };
        await store.decideAchievement({
          achievementId: achievement.id,
          reviewer: { id: reviewerProfile.id, role: "reviewer" },
          decision: "approve",
          scores: { ...scores, evidence_quality: evidence },
          notes: "Demo seed approval. Evidence reviewed against the rubric.",
        });
        backdates.push({
          table: "achievements",
          where: { id: achievement.id },
          patch: { created_at: createdIso, updated_at: createdIso, xp_awarded_at: createdIso },
        });
        backdates.push({
          table: "xp_ledger",
          where: { idempotency_key: `achievement:${achievement.id}` },
          patch: { created_at: createdIso },
        });
        backdates.push({
          table: "notifications",
          where: { user_id: owner.id },
          patch: { read_at: createdIso },
        });
        approvedRefs.push({ id: achievement.id, ownerUsername: u.username });
      } else if (status === "under_review" || status === "submitted") {
        await store.addReview({
          achievement_id: achievement.id,
          reviewer_id: null,
          kind: "ai",
          decision: "recommend",
          difficulty: 60,
          impact: 55,
          consistency: 60,
          originality: 62,
          evidence_quality: 70,
          confidence: status === "under_review" ? 0.72 : 0.41,
          notes:
            "Heuristic pre-assessment (demo seed). Specific outcome described; evidence link present. A human reviewer must confirm documents.",
          missing_evidence: status === "submitted" ? ["A document that confirms the outcome (certificate, letter or photo)."] : [],
          fraud_flags: [],
          engine: "demo-seed",
        });
        await store.updateAchievementStatus(achievement.id, status);
      }
    }
  }

  // Social graph, reactions, comments ---------------------------------------
  const allProfiles = (await adapter.select<{ id: string; username: string }>("profiles")).filter(
    (p) => !["ascend_admin", "ascend_reviewer"].includes(p.username),
  );
  const byUsername = new Map(allProfiles.map((p) => [p.username, p.id]));
  const followPairs: [string, string][] = [
    ["maya_chen", "dev_arjun"],
    ["maya_chen", "lina_designs"],
    ["maya_chen", "sofia_writes"],
    ["dev_arjun", "maya_chen"],
    ["dev_arjun", "omar_builds"],
    ["lina_designs", "maya_chen"],
    ["lina_designs", "sofia_writes"],
    ["coach_ravi", "maya_chen"],
    ["sofia_writes", "maya_chen"],
    ["omar_builds", "grace_finance"],
    ["grace_finance", "omar_builds"],
    ["kenji_sprints", "dev_arjun"],
    ["kenji_sprints", "maya_chen"],
  ];
  for (const [a, b] of followPairs) {
    const aid = byUsername.get(a);
    const bid = byUsername.get(b);
    if (aid && bid) {
      await adapter.insert("follows", { follower_id: aid, following_id: bid, created_at: daysAgo(10) });
    }
  }

  const commentTexts = [
    "This is a serious milestone. Well done!",
    "Love the consistency here. How long did the preparation take?",
    "Documented clearly — that makes it easy to trust.",
    "Really inspiring. I am working toward something similar.",
  ];
  let reactionIdx = 0;
  let commentIdx = 0;
  for (const ref of approvedRefs) {
    const others = allProfiles.filter((p) => p.username !== ref.ownerUsername);
    for (let i = 0; i < 3; i++) {
      const other = others[(reactionIdx + i * 2) % others.length];
      if (!other) continue;
      await adapter.insert("reactions", {
        user_id: other.id,
        achievement_id: ref.id,
        type: ["clap", "fire", "inspired", "respect"][reactionIdx % 4],
        created_at: daysAgo(2),
      });
    }
    reactionIdx++;
    if (reactionIdx % 2 === 0) {
      const commenter = others[commentIdx % others.length];
      if (commenter) {
        await adapter.insert("comments", {
          id: newId(),
          achievement_id: ref.id,
          user_id: commenter.id,
          body: commentTexts[commentIdx % commentTexts.length],
          status: "visible",
          created_at: daysAgo(1),
        });
        commentIdx++;
      }
    }
  }

  // Backdate seeded records so weekly/monthly leaderboards have real spread.
  for (const b of backdates) {
    await adapter.update(b.table, b.where as Record<string, string>, b.patch);
  }

  // Recompute profile totals and levels with the backdated ledger timestamps.
  const profiles = await adapter.select<{ id: string; username: string }>("profiles");
  for (const p of profiles) {
    const ledger = await adapter.select<{ amount: number; verified: boolean }>("xp_ledger", { where: { user_id: p.id } });
    const total = ledger.reduce((s, e) => s + e.amount, 0);
    const verified = ledger.filter((e) => e.verified).reduce((s, e) => s + e.amount, 0);
    const { levelForXp } = await import("@/lib/xp");
    await adapter.update("profiles", { id: p.id }, { total_xp: total, verified_xp: verified, level: levelForXp(total, thresholds) });
  }

  void typeBase;
  return true;
}
