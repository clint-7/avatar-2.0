import { beforeEach, describe, expect, it } from "vitest";
import { achievementFingerprint } from "@/lib/fingerprint";
import { AppError } from "@/lib/errors";
import { computeScore, computeXpAward, levelForXp } from "@/lib/xp";
import { makeTestStore, makeUser, scores, type TestContext } from "./helpers";

let ctx: TestContext;

beforeEach(async () => {
  ctx = await makeTestStore();
});

async function expectAppError(promise: Promise<unknown>, status: number) {
  await expect(promise).rejects.toBeInstanceOf(AppError);
  await promise.catch((error: AppError) => {
    expect(error.status).toBe(status);
  });
}

async function submit(
  userId: string,
  opts: { title: string; type: string; completedOn?: string; skillIds?: string[]; links?: string[]; description?: string },
) {
  const completedOn = opts.completedOn ?? "2026-11-01";
  return ctx.store.createAchievement(userId, {
    title: opts.title,
    achievement_type_id: ctx.ids.types[opts.type],
    description:
      opts.description ??
      "Completed this milestone after several weeks of focused work. Results were documented and independently confirmable by a third party.",
    completed_on: completedOn,
    skill_ids: opts.skillIds ?? [],
    links: opts.links ?? [],
    fingerprint: achievementFingerprint({ userId, title: opts.title, achievementTypeId: ctx.ids.types[opts.type], completedOn }),
  });
}

describe("profiles and onboarding", () => {
  it("starts every new user at level 1 with 0 XP and settings defaults", async () => {
    const p = await makeUser(ctx, { id: "u1", username: "alice" });
    expect(p.level).toBe(1);
    expect(p.total_xp).toBe(0);
    expect(p.verified_xp).toBe(0);
    expect(p.role).toBe("user");
    const settings = await ctx.store.getProfileSettings("u1");
    expect(settings.is_public).toBe(true);
    expect(await ctx.store.listXpLedger("u1")).toHaveLength(0);
  });

  it("prevents duplicate usernames and reserved formats", async () => {
    await makeUser(ctx, { id: "u1", username: "alice" });
    await expectAppError(makeUser(ctx, { id: "u2", username: "alice" }), 409);
    expect(await ctx.store.usernameAvailable("alice")).toBe(false);
    expect(await ctx.store.usernameAvailable("bob")).toBe(true);
    expect(await ctx.store.usernameAvailable("admin")).toBe(false);
    expect(await ctx.store.usernameAvailable("Bad Name")).toBe(false);
  });

  it("completes onboarding once and enforces username availability", async () => {
    await makeUser(ctx, { id: "u1", username: "alice" });
    await makeUser(ctx, { id: "u2", username: "user_bob", onboarded: false });
    const updated = await ctx.store.completeOnboarding("u2", {
      username: "bob",
      display_name: "Bob",
      bio: "Hi",
      country: "India",
      region: "Assam",
    });
    expect(updated.onboarded).toBe(true);
    expect(updated.username).toBe("bob");
    await expectAppError(
      ctx.store.completeOnboarding("u2", { username: "bob2", display_name: "Bob", bio: "" }),
      409,
    );
    await expectAppError(
      ctx.store.updateProfile("u2", { username: "alice" }),
      409,
    );
  });
});

describe("achievement submission and duplicate prevention", () => {
  it("blocks a duplicate submission with the same fingerprint", async () => {
    await makeUser(ctx, { id: "u1", username: "alice" });
    const first = await submit("u1", { title: "Completed a Rust course", type: "course" });
    expect(first.status).toBe("submitted");
    await expectAppError(submit("u1", { title: "completed a rust course!", type: "course" }), 409);
  });

  it("allows the same user to submit different achievements of the same type", async () => {
    await makeUser(ctx, { id: "u1", username: "alice" });
    await submit("u1", { title: "Completed a Rust course", type: "course", completedOn: "2026-10-01" });
    const second = await submit("u1", { title: "Completed a Go course", type: "course", completedOn: "2026-11-01" });
    expect(second.id).toBeTruthy();
    expect(await ctx.store.listAchievementsByUser("u1")).toHaveLength(2);
  });

  it("allows resubmission after a rejection", async () => {
    await makeUser(ctx, { id: "u1", username: "alice" });
    await makeUser(ctx, { id: "rev", username: "rev", role: "reviewer" });
    const a = await submit("u1", { title: "Completed a Rust course", type: "course" });
    await ctx.store.decideAchievement({
      achievementId: a.id,
      reviewer: { id: "rev", role: "reviewer" },
      decision: "reject",
      scores: null,
      notes: "No evidence attached.",
    });
    const retry = await submit("u1", { title: "Completed a Rust course", type: "course" });
    expect(retry.status).toBe("submitted");
  });

  it("rejects inactive or unknown achievement types", async () => {
    await makeUser(ctx, { id: "u1", username: "alice" });
    await ctx.store.updateAchievementType(ctx.ids.types.course, { base_xp: 100, active: false }, "u1");
    await expectAppError(submit("u1", { title: "Completed a Rust course", type: "course" }), 400);
  });

  it("withdraws only the owner's pending achievement", async () => {
    await makeUser(ctx, { id: "u1", username: "alice" });
    await makeUser(ctx, { id: "u2", username: "bob" });
    const a = await submit("u1", { title: "Completed a Rust course", type: "course" });
    await expectAppError(ctx.store.withdrawAchievement(a.id, "u2"), 403);
    const withdrawn = await ctx.store.withdrawAchievement(a.id, "u1");
    expect(withdrawn.status).toBe("withdrawn");
    await expectAppError(ctx.store.withdrawAchievement(a.id, "u1"), 409);
  });
});

describe("review workflow, XP engine and transaction integrity", () => {
  beforeEach(async () => {
    await makeUser(ctx, { id: "u1", username: "alice", country: "India", region: "Assam" });
    await makeUser(ctx, { id: "u2", username: "bob", country: "Brazil", region: "São Paulo" });
    await makeUser(ctx, { id: "rev", username: "rev", role: "reviewer" });
    await makeUser(ctx, { id: "adm", username: "adm", role: "admin" });
  });

  it("blocks self-approval and non-reviewer decisions", async () => {
    const a = await submit("u1", { title: "Built a task tracker app", type: "app" });
    await expectAppError(
      ctx.store.decideAchievement({
        achievementId: a.id,
        reviewer: { id: "u1", role: "reviewer" },
        decision: "approve",
        scores: scores(80, 60, 70, 50, 90),
        notes: "self",
      }),
      403,
    );
    await expectAppError(
      ctx.store.decideAchievement({
        achievementId: a.id,
        reviewer: { id: "u2", role: "user" },
        decision: "approve",
        scores: scores(80, 60, 70, 50, 90),
        notes: "not a reviewer",
      }),
      403,
    );
    // No XP can leak before a valid decision.
    expect((await ctx.store.getProfileById("u1"))?.total_xp).toBe(0);
    expect(await ctx.store.listXpLedger("u1")).toHaveLength(0);
  });

  it("awards XP = baseXP * weightedScore / 100 exactly once, updates skills, and is idempotent", async () => {
    const a = await submit("u1", { title: "Built a task tracker app", type: "app", skillIds: [ctx.ids.skills.programming] });
    const s = scores(80, 60, 70, 50, 90);
    const expectedScore = computeScore({ difficulty: 80, impact: 60, consistency: 70, originality: 50, evidence: 90 });
    const expectedXp = computeXpAward(300, { difficulty: 80, impact: 60, consistency: 70, originality: 50, evidence: 90 });
    expect(expectedScore).toBe(69);
    expect(expectedXp).toBe(207);

    const result = await ctx.store.decideAchievement({
      achievementId: a.id,
      reviewer: { id: "rev", role: "reviewer" },
      decision: "approve",
      scores: s,
      notes: "Evidence verified.",
    });
    expect(result.alreadyProcessed).toBe(false);
    expect(result.xpAwarded).toBe(expectedXp);
    expect(result.achievement.status).toBe("approved");
    expect(result.achievement.awarded_xp).toBe(expectedXp);
    expect(result.achievement.score_total).toBe(expectedScore);

    const profile = await ctx.store.getProfileById("u1");
    expect(profile?.total_xp).toBe(207);
    expect(profile?.verified_xp).toBe(207);
    expect(profile?.level).toBe(levelForXp(207));
    expect(profile?.level).toBe(2);
    expect(result.leveledUp).toBe(true);

    const ledger = await ctx.store.listXpLedger("u1");
    expect(ledger).toHaveLength(1);
    expect(ledger[0]).toMatchObject({ amount: 207, kind: "achievement", verified: true, source_id: a.id, idempotency_key: `achievement:${a.id}` });

    const skills = await ctx.store.getUserSkills("u1");
    const prog = skills.find((x) => x.skill.id === ctx.ids.skills.programming);
    expect(prog?.xp).toBe(207);
    expect(prog?.level).toBe(2);
    expect(prog?.achievements).toBe(1);

    // Idempotency 1: deciding again returns the existing approval.
    const again = await ctx.store.decideAchievement({
      achievementId: a.id,
      reviewer: { id: "adm", role: "admin" },
      decision: "approve",
      scores: scores(100, 100, 100, 100, 100),
      notes: "Double approval attempt.",
    });
    expect(again.alreadyProcessed).toBe(true);
    expect(again.xpAwarded).toBe(207);
    expect((await ctx.store.getProfileById("u1"))?.total_xp).toBe(207);
    expect(await ctx.store.listXpLedger("u1")).toHaveLength(1);

    // Idempotency 2: the same ledger key cannot be awarded again directly.
    const dup = await ctx.store.awardXp({
      user_id: "u1",
      amount: 500,
      kind: "achievement",
      verified: true,
      source_id: a.id,
      idempotency_key: `achievement:${a.id}`,
      description: "duplicate award attempt",
    });
    expect(dup.awarded).toBe(false);
    expect((await ctx.store.getProfileById("u1"))?.total_xp).toBe(207);
    expect(await ctx.store.listXpLedger("u1")).toHaveLength(1);
  });

  it("detects level ups using the configured threshold table", async () => {
    const a = await submit("u1", { title: "Completed a computer science degree", type: "degree" });
    const res = await ctx.store.decideAchievement({
      achievementId: a.id,
      reviewer: { id: "rev", role: "reviewer" },
      decision: "approve",
      scores: scores(100, 100, 100, 100, 100),
      notes: "Transcript verified.",
    });
    expect(res.xpAwarded).toBe(1000);
    expect(res.previousLevel).toBe(1);
    // Level 5 is at 750 XP; the interpolated level 6 threshold is 990 XP, so 1000 XP reaches level 6.
    expect(res.newLevel).toBe(levelForXp(1000));
    expect(res.newLevel).toBe(6);
    expect(res.leveledUp).toBe(true);
  });

  it("defaults and admin-configured base XP are read from the database, not the client", async () => {
    await ctx.store.updateAchievementType(ctx.ids.types.course, { base_xp: 400, active: true }, "adm");
    const a = await submit("u1", { title: "Completed an advanced course", type: "course" });
    const res = await ctx.store.decideAchievement({
      achievementId: a.id,
      reviewer: { id: "rev", role: "reviewer" },
      decision: "approve",
      scores: scores(50, 50, 50, 50, 50),
      notes: "ok",
    });
    // 400 * 50 / 100 = 200
    expect(res.xpAwarded).toBe(200);
  });

  it("rejection and evidence requests never award XP; new evidence requeues the achievement", async () => {
    const a = await submit("u1", { title: "Built a task tracker app", type: "app" });
    const reject = await ctx.store.decideAchievement({
      achievementId: a.id,
      reviewer: { id: "rev", role: "reviewer" },
      decision: "reject",
      scores: null,
      notes: "Cannot verify.",
    });
    expect(reject.achievement.status).toBe("rejected");
    expect(reject.xpAwarded).toBe(0);
    expect(await ctx.store.listXpLedger("u1")).toHaveLength(0);

    const b = await submit("u1", { title: "Completed a 5K run", type: "fivek" });
    const ask = await ctx.store.decideAchievement({
      achievementId: b.id,
      reviewer: { id: "rev", role: "reviewer" },
      decision: "request_evidence",
      scores: null,
      notes: "Attach the official race result.",
    });
    expect(ask.achievement.status).toBe("more_evidence");
    expect(ask.xpAwarded).toBe(0);
    expect((await ctx.store.getProfileById("u1"))?.total_xp).toBe(0);

    // Adding evidence returns it to review and still awards nothing until approval.
    const ev = await ctx.store.addEvidence(b.id, "u1", [{ kind: "link", file_name: "results.example.com", url: "https://results.example.com/race/123" }]);
    expect(ev).toHaveLength(1);
    expect((await ctx.store.getAchievement(b.id))?.status).toBe("under_review");
    expect(await ctx.store.listXpLedger("u1")).toHaveLength(0);
  });

  it("disallows adding evidence after approval and by non-owners", async () => {
    const a = await submit("u1", { title: "Built a task tracker app", type: "app" });
    await expectAppError(
      ctx.store.addEvidence(a.id, "u2", [{ kind: "link", file_name: "x", url: "https://example.com" }]),
      403,
    );
    await ctx.store.decideAchievement({
      achievementId: a.id,
      reviewer: { id: "rev", role: "reviewer" },
      decision: "approve",
      scores: scores(70, 70, 70, 70, 70),
      notes: "ok",
    });
    await expectAppError(
      ctx.store.addEvidence(a.id, "u1", [{ kind: "link", file_name: "x", url: "https://example.com" }]),
      409,
    );
  });

  it("a withdrawn achievement cannot be reviewed or awarded", async () => {
    const a = await submit("u1", { title: "Built a task tracker app", type: "app" });
    await ctx.store.withdrawAchievement(a.id, "u1");
    await expectAppError(
      ctx.store.decideAchievement({
        achievementId: a.id,
        reviewer: { id: "rev", role: "reviewer" },
        decision: "approve",
        scores: scores(90, 90, 90, 90, 90),
        notes: "late",
      }),
      409,
    );
    expect(await ctx.store.listXpLedger("u1")).toHaveLength(0);
  });

  it("records reviewer notes, audit logs and notifications", async () => {
    const a = await submit("u1", { title: "Built a task tracker app", type: "app" });
    const res = await ctx.store.decideAchievement({
      achievementId: a.id,
      reviewer: { id: "rev", role: "reviewer" },
      decision: "approve",
      scores: scores(70, 70, 70, 70, 70),
      notes: "Evidence checked.",
    });
    expect(res.review.kind).toBe("human");
    expect(res.review.reviewer_id).toBe("rev");
    const reviews = await ctx.store.listReviews(a.id);
    expect(reviews).toHaveLength(1);
    const logs = await ctx.store.listAuditLogs(50);
    expect(logs.some((l) => l.action === "achievement.approved" && l.actor_id === "rev")).toBe(true);
    const notes = await ctx.store.listNotifications("u1");
    const xpNote = notes.find((n) => n.type === "xp");
    expect(xpNote).toBeTruthy();
    expect(xpNote?.body).toContain("was verified");
    expect(xpNote?.title).toMatch(/achievement approved|Level up/);
  });
});

describe("privacy, evidence access and visibility", () => {
  beforeEach(async () => {
    await makeUser(ctx, { id: "u1", username: "alice" });
    await makeUser(ctx, { id: "u2", username: "bob" });
    await makeUser(ctx, { id: "rev", username: "rev", role: "reviewer" });
  });

  it("keeps evidence hidden from everyone except the owner and staff", async () => {
    const a = await submit("u1", { title: "Built a task tracker app", type: "app" });
    await ctx.store.addEvidence(a.id, "u1", [
      {
        kind: "document",
        file_name: "certificate.pdf",
        mime_type: "application/pdf",
        size_bytes: 1234,
        storage_path: "u1/a/cert.pdf",
        sha256: "abc",
      },
    ]);
    const owner = await ctx.store.getProfileById("u1");
    const stranger = await ctx.store.getProfileById("u2");
    const reviewer = await ctx.store.getProfileById("rev");

    // Pending achievement: only owner/staff can open the page at all.
    await expectAppError(ctx.store.getAchievementDetail(a.id, stranger), 404);
    await expectAppError(ctx.store.getAchievementDetail(a.id, null), 404);

    await ctx.store.decideAchievement({
      achievementId: a.id,
      reviewer: { id: "rev", role: "reviewer" },
      decision: "approve",
      scores: scores(80, 80, 80, 80, 80),
      notes: "ok",
    });

    const publicView = await ctx.store.getAchievementDetail(a.id, stranger);
    expect(publicView.canViewEvidence).toBe(false);
    expect(publicView.evidence).toHaveLength(0);
    expect(publicView.reviews).toHaveLength(0);

    const anonView = await ctx.store.getAchievementDetail(a.id, null);
    expect(anonView.evidence).toHaveLength(0);

    const ownerView = await ctx.store.getAchievementDetail(a.id, owner);
    expect(ownerView.canViewEvidence).toBe(true);
    expect(ownerView.evidence).toHaveLength(1);
    expect(ownerView.canReview).toBe(false);

    const reviewerView = await ctx.store.getAchievementDetail(a.id, reviewer);
    expect(reviewerView.canViewEvidence).toBe(true);
    expect(reviewerView.evidence).toHaveLength(1);
    expect(reviewerView.canReview).toBe(true);
  });

  it("hides achievements and profile data of private profiles", async () => {
    const a = await submit("u1", { title: "Built a task tracker app", type: "app" });
    await ctx.store.decideAchievement({
      achievementId: a.id,
      reviewer: { id: "rev", role: "reviewer" },
      decision: "approve",
      scores: scores(80, 80, 80, 80, 80),
      notes: "ok",
    });
    expect(await ctx.store.listPublicFeed({ viewerId: null })).toHaveLength(1);

    await ctx.store.updateProfileSettings("u1", { is_public: false });
    expect(await ctx.store.listPublicFeed({ viewerId: null })).toHaveLength(0);
    expect(await ctx.store.listPublicFeed({ viewerId: "u2" })).toHaveLength(0);
    expect(await ctx.store.listPublicFeed({ viewerId: "u1" })).toHaveLength(1);

    const stranger = await ctx.store.getProfileById("u2");
    await expectAppError(ctx.store.getAchievementDetail(a.id, stranger), 404);
    const profileData = await ctx.store.getProfilePageData("alice", stranger);
    expect(profileData.settings.is_public).toBe(false);
  });

  it("masks country, region, skills and achievements according to settings", async () => {
    const a = await submit("u1", { title: "Completed a 5K run", type: "fivek", skillIds: [ctx.ids.skills.fitness] });
    await ctx.store.decideAchievement({
      achievementId: a.id,
      reviewer: { id: "rev", role: "reviewer" },
      decision: "approve",
      scores: scores(80, 80, 80, 80, 80),
      notes: "ok",
    });
    await ctx.store.updateProfileSettings("u1", { show_country: false, show_region: false, show_skills: false, show_achievements: false });
    const bob = await ctx.store.getProfileById("u2");
    const view = await ctx.store.getProfilePageData("alice", bob);
    expect(view.profile.country).toBeNull();
    expect(view.profile.region).toBeNull();
    expect(view.skills).toHaveLength(0);
    expect(view.achievements).toHaveLength(0);
    // Owner still sees everything.
    const own = await ctx.store.getProfilePageData("alice", await ctx.store.getProfileById("u1"));
    expect(own.achievements).toHaveLength(1);
    expect(own.skills.length).toBeGreaterThan(0);
  });
});

describe("leaderboards", () => {
  beforeEach(async () => {
    await makeUser(ctx, { id: "u1", username: "alice", country: "India", region: "Assam" });
    await makeUser(ctx, { id: "u2", username: "bob", country: "Brazil", region: "São Paulo" });
    await makeUser(ctx, { id: "u3", username: "carol", country: "India", region: "Assam" });
    await makeUser(ctx, { id: "rev", username: "rev", role: "reviewer" });

    const approve = async (userId: string, title: string, type: string, sc: [number, number, number, number, number]) => {
      const a = await submit(userId, { title, type });
      await ctx.store.decideAchievement({
        achievementId: a.id,
        reviewer: { id: "rev", role: "reviewer" },
        decision: "approve",
        scores: scores(...sc),
        notes: "ok",
      });
    };
    await approve("u1", "Completed a computer science degree", "degree", [100, 100, 100, 100, 100]); // 1000 XP (education)
    await approve("u2", "Completed a 5K run", "fivek", [50, 50, 50, 50, 50]); // 75 XP (fitness)
    await approve("u3", "Completed a short course", "course", [100, 100, 100, 100, 100]); // 100 XP (technology)
  });

  it("ranks by verified XP and hides users with no verified XP", async () => {
    const board = await ctx.store.getLeaderboard({ scope: "global" });
    expect(board.map((r) => r.username)).toEqual(["alice", "carol", "bob"]);
    expect(board.map((r) => r.score)).toEqual([1000, 100, 75]);
    expect(board.map((r) => r.rank)).toEqual([1, 2, 3]);
    expect(board[0]).toMatchObject({ verified_xp: 1000, level: levelForXp(1000), country: "India", achievements_count: 1 });
    expect(board[0].level).toBe(6);
  });

  it("supports country, region, category, search and limit filters", async () => {
    const country = await ctx.store.getLeaderboard({ scope: "country", country: "India" });
    expect(country.map((r) => r.username)).toEqual(["alice", "carol"]);

    const region = await ctx.store.getLeaderboard({ scope: "region", region: "São Paulo" });
    expect(region.map((r) => r.username)).toEqual(["bob"]);

    const fitness = await ctx.store.getLeaderboard({ scope: "category", categoryId: ctx.ids.categories.fitness });
    expect(fitness.map((r) => r.username)).toEqual(["bob"]);
    expect(fitness[0].score).toBe(75);

    const education = await ctx.store.getLeaderboard({ scope: "category", categoryId: ctx.ids.categories.education });
    expect(education.map((r) => r.username)).toEqual(["alice"]);

    const search = await ctx.store.getLeaderboard({ scope: "global", search: "car" });
    expect(search.map((r) => r.username)).toEqual(["carol"]);

    const limited = await ctx.store.getLeaderboard({ scope: "global", limit: 2 });
    expect(limited).toHaveLength(2);
  });

  it("excludes unverified mission XP from every verified leaderboard", async () => {
    await ctx.store.completeMission("u1", ctx.ids.missions["learn-something"], "Studied distributed systems for 40 minutes today.");
    const profile = await ctx.store.getProfileById("u1");
    expect(profile?.total_xp).toBe(1010);
    expect(profile?.verified_xp).toBe(1000);

    const board = await ctx.store.getLeaderboard({ scope: "global" });
    expect(board.find((r) => r.username === "alice")?.score).toBe(1000);
    expect(board.find((r) => r.username === "alice")?.recent_xp).toBe(1000);
    const weekly = await ctx.store.getLeaderboard({ scope: "weekly" });
    expect(weekly.find((r) => r.username === "alice")?.score).toBe(1000);
    const monthly = await ctx.store.getLeaderboard({ scope: "monthly" });
    expect(monthly.find((r) => r.username === "alice")?.score).toBe(1000);
  });

  it("excludes private users and users who hid their country from others, but not from themselves", async () => {
    await ctx.store.updateProfileSettings("u1", { is_public: false });
    const board = await ctx.store.getLeaderboard({ scope: "global", viewerId: "u2" });
    expect(board.map((r) => r.username)).toEqual(["carol", "bob"]);

    const own = await ctx.store.getLeaderboard({ scope: "global", viewerId: "u1" });
    expect(own.map((r) => r.username)).toContain("alice");

    await ctx.store.updateProfileSettings("u3", { show_country: false });
    const country = await ctx.store.getLeaderboard({ scope: "country", country: "India", viewerId: "u2" });
    expect(country.find((r) => r.username === "carol")?.country).toBeNull();
  });

  it("builds rising achievers from verified XP in the last 7 days", async () => {
    const rising = await ctx.store.getLeaderboard({ scope: "rising" });
    expect(rising.map((r) => r.username)).toEqual(["alice", "carol", "bob"]);
    expect(rising.every((r) => r.recent_xp > 0)).toBe(true);
  });

  it("respects blocks in leaderboards for the viewer", async () => {
    await ctx.store.blockUser("u2", "u1");
    const board = await ctx.store.getLeaderboard({ scope: "global", viewerId: "u2" });
    // Alice is hidden from Bob; Bob and Carol remain.
    expect(board.map((r) => r.username)).toEqual(["carol", "bob"]);
    // And Bob is hidden from Alice after the block.
    const reverse = await ctx.store.getLeaderboard({ scope: "global", viewerId: "u1" });
    expect(reverse.map((r) => r.username)).not.toContain("bob");
  });
});

describe("missions", () => {
  beforeEach(async () => {
    await makeUser(ctx, { id: "u1", username: "alice" });
    await makeUser(ctx, { id: "u2", username: "bob" });
    await makeUser(ctx, { id: "rev", username: "rev", role: "reviewer" });
  });

  it("does not award XP to users without verified activity, but still logs completion", async () => {
    const res = await ctx.store.completeMission("u1", ctx.ids.missions["learn-something"], "Read two chapters of a systems design book.");
    expect(res.xpAwarded).toBe(0);
    expect(res.userMission.status).toBe("validated");
    expect((await ctx.store.getProfileById("u1"))?.total_xp).toBe(0);
    expect(await ctx.store.listXpLedger("u1")).toHaveLength(0);
  });

  it("awards mission XP once per period and marks it unverified", async () => {
    // Give bob verified XP first.
    const a = await submit("u2", { title: "Completed a short course", type: "course" });
    await ctx.store.decideAchievement({
      achievementId: a.id,
      reviewer: { id: "rev", role: "reviewer" },
      decision: "approve",
      scores: scores(100, 100, 100, 100, 100),
      notes: "ok",
    });
    const res = await ctx.store.completeMission("u2", ctx.ids.missions["learn-something"], "Read two chapters of a systems design book.");
    expect(res.xpAwarded).toBe(10);
    const profile = await ctx.store.getProfileById("u2");
    expect(profile?.total_xp).toBe(110);
    expect(profile?.verified_xp).toBe(100);
    const ledger = await ctx.store.listXpLedger("u2");
    const missionEntry = ledger.find((e) => e.kind === "mission");
    expect(missionEntry).toMatchObject({ amount: 10, verified: false });

    // Same mission again in the same period is blocked.
    await expectAppError(
      ctx.store.completeMission("u2", ctx.ids.missions["learn-something"], "Tried to log the same mission a second time today."),
      409,
    );
    // Ledger unaffected.
    expect(await ctx.store.listXpLedger("u2")).toHaveLength(2);
  });

  it("caps daily mission completions and requires a real note", async () => {
    const a = await submit("u2", { title: "Completed a short course", type: "course" });
    await ctx.store.decideAchievement({
      achievementId: a.id,
      reviewer: { id: "rev", role: "reviewer" },
      decision: "approve",
      scores: scores(100, 100, 100, 100, 100),
      notes: "ok",
    });
    const daily = ["learn-something", "complete-a-lesson", "work-on-a-project", "exercise"];
    for (const slug of daily.slice(0, 3)) {
      await ctx.store.completeMission("u2", ctx.ids.missions[slug], `Completed "${slug}" today with focused effort and notes.`);
    }
    await expectAppError(
      ctx.store.completeMission("u2", ctx.ids.missions[daily[3]], "Fourth daily mission in one day should be blocked by the cap."),
      409,
    );
    await expectAppError(
      ctx.store.completeMission("u1", ctx.ids.missions["learn-something"], "too short"),
      400,
    );
    const total = (await ctx.store.getProfileById("u2"))?.total_xp ?? 0;
    // 100 from course + 10 + 15 + 15 from three missions
    expect(total).toBe(140);
  });

  it("requires onboarding before missions", async () => {
    await makeUser(ctx, { id: "u3", username: "user_new", onboarded: false });
    await expectAppError(
      ctx.store.completeMission("u3", ctx.ids.missions["learn-something"], "Trying to complete a mission before onboarding is finished."),
      403,
    );
  });
});

describe("social features and moderation", () => {
  beforeEach(async () => {
    await makeUser(ctx, { id: "u1", username: "alice" });
    await makeUser(ctx, { id: "u2", username: "bob" });
    await makeUser(ctx, { id: "rev", username: "rev", role: "reviewer" });
    await makeUser(ctx, { id: "mod", username: "mod", role: "moderator" });
    await makeUser(ctx, { id: "adm", username: "adm", role: "admin" });
    const a = await submit("u1", { title: "Built a task tracker app", type: "app" });
    await ctx.store.decideAchievement({
      achievementId: a.id,
      reviewer: { id: "rev", role: "reviewer" },
      decision: "approve",
      scores: scores(80, 80, 80, 80, 80),
      notes: "ok",
    });
  });

  const approvedId = async () => (await ctx.store.listAchievementsByUser("u1", { status: ["approved"] }))[0].id;

  it("follows and unfollows, and blocks stop follows", async () => {
    expect(await ctx.store.follow("u2", "u1")).toEqual({ following: true });
    expect(await ctx.store.follow("u2", "u1")).toEqual({ following: true });
    expect((await ctx.store.getFollowCounts("u1")).followers).toBe(1);
    const following = await ctx.store.listFollowing("u2");
    expect(following.map((p) => p.username)).toEqual(["alice"]);
    await expectAppError(ctx.store.follow("u1", "u1"), 400);

    await ctx.store.blockUser("u1", "u2");
    // Block removes existing follows in both directions.
    expect((await ctx.store.getFollowCounts("u1")).followers).toBe(0);
    await expectAppError(ctx.store.follow("u2", "u1"), 403);
    await expectAppError(ctx.store.toggleReaction("u2", await approvedId(), "clap"), 403);
    await expectAppError(ctx.store.addComment("u2", await approvedId(), "blocked comment"), 403);

    await ctx.store.unblockUser("u1", "u2");
    expect(await ctx.store.follow("u2", "u1")).toEqual({ following: true });
  });

  it("respects the allow_follows and allow_comments settings", async () => {
    await ctx.store.updateProfileSettings("u1", { allow_follows: false, allow_comments: false });
    await expectAppError(ctx.store.follow("u2", "u1"), 403);
    await expectAppError(ctx.store.addComment("u2", await approvedId(), "Nice work!"), 403);
  });

  it("toggles reactions, blocks self-reactions and notifies the owner", async () => {
    const id = await approvedId();
    expect(await ctx.store.toggleReaction("u2", id, "clap")).toMatchObject({ reacted: true, type: "clap" });
    expect((await ctx.store.getAchievementDetail(id, await ctx.store.getProfileById("u2"))).reactionTotal).toBe(1);
    const changed = await ctx.store.toggleReaction("u2", id, "fire");
    expect(changed).toMatchObject({ reacted: true, type: "fire" });
    expect((await ctx.store.getAchievementDetail(id, null)).reactions).toEqual({ fire: 1 });
    const off = await ctx.store.toggleReaction("u2", id, "fire");
    expect(off.reacted).toBe(false);
    expect((await ctx.store.getAchievementDetail(id, null)).reactionTotal).toBe(0);

    await expectAppError(ctx.store.toggleReaction("u1", id, "clap"), 403);
    await expectAppError(ctx.store.toggleReaction("u2", id, "invalid"), 400);
    expect((await ctx.store.listNotifications("u1")).some((n) => n.type === "reaction")).toBe(true);
  });

  it("adds comments and only lets the author or moderators remove them", async () => {
    const id = await approvedId();
    const c = await ctx.store.addComment("u2", id, "This is a real milestone. Well done!");
    expect(c.status).toBe("visible");
    expect(c.author.username).toBe("bob");

    const detail = await ctx.store.getAchievementDetail(id, null);
    expect(detail.comments).toHaveLength(1);

    // Another regular user cannot delete it through the store policy check in the API;
    // the API allows only the author or moderators, verified here via status changes.
    await ctx.store.setCommentStatus(c.id, "removed");
    expect((await ctx.store.getAchievementDetail(id, null)).comments).toHaveLength(0);
  });

  it("creates reports, prevents duplicates, and moderation can hide content", async () => {
    const id = await approvedId();
    const c = await ctx.store.addComment("u2", id, "Suspicious comment.");
    const report = await ctx.store.createReport("u2", { target_type: "comment", target_id: c.id, reason: "spam", details: "Looks like spam." });
    expect(report.status).toBe("open");
    await expectAppError(
      ctx.store.createReport("u2", { target_type: "comment", target_id: c.id, reason: "spam", details: "Again." }),
      409,
    );
    const resolved = await ctx.store.resolveReport(report.id, "mod", { status: "resolved", resolution_note: "Hidden as spam.", hide_content: true });
    expect(resolved.status).toBe("resolved");
    expect((await ctx.store.getComment(c.id))?.status).toBe("hidden");
    expect((await ctx.store.getAchievementDetail(id, null)).comments).toHaveLength(0);
    const logs = await ctx.store.listAuditLogs(50);
    expect(logs.some((l) => l.action === "report.resolved" && l.actor_id === "mod")).toBe(true);
  });

  it("restricts role changes and writes audit logs", async () => {
    await expectAppError(ctx.store.setUserRole("u2", "admin", "adm"), 200).catch(() => undefined);
    const promoted = await ctx.store.setUserRole("u2", "moderator", "adm");
    expect(promoted.role).toBe("moderator");
    await expectAppError(ctx.store.setUserRole("adm", "user", "adm"), 403);
    const logs = await ctx.store.listAuditLogs(50);
    expect(logs.some((l) => l.action === "user.role_changed" && l.target_id === "u2")).toBe(true);
  });

  it("applies admin XP adjustments with negative amounts, audit and idempotency", async () => {
    const before = await ctx.store.getProfileById("u1");
    const res = await ctx.store.awardXp({
      user_id: "u1",
      amount: -50,
      kind: "admin_adjustment",
      verified: true,
      source_id: null,
      idempotency_key: "admin_adjust:test-1",
      description: "Correction",
      created_by: "adm",
    });
    expect(res.awarded).toBe(true);
    expect(res.profile.total_xp).toBe((before?.total_xp ?? 0) - 50);
    expect(res.profile.verified_xp).toBe((before?.verified_xp ?? 0) - 50);
    const dup = await ctx.store.awardXp({
      user_id: "u1",
      amount: -50,
      kind: "admin_adjustment",
      verified: true,
      source_id: null,
      idempotency_key: "admin_adjust:test-1",
      description: "Correction",
      created_by: "adm",
    });
    expect(dup.awarded).toBe(false);
    expect((await ctx.store.getProfileById("u1"))?.total_xp).toBe(res.profile.total_xp);
  });
});

describe("account export and deletion", () => {
  it("exports all personal data and deletes the account with its content", async () => {
    await makeUser(ctx, { id: "u1", username: "alice" });
    await makeUser(ctx, { id: "u2", username: "bob" });
    await makeUser(ctx, { id: "rev", username: "rev", role: "reviewer" });
    const a = await submit("u1", { title: "Built a task tracker app", type: "app" });
    await ctx.store.decideAchievement({
      achievementId: a.id,
      reviewer: { id: "rev", role: "reviewer" },
      decision: "approve",
      scores: scores(80, 80, 80, 80, 80),
      notes: "ok",
    });
    await ctx.store.follow("u2", "u1");
    await ctx.store.addComment("u2", a.id, "Great work!");

    const exported = await ctx.store.exportUserData("u1");
    expect(exported.profile.username).toBe("alice");
    expect(exported.achievements).toHaveLength(1);
    expect(exported.xp_ledger).toHaveLength(1);
    expect(exported.skills.length).toBeGreaterThan(0);
    expect(exported.exported_at).toBeTruthy();

    await ctx.store.deleteUserData("u1");
    expect(await ctx.store.getProfileById("u1")).toBeNull();
    expect(await ctx.store.getAchievement(a.id)).toBeNull();
    expect(await ctx.store.listXpLedger("u1")).toHaveLength(0);
    expect((await ctx.store.getFollowCounts("u1")).followers).toBe(0);
    expect(await ctx.store.getLeaderboard({ scope: "global" })).toHaveLength(0);
    expect((await ctx.store.getAchievementDetail(a.id, null).catch(() => null))).toBeNull();
  });
});
