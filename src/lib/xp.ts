// Server-side XP engine and level math. Pure functions — shared by the store,
// the API routes and the automated tests.

export const MAX_LEVEL = 100;
export const MIN_LEVEL = 1;

export interface AssessmentScores {
  difficulty: number;
  impact: number;
  consistency: number;
  originality: number;
  evidence: number;
}

export const XP_WEIGHTS: Record<keyof AssessmentScores, number> = {
  difficulty: 0.25,
  impact: 0.25,
  consistency: 0.15,
  originality: 0.2,
  evidence: 0.15,
};

// Sum of weights must be exactly 1.
export const XP_WEIGHT_TOTAL = Object.values(XP_WEIGHTS).reduce((a, b) => a + b, 0);

export function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

/**
 * Weighted assessment score on a 0–100 scale, rounded to 2 decimals.
 * Score = D*0.25 + I*0.25 + C*0.15 + O*0.20 + E*0.15
 */
export function computeScore(scores: AssessmentScores): number {
  const total =
    clampScore(scores.difficulty) * XP_WEIGHTS.difficulty +
    clampScore(scores.impact) * XP_WEIGHTS.impact +
    clampScore(scores.consistency) * XP_WEIGHTS.consistency +
    clampScore(scores.originality) * XP_WEIGHTS.originality +
    clampScore(scores.evidence) * XP_WEIGHTS.evidence;
  return Math.round(total * 100) / 100;
}

/**
 * XP = Category Base XP × Score / 100, rounded to the nearest integer.
 */
export function computeXpAward(baseXp: number, scores: AssessmentScores): number {
  if (!Number.isFinite(baseXp) || baseXp < 0) return 0;
  const score = computeScore(scores);
  return Math.round((baseXp * score) / 100);
}

// ---------------------------------------------------------------------------
// Levels
// ---------------------------------------------------------------------------

export type LevelAnchor = readonly [level: number, xp: number];

export const LEVEL_ANCHORS: readonly LevelAnchor[] = [
  [1, 0],
  [2, 100],
  [3, 250],
  [5, 750],
  [10, 3_000],
  [20, 12_000],
  [30, 30_000],
  [50, 100_000],
  [75, 250_000],
  [100, 500_000],
];

export interface LevelThreshold {
  level: number;
  xp_required: number;
}

/**
 * Build a full 1–100 threshold table from anchors.
 * - Anchored levels keep their exact values.
 * - Levels between two fixed anchors are interpolated: linear from level 1,
 *   geometric afterwards so higher level gaps grow smoothly.
 * - The table is always strictly increasing.
 */
export function buildLevelThresholds(
  anchors: readonly LevelAnchor[] = LEVEL_ANCHORS,
): LevelThreshold[] {
  const sorted = [...anchors].sort((a, b) => a[0] - b[0]);
  if (sorted[0][0] !== 1 || sorted[0][1] !== 0) sorted.unshift([1, 0]);

  const fixed = new Map<number, number>();
  for (const [level, xp] of sorted) fixed.set(level, xp);

  const table: LevelThreshold[] = [{ level: 1, xp_required: 0 }];
  for (let level = 2; level <= MAX_LEVEL; level++) {
    if (fixed.has(level)) {
      table.push({ level, xp_required: Math.max(fixed.get(level) as number, table[level - 2].xp_required + 1) });
      continue;
    }
    // Find surrounding anchors.
    let lower = sorted[0];
    let upper = sorted[sorted.length - 1];
    for (let i = 0; i < sorted.length - 1; i++) {
      if (sorted[i][0] < level && sorted[i + 1][0] > level) {
        lower = sorted[i];
        upper = sorted[i + 1];
        break;
      }
    }
    const [la, xa] = lower;
    const [lb, xb] = upper;
    const t = (level - la) / (lb - la);
    let value: number;
    if (xa <= 0) {
      value = xb * t; // linear from zero
    } else {
      value = xa * Math.pow(xb / xa, t);
    }
    const rounded = Math.round(value);
    table.push({
      level,
      xp_required: Math.max(rounded, table[level - 2].xp_required + 1),
    });
  }
  return table;
}

export function levelForXp(
  xp: number,
  thresholds: readonly LevelThreshold[] = buildLevelThresholds(),
): number {
  const safeXp = Number.isFinite(xp) ? Math.max(0, xp) : 0;
  let level = 1;
  for (const t of thresholds) {
    if (safeXp >= t.xp_required) level = t.level;
    else break;
  }
  return Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, level));
}

export interface LevelProgress {
  level: number;
  nextLevel: number | null;
  currentLevelXp: number;
  nextLevelXp: number | null;
  xpIntoLevel: number;
  xpNeededForNext: number | null;
  percent: number;
}

export function levelProgress(
  xp: number,
  thresholds: readonly LevelThreshold[] = buildLevelThresholds(),
): LevelProgress {
  const safeXp = Number.isFinite(xp) ? Math.max(0, xp) : 0;
  const level = levelForXp(safeXp, thresholds);
  const currentLevelXp = thresholds[level - 1]?.xp_required ?? 0;
  const next = thresholds[level];
  if (!next) {
    return {
      level,
      nextLevel: null,
      currentLevelXp,
      nextLevelXp: null,
      xpIntoLevel: safeXp - currentLevelXp,
      xpNeededForNext: null,
      percent: 100,
    };
  }
  const span = next.xp_required - currentLevelXp;
  const into = safeXp - currentLevelXp;
  return {
    level,
    nextLevel: next.level,
    currentLevelXp,
    nextLevelXp: next.xp_required,
    xpIntoLevel: into,
    xpNeededForNext: next.xp_required - safeXp,
    percent: span > 0 ? Math.min(100, Math.max(0, Math.round((into / span) * 1000) / 10)) : 100,
  };
}

// ---------------------------------------------------------------------------
// Skills (separate progression track, 1–20 per skill)
// ---------------------------------------------------------------------------

export const MAX_SKILL_LEVEL = 20;

/** Cumulative XP required to reach a skill level: 100 * (n-1) * n / 2. */
export function skillXpRequired(level: number): number {
  const n = Math.max(1, Math.min(MAX_SKILL_LEVEL, Math.floor(level)));
  return 100 * ((n - 1) * n) / 2;
}

export function skillLevelFromXp(xp: number): number {
  const safeXp = Number.isFinite(xp) ? Math.max(0, xp) : 0;
  let level = 1;
  while (level < MAX_SKILL_LEVEL && safeXp >= skillXpRequired(level + 1)) level++;
  return level;
}

export interface SkillProgress {
  level: number;
  nextLevel: number | null;
  currentLevelXp: number;
  nextLevelXp: number | null;
  xpIntoLevel: number;
  xpNeededForNext: number | null;
  percent: number;
}

export function skillProgress(xp: number): SkillProgress {
  const safeXp = Number.isFinite(xp) ? Math.max(0, xp) : 0;
  const level = skillLevelFromXp(safeXp);
  const currentLevelXp = skillXpRequired(level);
  if (level >= MAX_SKILL_LEVEL) {
    return {
      level,
      nextLevel: null,
      currentLevelXp,
      nextLevelXp: null,
      xpIntoLevel: safeXp - currentLevelXp,
      xpNeededForNext: null,
      percent: 100,
    };
  }
  const nextLevelXp = skillXpRequired(level + 1);
  const span = nextLevelXp - currentLevelXp;
  const into = safeXp - currentLevelXp;
  return {
    level,
    nextLevel: level + 1,
    currentLevelXp,
    nextLevelXp,
    xpIntoLevel: into,
    xpNeededForNext: nextLevelXp - safeXp,
    percent: span > 0 ? Math.min(100, Math.max(0, Math.round((into / span) * 1000) / 10)) : 100,
  };
}

/** XP a linked skill receives when an achievement is approved. */
export function skillXpFromAward(awardedXp: number): number {
  if (!Number.isFinite(awardedXp) || awardedXp <= 0) return 0;
  return Math.round(awardedXp);
}
