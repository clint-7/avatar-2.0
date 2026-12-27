export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  earned: boolean;
}

export interface BadgeInput {
  level: number;
  verifiedCount: number;
  approvedCategories: number;
  maxSkillLevel: number;
  followers: number;
  missionsCompleted: number;
}

/** Deterministic badge evaluation. No badges are stored — they derive from real data. */
export function evaluateBadges(input: BadgeInput): Badge[] {
  const badges: Badge[] = [
    { id: "first-steps", name: "First Steps", description: "Get your first achievement approved.", icon: "Sparkles", earned: input.verifiedCount >= 1 },
    { id: "proven", name: "Proven", description: "Get 5 achievements approved.", icon: "ShieldCheck", earned: input.verifiedCount >= 5 },
    { id: "portfolio", name: "Portfolio Builder", description: "Get 15 achievements approved.", icon: "Layers", earned: input.verifiedCount >= 15 },
    { id: "polymath", name: "Polymath", description: "Get verified achievements in 3 different categories.", icon: "Compass", earned: input.approvedCategories >= 3 },
    { id: "level-5", name: "Ascending", description: "Reach level 5.", icon: "TrendingUp", earned: input.level >= 5 },
    { id: "level-10", name: "Double Digits", description: "Reach level 10.", icon: "Flame", earned: input.level >= 10 },
    { id: "level-25", name: "Elite", description: "Reach level 25.", icon: "Crown", earned: input.level >= 25 },
    { id: "skill-5", name: "Specialist", description: "Raise any skill to level 5.", icon: "Code2", earned: input.maxSkillLevel >= 5 },
    { id: "skill-10", name: "Master", description: "Raise any skill to level 10.", icon: "Award", earned: input.maxSkillLevel >= 10 },
    { id: "mission-runner", name: "Consistent", description: "Complete 10 missions.", icon: "Target", earned: input.missionsCompleted >= 10 },
    { id: "followed", name: "Influencer", description: "Reach 10 followers.", icon: "Users", earned: input.followers >= 10 },
  ];
  return badges;
}
