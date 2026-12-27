import { describe, expect, it } from "vitest";
import {
  LEVEL_ANCHORS,
  MAX_LEVEL,
  MAX_SKILL_LEVEL,
  XP_WEIGHTS,
  XP_WEIGHT_TOTAL,
  buildLevelThresholds,
  clampScore,
  computeScore,
  computeXpAward,
  levelForXp,
  levelProgress,
  skillLevelFromXp,
  skillProgress,
  skillXpRequired,
} from "@/lib/xp";

describe("XP weights and score", () => {
  it("weights sum to exactly 1", () => {
    expect(XP_WEIGHT_TOTAL).toBeCloseTo(1, 10);
    expect(XP_WEIGHTS).toEqual({ difficulty: 0.25, impact: 0.25, consistency: 0.15, originality: 0.2, evidence: 0.15 });
  });

  it("computes the documented weighted formula", () => {
    // 80*0.25 + 60*0.25 + 70*0.15 + 50*0.20 + 90*0.15 = 20 + 15 + 10.5 + 10 + 13.5 = 69
    expect(computeScore({ difficulty: 80, impact: 60, consistency: 70, originality: 50, evidence: 90 })).toBe(69);
  });

  it("returns 0 and 100 at the extremes", () => {
    expect(computeScore({ difficulty: 0, impact: 0, consistency: 0, originality: 0, evidence: 0 })).toBe(0);
    expect(computeScore({ difficulty: 100, impact: 100, consistency: 100, originality: 100, evidence: 100 })).toBe(100);
  });

  it("clamps out-of-range or invalid scores", () => {
    expect(clampScore(-10)).toBe(0);
    expect(clampScore(150)).toBe(100);
    expect(clampScore(Number.NaN)).toBe(0);
    // 100*0.25 + 0*0.25 + 100*0.15 + 100*0.20 + 100*0.15 = 75
    expect(computeScore({ difficulty: 200, impact: -50, consistency: 100, originality: 100, evidence: 100 })).toBe(75);
  });

  it("computes XP = baseXP * score / 100, rounded", () => {
    // score 69, base 250 -> 172.5 -> 173
    expect(computeXpAward(250, { difficulty: 80, impact: 60, consistency: 70, originality: 50, evidence: 90 })).toBe(173);
    // base 100, score 0 -> 0
    expect(computeXpAward(100, { difficulty: 0, impact: 0, consistency: 0, originality: 0, evidence: 0 })).toBe(0);
    // base 1000, perfect -> 1000
    expect(computeXpAward(1000, { difficulty: 100, impact: 100, consistency: 100, originality: 100, evidence: 100 })).toBe(1000);
    // negative base never awards
    expect(computeXpAward(-500, { difficulty: 100, impact: 100, consistency: 100, originality: 100, evidence: 100 })).toBe(0);
  });

  it("matches the spec examples for common types", () => {
    const half = { difficulty: 50, impact: 50, consistency: 50, originality: 50, evidence: 50 };
    expect(computeXpAward(100, half)).toBe(50); // technical course
    expect(computeXpAward(300, half)).toBe(150); // functional application
    expect(computeXpAward(500, half)).toBe(250); // launch a business
    expect(computeXpAward(150, half)).toBe(75); // 5K event
  });
});

describe("Level thresholds", () => {
  const table = buildLevelThresholds();

  it("builds exactly 100 levels", () => {
    expect(table).toHaveLength(MAX_LEVEL);
    expect(table.map((t) => t.level)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
  });

  it("keeps every documented anchor exact", () => {
    for (const [level, xp] of LEVEL_ANCHORS) {
      expect(table[level - 1].xp_required).toBe(xp);
    }
  });

  it("is strictly increasing across all levels", () => {
    for (let i = 1; i < table.length; i++) {
      expect(table[i].xp_required).toBeGreaterThan(table[i - 1].xp_required);
    }
  });

  it("interpolates intermediate levels", () => {
    // Level 4 sits between 3 (250) and 5 (750): geometric -> 433
    expect(table[3].xp_required).toBe(433);
  });

  it("maps XP to the right level at boundaries", () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(99)).toBe(1);
    expect(levelForXp(100)).toBe(2);
    expect(levelForXp(249)).toBe(2);
    expect(levelForXp(250)).toBe(3);
    expect(levelForXp(750)).toBe(5);
    expect(levelForXp(3000)).toBe(10);
    expect(levelForXp(12000)).toBe(20);
    expect(levelForXp(30000)).toBe(30);
    expect(levelForXp(100000)).toBe(50);
    expect(levelForXp(250000)).toBe(75);
    expect(levelForXp(500000)).toBe(100);
    expect(levelForXp(5_000_000)).toBe(100);
    expect(levelForXp(-50)).toBe(1);
  });

  it("reports progress toward the next level", () => {
    const p = levelProgress(175);
    expect(p.level).toBe(2);
    expect(p.nextLevel).toBe(3);
    expect(p.currentLevelXp).toBe(100);
    expect(p.nextLevelXp).toBe(250);
    expect(p.xpIntoLevel).toBe(75);
    expect(p.xpNeededForNext).toBe(75);
    expect(p.percent).toBe(50);

    const max = levelProgress(600000);
    expect(max.level).toBe(100);
    expect(max.nextLevel).toBeNull();
    expect(max.percent).toBe(100);
  });

  it("accepts a custom anchor table (admin configuration)", () => {
    const custom = buildLevelThresholds([
      [1, 0],
      [2, 200],
      [3, 600],
      [100, 1_000_000],
    ]);
    expect(custom[1].xp_required).toBe(200);
    expect(custom[2].xp_required).toBe(600);
    expect(custom[99].xp_required).toBe(1_000_000);
    for (let i = 1; i < custom.length; i++) expect(custom[i].xp_required).toBeGreaterThan(custom[i - 1].xp_required);
  });
});

describe("Skill progression", () => {
  it("uses a triangular curve capped at level 20", () => {
    expect(skillXpRequired(1)).toBe(0);
    expect(skillXpRequired(2)).toBe(100);
    expect(skillXpRequired(3)).toBe(300);
    expect(skillXpRequired(4)).toBe(600);
    expect(skillLevelFromXp(0)).toBe(1);
    expect(skillLevelFromXp(99)).toBe(1);
    expect(skillLevelFromXp(100)).toBe(2);
    expect(skillLevelFromXp(299)).toBe(2);
    expect(skillLevelFromXp(300)).toBe(3);
    expect(skillLevelFromXp(10_000_000)).toBe(MAX_SKILL_LEVEL);
  });

  it("reports skill progress", () => {
    const p = skillProgress(200);
    expect(p.level).toBe(2);
    expect(p.nextLevel).toBe(3);
    expect(p.nextLevelXp).toBe(300);
    expect(p.xpNeededForNext).toBe(100);
    expect(p.percent).toBe(50);
    expect(skillProgress(1_000_000).percent).toBe(100);
  });
});
