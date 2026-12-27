import type {
  Achievement,
  AchievementReview,
  AchievementType,
  AuditLog,
  Category,
  Comment,
  Evidence,
  LeaderboardRow,
  LevelThreshold,
  Mission,
  Notification,
  Profile,
  ProfileSettings,
  ProfileSummary,
  PublicFigure,
  PublicFigureSource,
  Report,
  ReviewDecision,
  Skill,
  UserMission,
  UserSkill,
} from "@/lib/types";

export interface Catalog {
  categories: Category[];
  types: AchievementType[];
  skills: Skill[];
  thresholds: LevelThreshold[];
  missions: Mission[];
}

export interface FeedItem {
  achievement: Achievement;
  author: ProfileSummary;
  category: Category | null;
  type: AchievementType | null;
  skills: Skill[];
  reactions: number;
  comments: number;
  viewerReacted: boolean;
  viewerFollowing: boolean;
}

export interface AchievementDetail {
  achievement: Achievement;
  author: ProfileSummary & { avatar_url: string | null };
  category: Category | null;
  type: AchievementType | null;
  skills: Skill[];
  evidence: Evidence[];
  reviews: AchievementReview[];
  reactions: Record<string, number>;
  reactionTotal: number;
  viewerReaction: string | null;
  viewerFollowing: boolean;
  comments: CommentWithAuthor[];
  canViewEvidence: boolean;
  canReview: boolean;
}

export interface CommentWithAuthor extends Comment {
  author: ProfileSummary;
}

export interface SkillWithMeta extends Omit<UserSkill, "updated_at"> {
  skill: Skill;
  achievements: number;
}

export interface ProfileSkill {
  skill: Skill;
  xp: number;
  level: number;
}

export interface ProfilePageData {
  profile: Profile;
  settings: ProfileSettings;
  skills: ProfileSkill[];
  achievements: FeedItem[];
  followers: number;
  following: number;
  isFollowing: boolean;
  isBlocked: boolean;
  isSelf: boolean;
  stats: {
    approvedCount: number;
    verifiedXp: number;
    categories: number;
    reactionsReceived: number;
  };
}

export interface DiscoverProfile {
  profile: ProfileSummary;
  skills: { name: string; level: number }[];
  approvedCount: number;
  followers: number;
  isFollowing: boolean;
}

export interface LeaderboardParams {
  scope: "global" | "country" | "region" | "category" | "weekly" | "monthly" | "rising";
  country?: string | null;
  region?: string | null;
  categoryId?: string | null;
  search?: string | null;
  viewerId?: string | null;
  limit?: number;
}

export interface ReviewQueueItem {
  achievement: Achievement;
  author: ProfileSummary;
  category: Category | null;
  type: AchievementType | null;
  evidenceCount: number;
  aiReview: AchievementReview | null;
  aiConfidence: number | null;
  fraudFlags: string[];
}

export interface PublicFigureWithSources {
  figure: PublicFigure;
  sources: PublicFigureSource[];
  claim: PublicFigureClaim | null;
}

export interface PublicFigureClaim {
  id: string;
  figure_id: string;
  user_id: string;
  claim_note: string;
  official_url: string;
  status: "pending" | "approved" | "rejected";
  review_note: string | null;
  reviewed_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminStats {
  totalUsers: number;
  newUsers7d: number;
  totalAchievements: number;
  pendingReview: number;
  approved: number;
  rejected: number;
  xpAwardedTotal: number;
  verifiedXpTotal: number;
  openReports: number;
  pendingClaims: number;
  missionsCompleted: number;
  evidenceFiles: number;
}

export interface XpSnapshotPoint {
  date: string;
  xp: number;
}

export interface DashboardData {
  profile: Profile;
  skills: SkillWithMeta[];
  recentAchievements: Achievement[];
  counts: { approved: number; pending: number; total: number };
  rank: { global: number | null; country: number | null; totalRanked: number };
  xpSeries: XpSnapshotPoint[];
  categoryBreakdown: { category: string; xp: number; accent: string }[];
  notifications: Notification[];
  missions: MissionWithState[];
  suggestedGoals: SuggestedGoal[];
  nextLevel: { level: number; xpRequired: number } | null;
}

export interface SuggestedGoal {
  title: string;
  description: string;
  categorySlug: string;
  href: string;
}

export interface MissionWithState extends Mission {
  periodKey: string;
  completed: boolean;
  userMission: UserMission | null;
  xpReward: number;
}

export interface AdminUserRow extends Profile {
  email?: string | null;
  achievementsCount: number;
  reportsAgainst: number;
}

export type EvidenceUploadInput = {
  kind: "document";
  file_name: string;
  mime_type: string;
  size_bytes: number;
  storage_path: string;
  sha256: string;
} | {
  kind: "link";
  file_name: string;
  url: string;
};

export interface ReviewDecisionInput {
  achievementId: string;
  reviewer: { id: string; role: string };
  decision: ReviewDecision;
  scores: {
    difficulty: number;
    impact: number;
    consistency: number;
    originality: number;
    evidence_quality: number;
  } | null;
  notes: string;
}

export interface ReviewDecisionResult {
  achievement: Achievement;
  review: AchievementReview;
  xpAwarded: number;
  previousLevel: number;
  newLevel: number;
  leveledUp: boolean;
  alreadyProcessed: boolean;
}

export interface AwardXpInput {
  user_id: string;
  amount: number;
  kind: "achievement" | "mission" | "admin_adjustment";
  verified: boolean;
  source_id: string | null;
  idempotency_key: string;
  description: string;
  category_id?: string | null;
  created_by?: string | null;
  skill_ids?: string[];
}

export interface AwardXpResult {
  awarded: boolean;
  profile: Profile;
  previousLevel: number;
  newLevel: number;
  leveledUp: boolean;
}

export interface MissionCompletionResult {
  userMission: UserMission;
  xpAwarded: number;
  leveledUp: boolean;
  newLevel: number;
  profile: Profile;
}
