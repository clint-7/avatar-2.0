import { describe, expect, it } from "vitest";
import {
  achievementCreateSchema,
  loginSchema,
  missionCompleteSchema,
  onboardingSchema,
  passwordSchema,
  registerSchema,
  reportSchema,
  reviewDecisionSchema,
  usernameSchema,
  xpAdjustmentSchema,
} from "@/lib/validation";

describe("account validation", () => {
  it("normalises emails and rejects invalid ones", () => {
    expect(registerSchema.parse({ email: "  User@Example.COM ", password: "longpassword1" }).email).toBe("user@example.com");
    expect(registerSchema.safeParse({ email: "not-an-email", password: "longpassword1" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
  });

  it("enforces password strength", () => {
    expect(passwordSchema.safeParse("short1").success).toBe(false);
    expect(passwordSchema.safeParse("alllettersonly").success).toBe(false);
    expect(passwordSchema.safeParse("1234567890123").success).toBe(false);
    expect(passwordSchema.safeParse("goodpass123").success).toBe(true);
  });

  it("enforces username rules and reserves system names", () => {
    expect(usernameSchema.safeParse("maya_chen").success).toBe(true);
    expect(usernameSchema.safeParse("MAYA").success).toBe(true); // normalised to lowercase
    expect(usernameSchema.parse("MAYA")).toBe("maya");
    expect(usernameSchema.safeParse("ab").success).toBe(false);
    expect(usernameSchema.safeParse("bad name").success).toBe(false);
    expect(usernameSchema.safeParse("bad-name").success).toBe(false);
    expect(usernameSchema.safeParse("_start").success).toBe(false);
    expect(usernameSchema.safeParse("end_").success).toBe(false);
    expect(usernameSchema.safeParse("admin").success).toBe(false);
    expect(usernameSchema.safeParse("support").success).toBe(false);
    expect(usernameSchema.safeParse("a".repeat(25)).success).toBe(false);
  });

  it("validates onboarding", () => {
    expect(onboardingSchema.safeParse({ username: "new_user", display_name: "New User" }).success).toBe(true);
    expect(onboardingSchema.safeParse({ username: "new_user", display_name: "" }).success).toBe(false);
  });
});

describe("achievement validation", () => {
  const base = {
    title: "Passed a certification exam",
    achievement_type_id: "type-1",
    description: "Studied for 10 weeks and passed the exam with a score of 880 out of 1000.",
    completed_on: "2026-11-01",
  };

  it("accepts a valid submission", () => {
    const parsed = achievementCreateSchema.parse({ ...base, links: ["https://example.com/result"] });
    expect(parsed.skill_ids).toEqual([]);
    expect(parsed.planned_documents).toBe(0);
  });

  it("requires a real title and description", () => {
    expect(achievementCreateSchema.safeParse({ ...base, title: "Hi" }).success).toBe(false);
    expect(achievementCreateSchema.safeParse({ ...base, description: "too short" }).success).toBe(false);
  });

  it("rejects a malformed date", () => {
    expect(achievementCreateSchema.safeParse({ ...base, completed_on: "01/11/2026" }).success).toBe(false);
  });

  it("rejects non-http links (XSS schemes)", () => {
    expect(achievementCreateSchema.safeParse({ ...base, links: ["javascript:alert(1)"] }).success).toBe(false);
    expect(achievementCreateSchema.safeParse({ ...base, external_url: "data:text/html,hi" }).success).toBe(false);
  });

  it("limits linked skills and links", () => {
    expect(achievementCreateSchema.safeParse({ ...base, skill_ids: ["1", "2", "3", "4", "5", "6"] }).success).toBe(false);
    expect(achievementCreateSchema.safeParse({ ...base, links: Array.from({ length: 6 }, (_, i) => `https://example.com/${i}`) }).success).toBe(false);
  });
});

describe("review, mission, report and admin validation", () => {
  it("validates reviewer decisions and score ranges", () => {
    const good = { decision: "approve", difficulty: 80, impact: 70, consistency: 60, originality: 55, evidence_quality: 90, notes: "Checked evidence." };
    expect(reviewDecisionSchema.safeParse(good).success).toBe(true);
    expect(reviewDecisionSchema.safeParse({ ...good, difficulty: 101 }).success).toBe(false);
    expect(reviewDecisionSchema.safeParse({ ...good, impact: -1 }).success).toBe(false);
    expect(reviewDecisionSchema.safeParse({ ...good, decision: "approve_self" }).success).toBe(false);
    expect(reviewDecisionSchema.safeParse({ ...good, notes: "" }).success).toBe(false);
  });

  it("requires a meaningful mission note", () => {
    expect(missionCompleteSchema.safeParse({ mission_id: "m1", note: "short" }).success).toBe(false);
    expect(missionCompleteSchema.safeParse({ mission_id: "m1", note: "Ran 5 km along the river this morning before work." }).success).toBe(true);
  });

  it("validates reports", () => {
    expect(reportSchema.safeParse({ target_type: "achievement", target_id: "a1", reason: "fake_evidence" }).success).toBe(true);
    expect(reportSchema.safeParse({ target_type: "user", target_id: "u1", reason: "unknown_reason" }).success).toBe(false);
  });

  it("validates XP adjustments", () => {
    expect(xpAdjustmentSchema.safeParse({ user_id: "u1", amount: 100, reason: "Community contribution", idempotency_key: "key-12345678" }).success).toBe(true);
    expect(xpAdjustmentSchema.safeParse({ user_id: "u1", amount: 0, reason: "Community contribution", idempotency_key: "key-12345678" }).success).toBe(false);
    expect(xpAdjustmentSchema.safeParse({ user_id: "u1", amount: 100, reason: "x", idempotency_key: "key-12345678" }).success).toBe(false);
    expect(xpAdjustmentSchema.safeParse({ user_id: "u1", amount: 1000000, reason: "Too large", idempotency_key: "key-12345678" }).success).toBe(false);
  });
});
