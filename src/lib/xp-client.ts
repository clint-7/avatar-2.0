// Client-safe re-exports of the level math (no node imports in src/lib/xp.ts).
export {
  buildLevelThresholds,
  computeScore,
  computeXpAward,
  clampScore,
  XP_WEIGHTS,
  levelForXp,
  levelProgress,
  skillLevelFromXp,
  skillProgress,
  skillXpRequired,
  MAX_LEVEL,
  MAX_SKILL_LEVEL,
  type LevelThreshold as LevelThresholdLite,
  type LevelProgress,
  type SkillProgress,
} from "./xp";
