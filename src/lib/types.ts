// Shared domain types. Field names match the SQL schema (snake_case).

export type Role = "user" | "reviewer" | "moderator" | "admin";

export type AchievementStatus =
  | "submitted"
  | "under_review"
  | "approved"
  | "rejected"
  | "more_evidence"
  | "withdrawn";

export type MissionCadence = "daily" | "weekly";

export interface Profile {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  country: string | null;
  region: string | null;
  level: number;
  total_xp: number;
  verified_xp: number;
  role: Role;
  onboarded: boolean;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProfileSettings {
  user_id: string;
  is_public: boolean;
  show_country: boolean;
  show_region: boolean;
  show_skills: boolean;
  show_achievements: boolean;
  allow_follows: boolean;
  allow_comments: boolean;
  email_notifications: boolean;
  updated_at: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  accent: string;
  sort_order: number;
}

export interface AchievementType {
  id: string;
  category_id: string;
  slug: string;
  name: string;
  base_xp: number;
  active: boolean;
}

export interface Skill {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
}

export interface UserSkill {
  user_id: string;
  skill_id: string;
  xp: number;
  level: number;
  updated_at: string;
}

export interface Achievement {
  id: string;
  user_id: string;
  title: string;
  category_id: string;
  achievement_type_id: string;
  description: string;
  completed_on: string;
  external_url: string | null;
  status: AchievementStatus;
  visibility: "public" | "private";
  fingerprint: string;
  score_difficulty: number | null;
  score_impact: number | null;
  score_consistency: number | null;
  score_originality: number | null;
  score_evidence: number | null;
  score_total: number | null;
  awarded_xp: number | null;
  xp_awarded_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AchievementSkill {
  achievement_id: string;
  skill_id: string;
}

export interface Evidence {
  id: string;
  achievement_id: string;
  user_id: string;
  kind: "document" | "link";
  file_name: string;
  mime_type: string | null;
  size_bytes: number | null;
  storage_path: string | null;
  url: string | null;
  sha256: string | null;
  created_at: string;
}

export type ReviewKind = "ai" | "human";
export type ReviewDecision =
  | "recommend"
  | "approve"
  | "reject"
  | "request_evidence"
  | "comment";

export interface AchievementReview {
  id: string;
  achievement_id: string;
  reviewer_id: string | null;
  kind: ReviewKind;
  decision: ReviewDecision;
  difficulty: number | null;
  impact: number | null;
  consistency: number | null;
  originality: number | null;
  evidence_quality: number | null;
  confidence: number | null;
  notes: string;
  missing_evidence: string[];
  fraud_flags: string[];
  engine: string | null;
  created_at: string;
}

export type XpKind = "achievement" | "mission" | "admin_adjustment";

export interface XpEntry {
  id: string;
  user_id: string;
  amount: number;
  kind: XpKind;
  verified: boolean;
  source_id: string | null;
  idempotency_key: string;
  description: string;
  category_id: string | null;
  created_by: string | null;
  created_at: string;
}

export interface LevelThreshold {
  level: number;
  xp_required: number;
}

export interface Follow {
  follower_id: string;
  following_id: string;
  created_at: string;
}

export interface Block {
  blocker_id: string;
  blocked_id: string;
  created_at: string;
}

export type ReactionType = "clap" | "fire" | "inspired" | "respect";

export interface Reaction {
  user_id: string;
  achievement_id: string;
  type: ReactionType;
  created_at: string;
}

export interface Comment {
  id: string;
  achievement_id: string;
  user_id: string;
  body: string;
  status: "visible" | "hidden" | "removed";
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  read_at: string | null;
  created_at: string;
}

export interface PublicFigureSource {
  id: string;
  figure_id: string;
  title: string;
  url: string;
  publisher: string;
  accessed_on: string;
}

export interface PublicFigureAchievement {
  title: string;
  date: string;
  description: string;
  source_ids: string[];
}

export interface PublicFigure {
  id: string;
  slug: string;
  full_name: string;
  headline: string;
  bio: string;
  country: string | null;
  field: string | null;
  image_url: string | null;
  skills: { name: string; level: number }[];
  timeline: { date: string; title: string; description: string }[];
  achievements: PublicFigureAchievement[];
  estimated_xp: number;
  estimated_level: number;
  estimated_score_note: string;
  status: "unclaimed" | "claimed" | "verified";
  claimed_by: string | null;
  claim_status: "none" | "pending" | "approved" | "rejected";
  claim_note: string | null;
  identity_verified: boolean;
  created_at: string;
  updated_at: string;
}

export interface Mission {
  id: string;
  slug: string;
  title: string;
  description: string;
  cadence: MissionCadence;
  xp_reward: number;
  skill_id: string | null;
  sort_order: number;
  active: boolean;
}

export interface UserMission {
  id: string;
  user_id: string;
  mission_id: string;
  period_key: string;
  note: string;
  proof_url: string | null;
  status: "completed" | "validated" | "rejected";
  xp_awarded: number;
  completed_at: string;
}

export interface Report {
  id: string;
  reporter_id: string;
  target_type: "achievement" | "comment" | "profile" | "user";
  target_id: string;
  reason: string;
  details: string;
  status: "open" | "resolved" | "dismissed";
  resolution_note: string | null;
  resolved_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  action: string;
  target_type: string;
  target_id: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface SessionUser {
  id: string;
  email: string;
}

export interface ProfileSummary {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  country: string | null;
  region: string | null;
  level: number;
  total_xp: number;
  verified_xp: number;
  bio: string;
}

export interface LeaderboardRow {
  rank: number;
  user_id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  country: string | null;
  region: string | null;
  level: number;
  verified_xp: number;
  total_xp: number;
  score: number;
  recent_xp: number;
  achievements_count: number;
}
