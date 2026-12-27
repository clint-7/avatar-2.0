import { evaluateBadges } from "@/lib/badges";
import { MISSION_RULES } from "@/lib/catalog";
import {
  badRequest,
  conflict,
  forbidden,
  notFound,
} from "@/lib/errors";
import {
  buildLevelThresholds,
  computeScore,
  computeXpAward,
  levelForXp,
  skillLevelFromXp,
  skillXpFromAward,
  type AssessmentScores,
} from "@/lib/xp";
import type {
  Achievement,
  AchievementReview,
  AchievementType,
  AuditLog,
  Category,
  Comment,
  Evidence,
  Follow,
  LeaderboardRow,
  LevelThreshold,
  Mission,
  Notification,
  Profile,
  ProfileSettings,
  PublicFigure,
  PublicFigureSource,
  Report,
  ReviewDecision,
  Role,
  Skill,
  UserMission,
  UserSkill,
} from "@/lib/types";
import { isValidUsername, usernameRuleMessage } from "@/lib/usernames";
import { dayKey, startOfMonth, startOfWeek, weekKey } from "@/lib/utils";
import { newId, type TableAdapter, type WhereValue } from "./adapter";
import type {
  AchievementDetail,
  AdminStats,
  AdminUserRow,
  AwardXpInput,
  AwardXpResult,
  Catalog,
  CommentWithAuthor,
  DashboardData,
  DiscoverProfile,
  EvidenceUploadInput,
  FeedItem,
  LeaderboardParams,
  MissionCompletionResult,
  MissionWithState,
  ProfilePageData,
  ProfileSkill,
  PublicFigureClaim,
  PublicFigureWithSources,
  ReviewDecisionInput,
  ReviewDecisionResult,
  ReviewQueueItem,
  SkillWithMeta,
} from "./store-types";

const REACTION_TYPES = ["clap", "fire", "inspired", "respect"] as const;

function nowIso() {
  return new Date().toISOString();
}

function toSummary(p: Profile) {
  return {
    id: p.id,
    username: p.username,
    display_name: p.display_name,
    avatar_url: p.avatar_url,
    country: p.country,
    region: p.region,
    level: p.level,
    total_xp: p.total_xp,
    verified_xp: p.verified_xp,
    bio: p.bio,
  };
}

function emptySettings(userId: string): ProfileSettings {
  return {
    user_id: userId,
    is_public: true,
    show_country: true,
    show_region: true,
    show_skills: true,
    show_achievements: true,
    allow_follows: true,
    allow_comments: true,
    email_notifications: true,
    updated_at: nowIso(),
  };
}

const SIGNUP_BONUS_TYPES = ["submitted", "under_review", "approved", "rejected", "more_evidence", "withdrawn"];

export class BaseStore {
  readonly mode: "local" | "supabase" = "local";

  constructor(protected db: TableAdapter) {}

  // -------------------------------------------------------------------------
  // Catalog
  // -------------------------------------------------------------------------

  async getCatalog(): Promise<Catalog> {
    const [categories, types, skills, thresholds, missions] = await Promise.all([
      this.db.select<Category>("categories", { orderBy: "sort_order", ascending: true }),
      this.db.select<AchievementType>("achievement_types", { orderBy: "base_xp", ascending: false }),
      this.db.select<Skill>("skills", { orderBy: "name", ascending: true }),
      this.getThresholds(),
      this.db.select<Mission>("missions", { orderBy: "sort_order", ascending: true }),
    ]);
    return { categories, types, skills, thresholds, missions };
  }

  async getThresholds(): Promise<LevelThreshold[]> {
    const rows = await this.db.select<LevelThreshold>("level_thresholds", {
      orderBy: "level",
      ascending: true,
    });
    if (rows.length >= 100) return rows;
    return buildLevelThresholds().map((t) => ({ level: t.level, xp_required: rows.find((r) => r.level === t.level)?.xp_required ?? t.xp_required }));
  }

  async updateAchievementType(id: string, patch: { base_xp: number; active: boolean }, actorId: string) {
    const rows = await this.db.select<AchievementType>("achievement_types", { where: { id } });
    const current = rows[0];
    if (!current) throw notFound("Achievement type not found.");
    const updated = await this.db.update<AchievementType>(
      "achievement_types",
      { id },
      { base_xp: patch.base_xp, active: patch.active },
    );
    await this.addAuditLog(actorId, "achievement_type.update", "achievement_type", id, {
      before: { base_xp: current.base_xp, active: current.active },
      after: patch,
    });
    return updated[0];
  }

  async updateLevelThresholds(entries: { level: number; xp_required: number }[], actorId: string) {
    const sorted = [...entries].sort((a, b) => a.level - b.level);
    const levels = Array.from({ length: 100 }, (_, i) => i + 1);
    const byLevel = new Map(sorted.map((e) => [e.level, e.xp_required]));
    const table: LevelThreshold[] = [];
    for (const level of levels) {
      const xp = byLevel.get(level);
      if (xp === undefined || !Number.isInteger(xp) || xp < 0) {
        throw badRequest(`Level ${level} needs a valid XP threshold.`);
      }
      if (level === 1 && xp !== 0) throw badRequest("Level 1 must start at 0 XP.");
      if (level > 1 && xp <= table[level - 2].xp_required) {
        throw badRequest("XP thresholds must strictly increase with level.");
      }
      table.push({ level, xp_required: xp });
    }
    if (table[99].xp_required > 100_000_000) throw badRequest("Threshold is too large.");
    await this.db.delete("level_thresholds", {});
    await this.db.insertMany("level_thresholds", table.map((t) => ({ ...t })));
    await this.addAuditLog(actorId, "level_thresholds.update", "level_thresholds", "all", {
      anchors: table.filter((t) => [1, 2, 3, 5, 10, 20, 30, 50, 75, 100].includes(t.level)),
    });
    return table;
  }

  // -------------------------------------------------------------------------
  // Profiles
  // -------------------------------------------------------------------------

  async getProfileById(id: string): Promise<Profile | null> {
    const rows = await this.db.select<Profile>("profiles", { where: { id } });
    return rows[0] ?? null;
  }

  async getProfileByUsername(username: string): Promise<Profile | null> {
    const rows = await this.db.select<Profile>("profiles", { where: { username: username.toLowerCase() } });
    return rows[0] ?? null;
  }

  async getProfilesByIds(ids: string[]): Promise<Map<string, Profile>> {
    if (!ids.length) return new Map();
    const rows = await this.db.select<Profile>("profiles", { where: { id: { in: [...new Set(ids)] } } });
    return new Map(rows.map((p) => [p.id, p]));
  }

  async usernameAvailable(username: string): Promise<boolean> {
    const normalized = username.toLowerCase();
    if (!isValidUsername(normalized)) return false;
    const rows = await this.db.select<Profile>("profiles", { where: { username: normalized } });
    return rows.length === 0;
  }

  async createProfile(input: {
    id: string;
    username?: string;
    display_name?: string;
    email?: string;
    role?: Role;
    is_demo?: boolean;
  }): Promise<Profile> {
    const now = nowIso();
    const username = (input.username ?? `user_${input.id.replace(/-/g, "").slice(0, 12)}`).toLowerCase();
    if (!isValidUsername(username)) throw badRequest(usernameRuleMessage(username) ?? "Invalid username.");
    const taken = await this.db.select<Profile>("profiles", { where: { username } });
    if (taken.length) throw conflict("That username is already taken.");
    const profile: Profile = {
      id: input.id,
      username,
      display_name: input.display_name ?? "New Achiever",
      bio: "",
      avatar_url: null,
      country: null,
      region: null,
      level: 1,
      total_xp: 0,
      verified_xp: 0,
      role: input.role ?? "user",
      onboarded: false,
      is_demo: input.is_demo ?? false,
      created_at: now,
      updated_at: now,
    };
    const created = await this.db.insert<Profile>("profiles", { ...profile });
    await this.db.insert("profile_settings", { ...emptySettings(input.id) });
    return created;
  }

  async updateProfile(userId: string, patch: Partial<Pick<Profile, "username" | "display_name" | "bio" | "country" | "region" | "avatar_url" | "onboarded">>): Promise<Profile> {
    const current = await this.getProfileById(userId);
    if (!current) throw notFound("Profile not found.");
    const clean: Record<string, unknown> = {};
    if (patch.username !== undefined) {
      const username = patch.username.toLowerCase();
      if (!isValidUsername(username)) throw badRequest(usernameRuleMessage(username) ?? "Invalid username.");
      if (username !== current.username) {
        const taken = await this.db.select("profiles", { where: { username } });
        if (taken.length) throw conflict("That username is already taken.");
      }
      clean.username = username;
    }
    if (patch.display_name !== undefined) clean.display_name = patch.display_name;
    if (patch.bio !== undefined) clean.bio = patch.bio;
    if (patch.country !== undefined) clean.country = patch.country || null;
    if (patch.region !== undefined) clean.region = patch.region || null;
    if (patch.avatar_url !== undefined) clean.avatar_url = patch.avatar_url;
    if (patch.onboarded !== undefined) clean.onboarded = patch.onboarded;
    clean.updated_at = nowIso();
    const rows = await this.db.update<Profile>("profiles", { id: userId }, clean);
    return rows[0];
  }

  async completeOnboarding(userId: string, input: { username: string; display_name: string; bio: string; country?: string; region?: string }): Promise<Profile> {
    const profile = await this.getProfileById(userId);
    if (!profile) throw notFound("Profile not found.");
    if (profile.onboarded) throw conflict("Onboarding is already complete.");
    return this.updateProfile(userId, {
      username: input.username,
      display_name: input.display_name,
      bio: input.bio,
      country: input.country ?? null,
      region: input.region ?? null,
      onboarded: true,
    });
  }

  async getProfileSettings(userId: string): Promise<ProfileSettings> {
    const rows = await this.db.select<ProfileSettings>("profile_settings", { where: { user_id: userId } });
    if (rows[0]) return rows[0];
    const created = emptySettings(userId);
    await this.db.insert("profile_settings", { ...created });
    return created;
  }

  async updateProfileSettings(userId: string, patch: Partial<Omit<ProfileSettings, "user_id" | "updated_at">>): Promise<ProfileSettings> {
    const current = await this.getProfileSettings(userId);
    const clean: Record<string, unknown> = { updated_at: nowIso() };
    for (const key of [
      "is_public",
      "show_country",
      "show_region",
      "show_skills",
      "show_achievements",
      "allow_follows",
      "allow_comments",
      "email_notifications",
    ] as const) {
      if (patch[key] !== undefined) clean[key] = Boolean(patch[key]);
    }
    const rows = await this.db.update<ProfileSettings>("profile_settings", { user_id: userId }, clean);
    return rows[0] ?? { ...current, ...clean } as ProfileSettings;
  }

  // -------------------------------------------------------------------------
  // Achievements
  // -------------------------------------------------------------------------

  async findDuplicateAchievement(userId: string, fingerprint: string): Promise<Achievement | null> {
    const rows = await this.db.select<Achievement>("achievements", { where: { user_id: userId, fingerprint } });
    return rows.find((a) => a.status !== "rejected" && a.status !== "withdrawn") ?? null;
  }

  async createAchievement(
    userId: string,
    input: {
      title: string;
      achievement_type_id: string;
      description: string;
      completed_on: string;
      external_url?: string | null;
      skill_ids?: string[];
      links?: string[];
      fingerprint: string;
    },
  ): Promise<Achievement> {
    const types = await this.db.select<AchievementType>("achievement_types", { where: { id: input.achievement_type_id } });
    const type = types[0];
    if (!type || !type.active) throw badRequest("Choose a valid, active achievement type.");

    const dup = await this.findDuplicateAchievement(userId, input.fingerprint);
    if (dup) throw conflict("You already submitted this achievement. Duplicate achievements do not earn XP twice.");

    const now = nowIso();
    const id = newId();
    const achievement: Achievement = {
      id,
      user_id: userId,
      title: input.title,
      category_id: type.category_id,
      achievement_type_id: type.id,
      description: input.description,
      completed_on: input.completed_on,
      external_url: input.external_url || null,
      status: "submitted",
      visibility: "public",
      fingerprint: input.fingerprint,
      score_difficulty: null,
      score_impact: null,
      score_consistency: null,
      score_originality: null,
      score_evidence: null,
      score_total: null,
      awarded_xp: null,
      xp_awarded_at: null,
      created_at: now,
      updated_at: now,
    };
    await this.db.insert("achievements", { ...achievement });

    if (input.skill_ids?.length) {
      const skills = await this.db.select<Skill>("skills", { where: { id: { in: input.skill_ids.slice(0, 5) } } });
      if (skills.length) {
        await this.db.insertMany(
          "achievement_skills",
          skills.map((s) => ({ achievement_id: id, skill_id: s.id })),
        );
      }
    }

    const linkRows: Evidence[] = (input.links ?? []).slice(0, 5).map((url) => ({
      id: newId(),
      achievement_id: id,
      user_id: userId,
      kind: "link",
      file_name: new URL(url).hostname,
      mime_type: null,
      size_bytes: null,
      storage_path: null,
      url,
      sha256: null,
      created_at: now,
    }));
    if (linkRows.length) {
      await this.db.insertMany("achievement_evidence", linkRows.map((r) => ({ ...r })));
    }

    await this.addAuditLog(userId, "achievement.submitted", "achievement", id, {
      title: input.title,
      type_id: type.id,
    });
    return achievement;
  }

  async getAchievement(id: string): Promise<Achievement | null> {
    const rows = await this.db.select<Achievement>("achievements", { where: { id } });
    return rows[0] ?? null;
  }

  async listAchievementsByUser(userId: string, opts?: { status?: string[]; limit?: number }): Promise<Achievement[]> {
    const where: Record<string, WhereValue> = { user_id: userId };
    if (opts?.status?.length) where.status = { in: opts.status };
    return this.db.select<Achievement>("achievements", {
      where,
      orderBy: "created_at",
      ascending: false,
      limit: opts?.limit,
    });
  }

  async listEvidence(achievementId: string): Promise<Evidence[]> {
    return this.db.select<Evidence>("achievement_evidence", {
      where: { achievement_id: achievementId },
      orderBy: "created_at",
      ascending: true,
    });
  }

  async getEvidence(id: string): Promise<Evidence | null> {
    const rows = await this.db.select<Evidence>("achievement_evidence", { where: { id } });
    return rows[0] ?? null;
  }

  async addEvidence(achievementId: string, userId: string, items: EvidenceUploadInput[]): Promise<Evidence[]> {
    const achievement = await this.getAchievement(achievementId);
    if (!achievement) throw notFound("Achievement not found.");
    if (achievement.user_id !== userId) throw forbidden("You can only add evidence to your own achievements.");
    if (!["submitted", "more_evidence", "under_review"].includes(achievement.status)) {
      throw conflict("Evidence cannot be changed for an achievement in its current status.");
    }
    const now = nowIso();
    const rows: Evidence[] = items.map((item) => ({
      id: newId(),
      achievement_id: achievementId,
      user_id: userId,
      kind: item.kind,
      file_name: item.file_name,
      mime_type: item.kind === "document" ? item.mime_type : null,
      size_bytes: item.kind === "document" ? item.size_bytes : null,
      storage_path: item.kind === "document" ? item.storage_path : null,
      url: item.kind === "link" ? item.url : null,
      sha256: item.kind === "document" ? item.sha256 : null,
      created_at: now,
    }));
    if (rows.length) await this.db.insertMany("achievement_evidence", rows.map((r) => ({ ...r })));

    if (achievement.status === "more_evidence") {
      await this.db.update("achievements", { id: achievementId }, { status: "under_review", updated_at: now });
      await this.notify(achievement.user_id, {
        type: "achievement",
        title: "Evidence received — back in review",
        body: `Your achievement "${achievement.title}" has new evidence and is back in the review queue.`,
        link: `/achievements/${achievement.id}`,
      });
    }
    await this.addAuditLog(userId, "achievement.evidence_added", "achievement", achievementId, { count: rows.length });
    return rows;
  }

  async updateAchievementStatus(id: string, status: Achievement["status"], actorId?: string): Promise<Achievement> {
    const rows = await this.db.update<Achievement>("achievements", { id }, { status, updated_at: nowIso() });
    if (!rows[0]) throw notFound("Achievement not found.");
    if (actorId) await this.addAuditLog(actorId, "achievement.status_changed", "achievement", id, { status });
    return rows[0];
  }

  async withdrawAchievement(id: string, userId: string): Promise<Achievement> {
    const achievement = await this.getAchievement(id);
    if (!achievement) throw notFound("Achievement not found.");
    if (achievement.user_id !== userId) throw forbidden("You can only withdraw your own achievements.");
    if (!["submitted", "under_review", "more_evidence"].includes(achievement.status)) {
      throw conflict("This achievement can no longer be withdrawn.");
    }
    const updated = await this.updateAchievementStatus(id, "withdrawn", userId);
    await this.notify(userId, {
      type: "achievement",
      title: "Achievement withdrawn",
      body: `You withdrew "${achievement.title}".`,
      link: `/achievements/${achievement.id}`,
    });
    return updated;
  }

  async addReview(review: Omit<AchievementReview, "id" | "created_at">): Promise<AchievementReview> {
    const row: AchievementReview = { ...review, id: newId(), created_at: nowIso() };
    const inserted = await this.db.insert<AchievementReview>("achievement_reviews", { ...row });
    return inserted;
  }

  async listReviews(achievementId: string): Promise<AchievementReview[]> {
    return this.db.select<AchievementReview>("achievement_reviews", {
      where: { achievement_id: achievementId },
      orderBy: "created_at",
      ascending: true,
    });
  }

  async listAchievementSkills(achievementId: string): Promise<string[]> {
    const rows = await this.db.select<{ skill_id: string }>("achievement_skills", { where: { achievement_id: achievementId } });
    return rows.map((r) => r.skill_id);
  }

  async getFeedItem(achievement: Achievement, viewerId: string | null): Promise<FeedItem> {
    const [items] = await Promise.all([this.buildFeedItems([achievement], viewerId)]);
    if (!items[0]) throw notFound("Achievement not found.");
    return items[0];
  }

  async buildFeedItems(achievements: Achievement[], viewerId: string | null): Promise<FeedItem[]> {
    if (!achievements.length) return [];
    const achIds = achievements.map((a) => a.id);
    const userIds = achievements.map((a) => a.user_id);
    const [profiles, categories, types, skills, skillLinks, reactions, comments, following] = await Promise.all([
      this.getProfilesByIds(userIds),
      this.db.select<Category>("categories"),
      this.db.select<AchievementType>("achievement_types"),
      this.db.select<Skill>("skills"),
      this.db.select<{ achievement_id: string; skill_id: string }>("achievement_skills", { where: { achievement_id: { in: achIds } } }),
      this.db.select<{ achievement_id: string; user_id: string; type: string }>("reactions", { where: { achievement_id: { in: achIds } } }),
      this.db.select<{ achievement_id: string }>("comments", { where: { achievement_id: { in: achIds }, status: "visible" } }),
      viewerId ? this.db.select<Follow>("follows", { where: { follower_id: viewerId } }) : Promise.resolve([]),
    ]);
    const categoryMap = new Map(categories.map((c) => [c.id, c]));
    const typeMap = new Map(types.map((t) => [t.id, t]));
    const skillMap = new Map(skills.map((s) => [s.id, s]));
    const followingSet = new Set(following.map((f) => f.following_id));

    return achievements.map((achievement) => {
      const author = profiles.get(achievement.user_id);
      const aSkills = skillLinks
        .filter((l) => l.achievement_id === achievement.id)
        .map((l) => skillMap.get(l.skill_id))
        .filter((s): s is Skill => Boolean(s));
      const aReactions = reactions.filter((r) => r.achievement_id === achievement.id);
      return {
        achievement,
        author: author
          ? toSummary(author)
          : {
              id: achievement.user_id,
              username: "unknown",
              display_name: "Unknown user",
              avatar_url: null,
              country: null,
              region: null,
              level: 1,
              total_xp: 0,
              verified_xp: 0,
              bio: "",
            },
        category: categoryMap.get(achievement.category_id) ?? null,
        type: typeMap.get(achievement.achievement_type_id) ?? null,
        skills: aSkills,
        reactions: aReactions.length,
        comments: comments.filter((c) => c.achievement_id === achievement.id).length,
        viewerReacted: viewerId ? aReactions.some((r) => r.user_id === viewerId) : false,
        viewerFollowing: viewerId ? followingSet.has(achievement.user_id) : false,
      };
    });
  }

  async listPublicFeed(opts: {
    viewerId?: string | null;
    followingOnly?: boolean;
    categoryId?: string | null;
    userId?: string | null;
    limit?: number;
    offset?: number;
  }): Promise<FeedItem[]> {
    const where: Record<string, WhereValue> = { status: "approved", visibility: "public" };
    if (opts.categoryId) where.category_id = opts.categoryId;
    if (opts.userId) where.user_id = opts.userId;
    let achievements = await this.db.select<Achievement>("achievements", {
      where,
      orderBy: "created_at",
      ascending: false,
      limit: 400,
    });

    if (opts.viewerId) {
      const blocked = await this.getBlockedIds(opts.viewerId);
      if (blocked.size) achievements = achievements.filter((a) => !blocked.has(a.user_id));
    }
    if (opts.followingOnly) {
      if (!opts.viewerId) return [];
      const following = await this.db.select<Follow>("follows", { where: { follower_id: opts.viewerId } });
      const allowed = new Set([opts.viewerId, ...following.map((f) => f.following_id)]);
      achievements = achievements.filter((a) => allowed.has(a.user_id));
    }
    // Hide achievements of private profiles from other users.
    const profiles = await this.getProfilesByIds(achievements.map((a) => a.user_id));
    const settings = await this.db.select<ProfileSettings>("profile_settings");
    const privateUsers = new Set(settings.filter((s) => !s.is_public).map((s) => s.user_id));
    void profiles;
    achievements = achievements.filter((a) => !privateUsers.has(a.user_id) || a.user_id === opts.viewerId);

    const offset = opts.offset ?? 0;
    const limit = Math.min(opts.limit ?? 20, 50);
    achievements = achievements.slice(offset, offset + limit);
    return this.buildFeedItems(achievements, opts.viewerId ?? null);
  }

  async getAchievementDetail(id: string, viewer: Profile | null): Promise<AchievementDetail> {
    const achievement = await this.getAchievement(id);
    if (!achievement) throw notFound("Achievement not found.");
    const isOwner = viewer?.id === achievement.user_id;
    const privileged = viewer ? ["reviewer", "moderator", "admin"].includes(viewer.role) : false;
    if (achievement.status !== "approved" && !isOwner && !privileged) {
      throw notFound("Achievement not found.");
    }
    const author = await this.getProfileById(achievement.user_id);
    if (!author) throw notFound("Author not found.");
    const settings = await this.getProfileSettings(author.id);
    if (!settings.is_public && !isOwner && !privileged) throw notFound("Achievement not found.");

    const [categories, types, skills, skillIds, reactions, viewerReactions, comments, follows, canViewEvidence] = await Promise.all([
      this.db.select<Category>("categories", { where: { id: achievement.category_id } }),
      this.db.select<AchievementType>("achievement_types", { where: { id: achievement.achievement_type_id } }),
      this.db.select<Skill>("skills"),
      this.listAchievementSkills(id),
      this.db.select<{ type: string }>("reactions", { where: { achievement_id: id } }),
      viewer ? this.db.select<{ type: string }>("reactions", { where: { achievement_id: id, user_id: viewer.id } }) : Promise.resolve([]),
      this.db.select<Comment>("comments", { where: { achievement_id: id }, orderBy: "created_at", ascending: true }),
      viewer ? this.db.select<Follow>("follows", { where: { follower_id: viewer.id, following_id: author.id } }) : Promise.resolve([]),
      Promise.resolve(isOwner || privileged),
    ]);

    const evidence = canViewEvidence ? await this.listEvidence(id) : [];
    const reviews = isOwner || privileged ? await this.listReviews(id) : [];

    const visibleComments = comments.filter((c) => c.status === "visible" || privileged || isOwner);
    const commentAuthors = await this.getProfilesByIds(visibleComments.map((c) => c.user_id));
    const commentsWithAuthor: CommentWithAuthor[] = visibleComments.map((c) => ({
      ...c,
      author: commentAuthors.get(c.user_id)
        ? toSummary(commentAuthors.get(c.user_id) as Profile)
        : { id: c.user_id, username: "unknown", display_name: "Unknown user", avatar_url: null, country: null, region: null, level: 1, total_xp: 0, verified_xp: 0, bio: "" },
    }));

    const reactionCounts: Record<string, number> = {};
    for (const r of reactions) reactionCounts[r.type] = (reactionCounts[r.type] ?? 0) + 1;

    const skillMap = new Map(skills.map((s) => [s.id, s]));
    return {
      achievement,
      author: toSummary(author),
      category: categories[0] ?? null,
      type: types[0] ?? null,
      skills: skillIds.map((sid) => skillMap.get(sid)).filter((s): s is Skill => Boolean(s)),
      evidence,
      reviews,
      reactions: reactionCounts,
      reactionTotal: reactions.length,
      viewerReaction: viewerReactions[0]?.type ?? null,
      viewerFollowing: follows.length > 0,
      comments: commentsWithAuthor,
      canViewEvidence,
      canReview: Boolean(viewer && privileged && viewer.id !== achievement.user_id),
    };
  }

  // -------------------------------------------------------------------------
  // Review decision + XP award (transactional core)
  // -------------------------------------------------------------------------

  async decideAchievement(input: ReviewDecisionInput): Promise<ReviewDecisionResult> {
    const achievement = await this.getAchievement(input.achievementId);
    if (!achievement) throw notFound("Achievement not found.");
    if (achievement.user_id === input.reviewer.id) {
      throw forbidden("You cannot review your own achievement.");
    }
    if (!["reviewer", "admin"].includes(input.reviewer.role)) {
      throw forbidden("Only reviewers and administrators can decide achievements.");
    }

    if (achievement.status === "approved") {
      const reviews = await this.listReviews(achievement.id);
      const approval = reviews.find((r) => r.kind === "human" && r.decision === "approve");
      if (!approval) throw conflict("This achievement is already approved.");
      const profile = await this.getProfileById(achievement.user_id);
      return {
        achievement,
        review: approval,
        xpAwarded: achievement.awarded_xp ?? 0,
        previousLevel: profile?.level ?? 1,
        newLevel: profile?.level ?? 1,
        leveledUp: false,
        alreadyProcessed: true,
      };
    }
    if (achievement.status === "withdrawn") {
      throw conflict("A withdrawn achievement cannot be reviewed.");
    }

    const now = nowIso();
    const reviewer = input.reviewer;

    if (input.decision === "reject" || input.decision === "request_evidence") {
      const scores = input.scores;
      const review = await this.addReview({
        achievement_id: achievement.id,
        reviewer_id: reviewer.id,
        kind: "human",
        decision: input.decision,
        difficulty: scores?.difficulty ?? null,
        impact: scores?.impact ?? null,
        consistency: scores?.consistency ?? null,
        originality: scores?.originality ?? null,
        evidence_quality: scores?.evidence_quality ?? null,
        confidence: null,
        notes: input.notes,
        missing_evidence: [],
        fraud_flags: [],
        engine: "human",
      });
      const status = input.decision === "reject" ? "rejected" : "more_evidence";
      const updated = await this.updateAchievementStatus(achievement.id, status, reviewer.id);
      await this.notify(achievement.user_id, {
        type: "review",
        title: input.decision === "reject" ? "Achievement not approved" : "More evidence requested",
        body:
          input.decision === "reject"
            ? `"${achievement.title}" was not approved. Reviewer note: ${input.notes}`
            : `"${achievement.title}" needs more evidence. Reviewer note: ${input.notes}`,
        link: `/achievements/${achievement.id}`,
      });
      const profile = await this.getProfileById(achievement.user_id);
      return {
        achievement: updated,
        review,
        xpAwarded: 0,
        previousLevel: profile?.level ?? 1,
        newLevel: profile?.level ?? 1,
        leveledUp: false,
        alreadyProcessed: false,
      };
    }

    // Approve: compute score and XP server-side from the stored base XP.
    if (!input.scores) throw badRequest("Assessment scores are required to approve.");
    const types = await this.db.select<AchievementType>("achievement_types", {
      where: { id: achievement.achievement_type_id },
    });
    const type = types[0];
    if (!type) throw badRequest("Achievement type is missing.");
    const scores: AssessmentScores = {
      difficulty: input.scores.difficulty,
      impact: input.scores.impact,
      consistency: input.scores.consistency,
      originality: input.scores.originality,
      evidence: input.scores.evidence_quality,
    };
    const totalScore = computeScore(scores);
    const xpAward = computeXpAward(type.base_xp, scores);

    const profileBefore = await this.getProfileById(achievement.user_id);
    if (!profileBefore) throw notFound("Author profile not found.");

    const updated = await this.db.update<Achievement>(
      "achievements",
      { id: achievement.id },
      {
        status: "approved",
        score_difficulty: scores.difficulty,
        score_impact: scores.impact,
        score_consistency: scores.consistency,
        score_originality: scores.originality,
        score_evidence: scores.evidence,
        score_total: totalScore,
        awarded_xp: xpAward,
        xp_awarded_at: now,
        updated_at: now,
      },
    );
    const approved = updated[0];

    const review = await this.addReview({
      achievement_id: achievement.id,
      reviewer_id: reviewer.id,
      kind: "human",
      decision: "approve",
      difficulty: scores.difficulty,
      impact: scores.impact,
      consistency: scores.consistency,
      originality: scores.originality,
      evidence_quality: scores.evidence,
      confidence: null,
      notes: input.notes,
      missing_evidence: [],
      fraud_flags: [],
      engine: "human",
    });

    const skillIds = await this.listAchievementSkills(achievement.id);
    const award = await this.awardXp({
      user_id: achievement.user_id,
      amount: xpAward,
      kind: "achievement",
      verified: true,
      source_id: achievement.id,
      idempotency_key: `achievement:${achievement.id}`,
      description: `Approved achievement: ${achievement.title}`,
      category_id: achievement.category_id,
      created_by: reviewer.id,
      skill_ids: skillIds,
    });

    await this.addAuditLog(reviewer.id, "achievement.approved", "achievement", achievement.id, {
      xp: xpAward,
      score: totalScore,
      base_xp: type.base_xp,
      idempotent: !award.awarded,
    });
    await this.notify(achievement.user_id, {
      type: "xp",
      title: award.leveledUp ? `Level up! You reached level ${award.newLevel}` : `+${xpAward} XP — achievement approved`,
      body: `"${achievement.title}" was verified. Score ${totalScore}/100 on ${type.name}.`,
      link: `/achievements/${achievement.id}`,
    });
    if (award.leveledUp) {
      await this.createLevelSnapshot(achievement.user_id, award.profile, `level-${award.newLevel}`);
    }

    return {
      achievement: approved,
      review,
      xpAwarded: xpAward,
      previousLevel: award.previousLevel,
      newLevel: award.newLevel,
      leveledUp: award.leveledUp,
      alreadyProcessed: false,
    };
  }

  /** Idempotent XP award. Never call from the browser — server only. */
  async awardXp(input: AwardXpInput): Promise<AwardXpResult> {
    const existing = await this.db.select<{ id: string }>("xp_ledger", {
      where: { idempotency_key: input.idempotency_key },
    });
    const profile = await this.getProfileById(input.user_id);
    if (!profile) throw notFound("Profile not found.");

    if (existing.length) {
      return {
        awarded: false,
        profile,
        previousLevel: profile.level,
        newLevel: profile.level,
        leveledUp: false,
      };
    }

    const thresholds = await this.getThresholds();
    const previousLevel = profile.level;
    const totalXp = Math.max(0, profile.total_xp + input.amount);
    const verifiedXp = Math.max(0, profile.verified_xp + (input.verified ? input.amount : 0));
    const newLevel = levelForXp(totalXp, thresholds);

    await this.db.insert("xp_ledger", {
      id: newId(),
      user_id: input.user_id,
      amount: input.amount,
      kind: input.kind,
      verified: input.verified,
      source_id: input.source_id,
      idempotency_key: input.idempotency_key,
      description: input.description,
      category_id: input.category_id ?? null,
      created_by: input.created_by ?? null,
      created_at: nowIso(),
    });

    const updatedProfiles = await this.db.update<Profile>(
      "profiles",
      { id: input.user_id },
      { total_xp: totalXp, verified_xp: verifiedXp, level: newLevel, updated_at: nowIso() },
    );
    const updatedProfile = updatedProfiles[0] ?? profile;

    if (input.amount > 0 && input.skill_ids?.length) {
      const skillXp = skillXpFromAward(input.amount);
      const uniqueSkillIds = [...new Set(input.skill_ids)].slice(0, 5);
      for (const skillId of uniqueSkillIds) {
        const rows = await this.db.select<UserSkill>("user_skills", {
          where: { user_id: input.user_id, skill_id: skillId },
        });
        const current = rows[0];
        const nextXp = (current?.xp ?? 0) + skillXp;
        const nextLevel = skillLevelFromXp(nextXp);
        if (current) {
          await this.db.update("user_skills", { user_id: input.user_id, skill_id: skillId }, { xp: nextXp, level: nextLevel, updated_at: nowIso() });
        } else {
          await this.db.insert("user_skills", {
            user_id: input.user_id,
            skill_id: skillId,
            xp: nextXp,
            level: nextLevel,
            updated_at: nowIso(),
          });
        }
      }
    }

    return {
      awarded: true,
      profile: updatedProfile,
      previousLevel,
      newLevel,
      leveledUp: newLevel > previousLevel,
    };
  }

  async listXpLedger(userId: string, limit = 100): Promise<(import("@/lib/types").XpEntry)[]> {
    return this.db.select("xp_ledger", {
      where: { user_id: userId },
      orderBy: "created_at",
      ascending: false,
      limit,
    });
  }

  async createLevelSnapshot(userId: string, profile: Profile, reason: string) {
    await this.db.insert("leaderboard_snapshots", {
      id: newId(),
      kind: "level_up",
      scope: "user",
      key: `${userId}:${profile.level}`,
      user_id: userId,
      payload: { level: profile.level, total_xp: profile.total_xp, reason },
      created_at: nowIso(),
    });
  }

  // -------------------------------------------------------------------------
  // Skills
  // -------------------------------------------------------------------------

  async getUserSkills(userId: string): Promise<SkillWithMeta[]> {
    const [userSkills, skills, achievements, links] = await Promise.all([
      this.db.select<UserSkill>("user_skills", { where: { user_id: userId } }),
      this.db.select<Skill>("skills"),
      this.db.select<Achievement>("achievements", { where: { user_id: userId, status: "approved" } }),
      this.db.select<{ achievement_id: string; skill_id: string }>("achievement_skills"),
    ]);
    const approvedIds = new Set(achievements.map((a) => a.id));
    const skillMap = new Map(skills.map((s) => [s.id, s]));
    return skills
      .map((skill) => {
        const us = userSkills.find((u) => u.skill_id === skill.id);
        const xp = us?.xp ?? 0;
        const count = links.filter((l) => l.skill_id === skill.id && approvedIds.has(l.achievement_id)).length;
        return {
          user_id: userId,
          skill_id: skill.id,
          skill,
          xp,
          level: skillLevelFromXp(xp),
          achievements: count,
        };
      })
      .sort((a, b) => b.xp - a.xp || a.skill.name.localeCompare(b.skill.name));
  }

  // -------------------------------------------------------------------------
  // Social graph
  // -------------------------------------------------------------------------

  async follow(followerId: string, followingId: string) {
    if (followerId === followingId) throw badRequest("You cannot follow yourself.");
    const target = await this.getProfileById(followingId);
    if (!target) throw notFound("User not found.");
    const targetSettings = await this.getProfileSettings(followingId);
    if (!targetSettings.allow_follows) throw forbidden("This user does not accept new followers.");
    if (await this.isBlockedEither(followerId, followingId)) throw forbidden("You cannot follow this user.");
    const existing = await this.db.select<Follow>("follows", {
      where: { follower_id: followerId, following_id: followingId },
    });
    if (existing.length) return { following: true };
    await this.db.insert("follows", { follower_id: followerId, following_id: followingId, created_at: nowIso() });
    await this.notify(followingId, {
      type: "follow",
      title: "New follower",
      body: "Someone started following your progress.",
      link: `/@${(await this.getProfileById(followerId))?.username ?? ""}`,
    });
    return { following: true };
  }

  async unfollow(followerId: string, followingId: string) {
    await this.db.delete("follows", { follower_id: followerId, following_id: followingId });
    return { following: false };
  }

  async getFollowCounts(userId: string) {
    const [followers, following] = await Promise.all([
      this.db.select<Follow>("follows", { where: { following_id: userId } }),
      this.db.select<Follow>("follows", { where: { follower_id: userId } }),
    ]);
    return { followers: followers.length, following: following.length };
  }

  async listFollowers(userId: string): Promise<Profile[]> {
    const rows = await this.db.select<Follow>("follows", { where: { following_id: userId } });
    const map = await this.getProfilesByIds(rows.map((r) => r.follower_id));
    return [...map.values()];
  }

  async listFollowing(userId: string): Promise<Profile[]> {
    const rows = await this.db.select<Follow>("follows", { where: { follower_id: userId } });
    const map = await this.getProfilesByIds(rows.map((r) => r.following_id));
    return [...map.values()];
  }

  async isBlockedEither(a: string, b: string): Promise<boolean> {
    const rows = await this.db.select("blocks", { where: { blocker_id: { in: [a, b] } } });
    return rows.some((r) => {
      const blocker = r.blocker_id as string;
      const blocked = r.blocked_id as string;
      return (blocker === a && blocked === b) || (blocker === b && blocked === a);
    });
  }

  async getBlockedIds(userId: string): Promise<Set<string>> {
    const rows = await this.db.select<{ blocker_id: string; blocked_id: string }>("blocks", {
      where: { blocker_id: userId },
    });
    return new Set(rows.map((r) => r.blocked_id));
  }

  async blockUser(blockerId: string, blockedId: string) {
    if (blockerId === blockedId) throw badRequest("You cannot block yourself.");
    const existing = await this.db.select("blocks", { where: { blocker_id: blockerId, blocked_id: blockedId } });
    if (!existing.length) {
      await this.db.insert("blocks", { blocker_id: blockerId, blocked_id: blockedId, created_at: nowIso() });
    }
    await this.db.delete("follows", { follower_id: blockerId, following_id: blockedId });
    await this.db.delete("follows", { follower_id: blockedId, following_id: blockerId });
    return { blocked: true };
  }

  async unblockUser(blockerId: string, blockedId: string) {
    await this.db.delete("blocks", { blocker_id: blockerId, blocked_id: blockedId });
    return { blocked: false };
  }

  // -------------------------------------------------------------------------
  // Reactions & comments
  // -------------------------------------------------------------------------

  async toggleReaction(userId: string, achievementId: string, type: string) {
    if (!REACTION_TYPES.includes(type as (typeof REACTION_TYPES)[number])) throw badRequest("Invalid reaction type.");
    const achievement = await this.getAchievement(achievementId);
    if (!achievement) throw notFound("Achievement not found.");
    if (achievement.status !== "approved" || achievement.visibility !== "public") {
      throw forbidden("You can only react to public approved achievements.");
    }
    if (achievement.user_id === userId) throw forbidden("You cannot react to your own achievement.");
    if (await this.isBlockedEither(userId, achievement.user_id)) throw forbidden("You cannot react to this achievement.");

    const existing = await this.db.select<{ user_id: string; achievement_id: string; type: string }>("reactions", {
      where: { user_id: userId, achievement_id: achievementId },
    });
    if (existing[0]?.type === type) {
      await this.db.delete("reactions", { user_id: userId, achievement_id: achievementId });
      return { reacted: false, type: null, received: false };
    }
    if (existing[0]) {
      await this.db.update("reactions", { user_id: userId, achievement_id: achievementId }, { type, created_at: nowIso() });
    } else {
      await this.db.insert("reactions", { user_id: userId, achievement_id: achievementId, type, created_at: nowIso() });
    }
    if (achievement.user_id !== userId) {
      await this.notify(achievement.user_id, {
        type: "reaction",
        title: "New reaction",
        body: `Someone reacted to "${achievement.title}".`,
        link: `/achievements/${achievement.id}`,
      });
    }
    return { reacted: true, type, received: true };
  }

  async addComment(userId: string, achievementId: string, body: string): Promise<CommentWithAuthor> {
    const achievement = await this.getAchievement(achievementId);
    if (!achievement) throw notFound("Achievement not found.");
    if (achievement.status !== "approved" || achievement.visibility !== "public") {
      throw forbidden("You can only comment on public approved achievements.");
    }
    const settings = await this.getProfileSettings(achievement.user_id);
    if (!settings.allow_comments && achievement.user_id !== userId) throw forbidden("Comments are turned off for this user.");
    if (await this.isBlockedEither(userId, achievement.user_id)) throw forbidden("You cannot comment on this achievement.");

    const comment: Comment = {
      id: newId(),
      achievement_id: achievementId,
      user_id: userId,
      body,
      status: "visible",
      created_at: nowIso(),
    };
    await this.db.insert("comments", { ...comment });
    if (achievement.user_id !== userId) {
      await this.notify(achievement.user_id, {
        type: "comment",
        title: "New comment",
        body: `Someone commented on "${achievement.title}".`,
        link: `/achievements/${achievement.id}`,
      });
    }
    const author = await this.getProfileById(userId);
    return {
      ...comment,
      author: author
        ? toSummary(author)
        : { id: userId, username: "unknown", display_name: "Unknown user", avatar_url: null, country: null, region: null, level: 1, total_xp: 0, verified_xp: 0, bio: "" },
    };
  }

  async getComment(id: string): Promise<Comment | null> {
    const rows = await this.db.select<Comment>("comments", { where: { id } });
    return rows[0] ?? null;
  }

  async setCommentStatus(id: string, status: Comment["status"]) {
    const rows = await this.db.update<Comment>("comments", { id }, { status });
    if (!rows[0]) throw notFound("Comment not found.");
    return rows[0];
  }

  // -------------------------------------------------------------------------
  // Notifications
  // -------------------------------------------------------------------------

  async notify(userId: string, input: { type: string; title: string; body: string; link?: string | null }) {
    const settings = await this.getProfileSettings(userId);
    if (!settings.email_notifications) {
      // In-app notifications still work; the flag only affects email (not wired here).
    }
    await this.db.insert("notifications", {
      id: newId(),
      user_id: userId,
      type: input.type,
      title: input.title,
      body: input.body,
      link: input.link ?? null,
      read_at: null,
      created_at: nowIso(),
    });
  }

  async listNotifications(userId: string, limit = 50): Promise<Notification[]> {
    return this.db.select<Notification>("notifications", {
      where: { user_id: userId },
      orderBy: "created_at",
      ascending: false,
      limit,
    });
  }

  async markNotificationsRead(userId: string, ids?: string[]) {
    const where: Record<string, WhereValue> = { user_id: userId, read_at: null };
    if (ids?.length) where.id = { in: ids };
    await this.db.update("notifications", where, { read_at: nowIso() });
    return { ok: true };
  }

  // -------------------------------------------------------------------------
  // Reports & moderation
  // -------------------------------------------------------------------------

  async createReport(reporterId: string, input: { target_type: Report["target_type"]; target_id: string; reason: string; details: string }) {
    const dup = await this.db.select("reports", {
      where: { reporter_id: reporterId, target_type: input.target_type, target_id: input.target_id, status: "open" },
    });
    if (dup.length) throw conflict("You already have an open report for this content.");
    const report: Report = {
      id: newId(),
      reporter_id: reporterId,
      target_type: input.target_type,
      target_id: input.target_id,
      reason: input.reason,
      details: input.details,
      status: "open",
      resolution_note: null,
      resolved_by: null,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    await this.db.insert("reports", { ...report });
    await this.addAuditLog(reporterId, "report.created", input.target_type, input.target_id, { reason: input.reason });
    return report;
  }

  async listReports(status?: string): Promise<Report[]> {
    const opts = status ? { where: { status }, orderBy: "created_at", ascending: false } : { orderBy: "created_at", ascending: false };
    return this.db.select<Report>("reports", opts);
  }

  async resolveReport(reportId: string, actorId: string, input: { status: "resolved" | "dismissed"; resolution_note: string; hide_content?: boolean }) {
    const rows = await this.db.select<Report>("reports", { where: { id: reportId } });
    const report = rows[0];
    if (!report) throw notFound("Report not found.");
    if (input.hide_content) {
      if (report.target_type === "comment") {
        await this.setCommentStatus(report.target_id, "hidden");
      } else if (report.target_type === "achievement") {
        const a = await this.getAchievement(report.target_id);
        if (a) {
          await this.db.update("achievements", { id: a.id }, { visibility: "private", updated_at: nowIso() });
        }
      }
    }
    const updated = await this.db.update<Report>(
      "reports",
      { id: reportId },
      {
        status: input.status,
        resolution_note: input.resolution_note,
        resolved_by: actorId,
        updated_at: nowIso(),
      },
    );
    await this.addAuditLog(actorId, "report.resolved", "report", reportId, {
      status: input.status,
      hide_content: Boolean(input.hide_content),
    });
    return updated[0];
  }

  // -------------------------------------------------------------------------
  // Audit log
  // -------------------------------------------------------------------------

  async addAuditLog(actorId: string | null, action: string, targetType: string, targetId: string, metadata: Record<string, unknown> = {}) {
    const row: AuditLog = {
      id: newId(),
      actor_id: actorId,
      action,
      target_type: targetType,
      target_id: targetId,
      metadata,
      created_at: nowIso(),
    };
    await this.db.insert("audit_logs", { ...row });
  }

  async listAuditLogs(limit = 100): Promise<AuditLog[]> {
    return this.db.select<AuditLog>("audit_logs", { orderBy: "created_at", ascending: false, limit });
  }

  // -------------------------------------------------------------------------
  // Leaderboards
  // -------------------------------------------------------------------------

  async getLeaderboard(params: LeaderboardParams): Promise<LeaderboardRow[]> {
    const limit = Math.min(params.limit ?? 50, 100);
    const now = new Date();
    const weekStart = startOfWeek(now).getTime();
    const monthStart = startOfMonth(now).getTime();
    const sevenDaysAgo = now.getTime() - 7 * 86400000;

    const [profiles, settings, ledger, approved] = await Promise.all([
      this.db.select<Profile>("profiles"),
      this.db.select<ProfileSettings>("profile_settings"),
      this.db.select<import("@/lib/types").XpEntry>("xp_ledger"),
      this.db.select<Achievement>("achievements", { where: { status: "approved" } }),
    ]);

    const settingsMap = new Map(settings.map((s) => [s.user_id, s]));
    const excluded = new Set<string>();
    if (params.viewerId) {
      const blockedByViewer = await this.getBlockedIds(params.viewerId);
      const blockedViewer = await this.db.select<{ blocker_id: string }>("blocks", { where: { blocked_id: params.viewerId } });
      for (const id of blockedByViewer) excluded.add(id);
      for (const row of blockedViewer) excluded.add(row.blocker_id);
      excluded.delete(params.viewerId);
    }

    const search = params.search?.trim().toLowerCase() ?? "";
    const rows: LeaderboardRow[] = [];

    for (const profile of profiles) {
      if (!profile.onboarded) continue;
      const s = settingsMap.get(profile.id);
      if (s && !s.is_public && profile.id !== params.viewerId) continue;
      if (excluded.has(profile.id)) continue;
      if (params.scope === "country" && (!params.country || profile.country !== params.country)) continue;
      if (params.scope === "region" && (!params.region || profile.region !== params.region)) continue;
      if (search && !profile.username.includes(search) && !profile.display_name.toLowerCase().includes(search)) continue;

      const userLedger = ledger.filter((e) => e.user_id === profile.id);
      let score = Math.max(0, profile.verified_xp);
      if (params.scope === "category") {
        if (!params.categoryId) return [];
        score = userLedger
          .filter((e) => e.kind === "achievement" && e.category_id === params.categoryId)
          .reduce((sum, e) => sum + e.amount, 0);
        if (score <= 0) continue;
      } else if (params.scope === "weekly") {
        score = userLedger.filter((e) => e.verified && e.amount > 0 && new Date(e.created_at).getTime() >= weekStart).reduce((sum, e) => sum + e.amount, 0);
        if (score <= 0) continue;
      } else if (params.scope === "monthly") {
        score = userLedger.filter((e) => e.verified && e.amount > 0 && new Date(e.created_at).getTime() >= monthStart).reduce((sum, e) => sum + e.amount, 0);
        if (score <= 0) continue;
      } else if (params.scope === "rising") {
        score = userLedger.filter((e) => e.verified && e.amount > 0 && new Date(e.created_at).getTime() >= sevenDaysAgo).reduce((sum, e) => sum + e.amount, 0);
        if (score <= 0) continue;
      } else if (score <= 0) {
        continue;
      }

      const recentXp = userLedger
        .filter((e) => e.verified && e.amount > 0 && new Date(e.created_at).getTime() >= sevenDaysAgo)
        .reduce((sum, e) => sum + e.amount, 0);
      const achievementsCount = approved.filter((a) => a.user_id === profile.id).length;

      rows.push({
        rank: 0,
        user_id: profile.id,
        username: profile.username,
        display_name: profile.display_name,
        avatar_url: profile.avatar_url,
        country: s?.show_country === false ? null : profile.country,
        region: s?.show_region === false ? null : profile.region,
        level: profile.level,
        verified_xp: profile.verified_xp,
        total_xp: profile.total_xp,
        score,
        recent_xp: recentXp,
        achievements_count: achievementsCount,
      });
    }

    rows.sort((a, b) => b.score - a.score || b.verified_xp - a.verified_xp || b.level - a.level || a.username.localeCompare(b.username));
    rows.forEach((row, i) => {
      row.rank = i + 1;
    });
    return rows.slice(0, limit);
  }

  async saveLeaderboardSnapshot(scope: string, actorId: string) {
    const rows = await this.getLeaderboard({ scope: "global", limit: 100 });
    await this.db.insert("leaderboard_snapshots", {
      id: newId(),
      kind: "leaderboard",
      scope: "global",
      key: new Date().toISOString().slice(0, 10),
      user_id: null,
      payload: { rows },
      created_at: nowIso(),
    });
    await this.addAuditLog(actorId, "leaderboard.snapshot", "leaderboard", scope, { rows: rows.length });
    return { rows: rows.length };
  }

  async listLeaderboardSnapshots(limit = 10) {
    return this.db.select<{ id: string; kind: string; scope: string; key: string; payload: { rows?: LeaderboardRow[] }; created_at: string }>(
      "leaderboard_snapshots",
      { where: { kind: "leaderboard" }, orderBy: "created_at", ascending: false, limit },
    );
  }

  // -------------------------------------------------------------------------
  // Profile page + discovery + dashboard
  // -------------------------------------------------------------------------

  async getProfilePageData(username: string, viewer: Profile | null): Promise<ProfilePageData> {
    const profile = await this.getProfileByUsername(username);
    if (!profile) throw notFound("Profile not found.");
    const isSelf = viewer?.id === profile.id;
    const settings = await this.getProfileSettings(profile.id);
    const [skillsRaw, achievements, follows, followingRows, blocks, approvedAll, reactions] = await Promise.all([
      this.getUserSkills(profile.id),
      this.listAchievementsByUser(profile.id, { status: ["approved"] }),
      this.db.select<Follow>("follows", { where: { following_id: profile.id } }),
      viewer ? this.db.select<Follow>("follows", { where: { follower_id: viewer.id, following_id: profile.id } }) : Promise.resolve([]),
      viewer ? this.isBlockedEither(viewer.id, profile.id) : Promise.resolve(false),
      this.listAchievementsByUser(profile.id, { status: ["approved"] }),
      this.db.select<{ achievement_id: string }>("reactions"),
    ]);

    const publicAchievements = achievements.filter((a) => a.visibility === "public" || isSelf);
    const feed = settings.show_achievements || isSelf ? await this.buildFeedItems(publicAchievements, viewer?.id ?? null) : [];

    const maskedProfile: Profile = {
      ...profile,
      country: settings.show_country || isSelf ? profile.country : null,
      region: settings.show_region || isSelf ? profile.region : null,
    };

    const skills: ProfileSkill[] =
      settings.show_skills || isSelf
        ? skillsRaw.filter((s) => s.xp > 0 || isSelf).map((s) => ({ skill: s.skill, xp: s.xp, level: s.level }))
        : [];

    const categories = new Set(approvedAll.map((a) => a.category_id));
    const approvedIds = new Set(approvedAll.map((a) => a.id));

    return {
      profile: maskedProfile,
      settings,
      skills,
      achievements: feed,
      followers: follows.length,
      following: (await this.db.select<Follow>("follows", { where: { follower_id: profile.id } })).length,
      isFollowing: followingRows.length > 0,
      isBlocked: Boolean(blocks),
      isSelf,
      stats: {
        approvedCount: approvedAll.length,
        verifiedXp: profile.verified_xp,
        categories: categories.size,
        reactionsReceived: reactions.filter((r) => approvedIds.has(r.achievement_id)).length,
      },
    };
  }

  async getPublicBadges(userId: string) {
    const profile = await this.getProfileById(userId);
    if (!profile) throw notFound("Profile not found.");
    const [skills, approved, followers, missions] = await Promise.all([
      this.getUserSkills(userId),
      this.listAchievementsByUser(userId, { status: ["approved"] }),
      this.getFollowCounts(userId),
      this.db.select<UserMission>("user_missions", { where: { user_id: userId } }),
    ]);
    return evaluateBadges({
      level: profile.level,
      verifiedCount: approved.length,
      approvedCategories: new Set(approved.map((a) => a.category_id)).size,
      maxSkillLevel: Math.max(0, ...skills.map((s) => s.level)),
      followers: followers.followers,
      missionsCompleted: missions.length,
    });
  }

  async listDiscoverProfiles(opts: {
    viewerId?: string | null;
    search?: string | null;
    country?: string | null;
    sort?: "xp" | "new" | "rising";
    limit?: number;
  }): Promise<DiscoverProfile[]> {
    const [profiles, settings, skills, userSkills, approved, follows] = await Promise.all([
      this.db.select<Profile>("profiles"),
      this.db.select<ProfileSettings>("profile_settings"),
      this.db.select<Skill>("skills"),
      this.db.select<UserSkill>("user_skills"),
      this.db.select<Achievement>("achievements", { where: { status: "approved" } }),
      this.db.select<Follow>("follows"),
    ]);
    const settingsMap = new Map(settings.map((s) => [s.user_id, s]));
    const skillMap = new Map(skills.map((s) => [s.id, s]));
    const search = opts.search?.trim().toLowerCase() ?? "";
    const blocked = opts.viewerId ? await this.getBlockedIds(opts.viewerId) : new Set<string>();
    const following = new Set(
      opts.viewerId ? follows.filter((f) => f.follower_id === opts.viewerId).map((f) => f.following_id) : [],
    );

    let list = profiles.filter((p) => p.onboarded && p.id !== opts.viewerId);
    list = list.filter((p) => settingsMap.get(p.id)?.is_public !== false);
    list = list.filter((p) => !blocked.has(p.id));
    if (opts.country) list = list.filter((p) => p.country === opts.country);
    if (search) {
      list = list.filter(
        (p) => p.username.includes(search) || p.display_name.toLowerCase().includes(search) || p.bio.toLowerCase().includes(search),
      );
    }
    if (opts.sort === "new") {
      list.sort((a, b) => b.created_at.localeCompare(a.created_at));
    } else if (opts.sort === "rising") {
      list.sort((a, b) => b.total_xp - a.total_xp);
    } else {
      list.sort((a, b) => b.verified_xp - a.verified_xp || b.level - a.level);
    }
    list = list.slice(0, Math.min(opts.limit ?? 24, 60));

    return list.map((p) => ({
      profile: toSummary(
        settingsMap.get(p.id)?.show_country === false ? { ...p, country: null, region: null } : p,
      ),
      skills: userSkills
        .filter((us) => us.user_id === p.id && us.xp > 0)
        .sort((a, b) => b.xp - a.xp)
        .slice(0, 4)
        .map((us) => ({ name: skillMap.get(us.skill_id)?.name ?? "Skill", level: us.level })),
      approvedCount: approved.filter((a) => a.user_id === p.id).length,
      followers: follows.filter((f) => f.following_id === p.id).length,
      isFollowing: following.has(p.id),
    }));
  }

  async getDashboardData(userId: string): Promise<DashboardData> {
    const profile = await this.getProfileById(userId);
    if (!profile) throw notFound("Profile not found.");
    const [skills, achievements, ledger, notifications, catalog, missionsState, globalBoard, countryBoard] = await Promise.all([
      this.getUserSkills(userId),
      this.listAchievementsByUser(userId, { limit: 200 }),
      this.listXpLedger(userId, 500),
      this.listNotifications(userId, 6),
      this.getCatalog(),
      this.getMissionsForUser(userId),
      this.getLeaderboard({ scope: "global", viewerId: userId, limit: 100 }),
      profile.country ? this.getLeaderboard({ scope: "country", country: profile.country, viewerId: userId, limit: 100 }) : Promise.resolve([]),
    ]);

    const thresholds = catalog.thresholds;
    const nextThreshold = thresholds.find((t) => t.level > profile.level);

    const categoryMap = new Map(catalog.categories.map((c) => [c.id, c]));
    const categoryTotals = new Map<string, number>();
    for (const entry of ledger) {
      if (entry.kind === "achievement" && entry.category_id) {
        categoryTotals.set(entry.category_id, (categoryTotals.get(entry.category_id) ?? 0) + entry.amount);
      }
    }
    const categoryBreakdown = [...categoryTotals.entries()]
      .map(([id, xp]) => ({
        category: categoryMap.get(id)?.name ?? "Other",
        xp,
        accent: categoryMap.get(id)?.accent ?? "#8b5cf6",
      }))
      .sort((a, b) => b.xp - a.xp);

    // XP earned per day for the last 14 days.
    const days: { date: string; xp: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setUTCHours(0, 0, 0, 0);
      d.setUTCDate(d.getUTCDate() - i);
      const key = d.toISOString().slice(0, 10);
      const xp = ledger
        .filter((e) => e.kind === "achievement" && e.amount > 0 && e.created_at.slice(0, 10) === key)
        .reduce((s, e) => s + e.amount, 0);
      days.push({ date: key, xp });
    }

    const globalIdx = globalBoard.findIndex((r) => r.user_id === userId);
    const countryIdx = countryBoard.findIndex((r) => r.user_id === userId);
    const approvedIds = new Set(achievements.filter((a) => a.status === "approved").map((a) => a.id));
    const usedCategories = new Set(achievements.filter((a) => approvedIds.has(a.id)).map((a) => a.category_id));
    const suggestedGoals = catalog.types
      .filter((t) => t.active && !usedCategories.has(t.category_id))
      .slice(0, 3)
      .map((t) => ({
        title: t.name,
        description: `Worth up to ${t.base_xp} XP at full score.`,
        categorySlug: categoryMap.get(t.category_id)?.slug ?? "",
        href: `/achievements/new?type=${t.id}`,
      }));

    return {
      profile,
      skills: skills.slice(0, 6),
      recentAchievements: achievements.slice(0, 5),
      counts: {
        approved: achievements.filter((a) => a.status === "approved").length,
        pending: achievements.filter((a) => ["submitted", "under_review", "more_evidence"].includes(a.status)).length,
        total: achievements.length,
      },
      rank: {
        global: globalIdx >= 0 ? globalBoard[globalIdx].rank : null,
        country: countryIdx >= 0 ? countryBoard[countryIdx].rank : null,
        totalRanked: globalBoard.length,
      },
      xpSeries: days,
      categoryBreakdown,
      notifications,
      missions: missionsState.filter((m) => m.cadence === "daily"),
      suggestedGoals,
      nextLevel: nextThreshold ? { level: nextThreshold.level, xpRequired: nextThreshold.xp_required } : null,
    };
  }

  // -------------------------------------------------------------------------
  // Missions
  // -------------------------------------------------------------------------

  async getMissionsForUser(userId: string): Promise<MissionWithState[]> {
    const missions = await this.db.select<Mission>("missions", { where: { active: true }, orderBy: "sort_order", ascending: true });
    const now = new Date();
    const completions = await this.db.select<UserMission>("user_missions", { where: { user_id: userId } });
    return missions.map((m) => {
      const periodKey = m.cadence === "daily" ? dayKey(now) : weekKey(now);
      const completion = completions.find((c) => c.mission_id === m.id && c.period_key === periodKey) ?? null;
      return {
        ...m,
        periodKey,
        completed: Boolean(completion),
        userMission: completion,
        xpReward: m.xp_reward,
      };
    });
  }

  async completeMission(userId: string, missionId: string, note: string, proofUrl: string | null = null): Promise<MissionCompletionResult> {
    const missionRows = await this.db.select<Mission>("missions", { where: { id: missionId, active: true } });
    const mission = missionRows[0];
    if (!mission) throw notFound("Mission not found.");
    if (note.trim().length < MISSION_RULES.minNoteLength) {
      throw badRequest(`Describe what you did in at least ${MISSION_RULES.minNoteLength} characters.`);
    }
    const profile = await this.getProfileById(userId);
    if (!profile) throw notFound("Profile not found.");
    if (!profile.onboarded) throw forbidden("Complete onboarding before starting missions.");

    const now = new Date();
    const periodKey = mission.cadence === "daily" ? dayKey(now) : weekKey(now);
    const all = await this.db.select<UserMission>("user_missions", { where: { user_id: userId } });

    if (all.some((c) => c.mission_id === missionId && c.period_key === periodKey)) {
      throw conflict("You already completed this mission for the current period.");
    }

    // Anti-abuse caps: daily and weekly mission completions are bounded.
    const today = dayKey(now);
    if (mission.cadence === "daily") {
      const todaysDailyCount = all.filter((c) => c.period_key === today && !c.period_key.includes("W")).length;
      if (todaysDailyCount >= MISSION_RULES.maxDailyCompleted) {
        throw conflict(`You can complete at most ${MISSION_RULES.maxDailyCompleted} daily missions per day.`);
      }
    } else {
      const weeklyCount = all.filter((c) => c.period_key === periodKey && c.period_key.includes("W")).length;
      if (weeklyCount >= MISSION_RULES.maxWeeklyCompleted) {
        throw conflict(`You can complete at most ${MISSION_RULES.maxWeeklyCompleted} weekly missions per week.`);
      }
    }

    // Mission XP is only granted when the user has some verified activity on record.
    // This stops throwaway accounts from farming missions without real achievements.
    const hasVerified = profile.verified_xp > 0;
    const xpAward = hasVerified ? mission.xp_reward : 0;

    const userMission: UserMission = {
      id: newId(),
      user_id: userId,
      mission_id: missionId,
      period_key: periodKey,
      note: note.trim(),
      proof_url: proofUrl || null,
      status: "validated",
      xp_awarded: xpAward,
      completed_at: nowIso(),
    };
    await this.db.insert("user_missions", { ...userMission });

    let award: AwardXpResult = {
      awarded: false,
      profile,
      previousLevel: profile.level,
      newLevel: profile.level,
      leveledUp: false,
    };
    if (xpAward > 0) {
      award = await this.awardXp({
        user_id: userId,
        amount: xpAward,
        kind: "mission",
        verified: MISSION_RULES.verified,
        source_id: userMission.id,
        idempotency_key: `mission:${missionId}:${userId}:${periodKey}`,
        description: `Mission: ${mission.title}`,
        created_by: null,
        skill_ids: [],
      });
    }
    await this.addAuditLog(userId, "mission.completed", "mission", missionId, { periodKey, xp: xpAward });
    if (xpAward === 0) {
      await this.notify(userId, {
        type: "mission",
        title: "Mission logged",
        body: "Mission XP unlocks after your first verified achievement. Keep going!",
        link: "/missions",
      });
    }
    return {
      userMission,
      xpAwarded: award.awarded ? xpAward : 0,
      leveledUp: award.leveledUp,
      newLevel: award.newLevel,
      profile: award.profile,
    };
  }

  // -------------------------------------------------------------------------
  // Public figures
  // -------------------------------------------------------------------------

  async listPublicFigures(): Promise<PublicFigure[]> {
    return this.db.select<PublicFigure>("public_figures", { orderBy: "estimated_xp", ascending: false });
  }

  async getPublicFigureBySlug(slug: string): Promise<PublicFigureWithSources | null> {
    const rows = await this.db.select<PublicFigure>("public_figures", { where: { slug } });
    const figure = rows[0];
    if (!figure) return null;
    const [sources, claims] = await Promise.all([
      this.db.select<PublicFigureSource>("public_figure_sources", { where: { figure_id: figure.id } }),
      this.db.select<PublicFigureClaim>("public_figure_claims", { where: { figure_id: figure.id }, orderBy: "created_at", ascending: false, limit: 1 }),
    ]);
    return { figure, sources, claim: claims[0] ?? null };
  }

  async claimPublicFigure(slug: string, userId: string, input: { claim_note: string; official_url: string }) {
    const rows = await this.db.select<PublicFigure>("public_figures", { where: { slug } });
    const figure = rows[0];
    if (!figure) throw notFound("Public figure not found.");
    if (figure.status !== "unclaimed") throw conflict("This profile has already been claimed or is under review.");
    const existing = await this.db.select<PublicFigureClaim>("public_figure_claims", { where: { figure_id: figure.id, status: "pending" } });
    if (existing.length) throw conflict("A claim for this profile is already pending review.");
    const now = nowIso();
    const claim: PublicFigureClaim = {
      id: newId(),
      figure_id: figure.id,
      user_id: userId,
      claim_note: input.claim_note,
      official_url: input.official_url,
      status: "pending",
      review_note: null,
      reviewed_by: null,
      created_at: now,
      updated_at: now,
    };
    await this.db.insert("public_figure_claims", { ...claim });
    await this.db.update("public_figures", { id: figure.id }, { claim_status: "pending", claim_note: input.claim_note, updated_at: now });
    await this.addAuditLog(userId, "public_figure.claim_requested", "public_figure", figure.id, { slug });
    return claim;
  }

  async listFigureClaims(): Promise<(PublicFigureClaim & { figure_name: string; figure_slug: string })[]> {
    const [claims, figures] = await Promise.all([
      this.db.select<PublicFigureClaim>("public_figure_claims", { orderBy: "created_at", ascending: false }),
      this.db.select<PublicFigure>("public_figures"),
    ]);
    return claims.map((c) => {
      const f = figures.find((x) => x.id === c.figure_id);
      return { ...c, figure_name: f?.full_name ?? "Unknown", figure_slug: f?.slug ?? "" };
    });
  }

  async resolveFigureClaim(claimId: string, actorId: string, decision: "approved" | "rejected", note: string) {
    const rows = await this.db.select<PublicFigureClaim>("public_figure_claims", { where: { id: claimId } });
    const claim = rows[0];
    if (!claim) throw notFound("Claim not found.");
    if (claim.status !== "pending") throw conflict("This claim is already resolved.");
    const now = nowIso();
    await this.db.update("public_figure_claims", { id: claimId }, { status: decision, review_note: note, reviewed_by: actorId, updated_at: now });
    if (decision === "approved") {
      await this.db.update(
        "public_figures",
        { id: claim.figure_id },
        { status: "claimed", claimed_by: claim.user_id, claim_status: "approved", updated_at: now },
      );
      await this.notify(claim.user_id, {
        type: "claim",
        title: "Profile claim approved",
        body: "Your claim was approved. You can now present yourself as a representative of this profile.",
        link: "/settings",
      });
    } else {
      await this.db.update("public_figures", { id: claim.figure_id }, { claim_status: "rejected", updated_at: now });
      await this.notify(claim.user_id, {
        type: "claim",
        title: "Profile claim not approved",
        body: `Your claim was not approved. Note: ${note}`,
        link: "/famous",
      });
    }
    await this.addAuditLog(actorId, `public_figure.claim_${decision}`, "public_figure_claim", claimId, { note });
    return { claim: { ...claim, status: decision } };
  }

  // -------------------------------------------------------------------------
  // Admin
  // -------------------------------------------------------------------------

  async getAdminStats(): Promise<AdminStats> {
    const [profiles, achievements, reports, claims, ledger, missions, evidence] = await Promise.all([
      this.db.select<Profile>("profiles"),
      this.db.select<Achievement>("achievements"),
      this.db.select<Report>("reports", { where: { status: "open" } }),
      this.db.select<PublicFigureClaim>("public_figure_claims", { where: { status: "pending" } }),
      this.db.select<import("@/lib/types").XpEntry>("xp_ledger"),
      this.db.select<UserMission>("user_missions"),
      this.db.select<Evidence>("achievement_evidence", { where: { kind: "document" } }),
    ]);
    const weekAgo = Date.now() - 7 * 86400000;
    return {
      totalUsers: profiles.length,
      newUsers7d: profiles.filter((p) => new Date(p.created_at).getTime() >= weekAgo).length,
      totalAchievements: achievements.length,
      pendingReview: achievements.filter((a) => ["submitted", "under_review", "more_evidence"].includes(a.status)).length,
      approved: achievements.filter((a) => a.status === "approved").length,
      rejected: achievements.filter((a) => a.status === "rejected").length,
      xpAwardedTotal: ledger.reduce((s, e) => s + e.amount, 0),
      verifiedXpTotal: ledger.filter((e) => e.verified).reduce((s, e) => s + e.amount, 0),
      openReports: reports.length,
      pendingClaims: claims.length,
      missionsCompleted: missions.length,
      evidenceFiles: evidence.length,
    };
  }

  async listUsersForAdmin(search?: string | null): Promise<AdminUserRow[]> {
    const [profiles, achievements, reports] = await Promise.all([
      this.db.select<Profile>("profiles", { orderBy: "created_at", ascending: false }),
      this.db.select<Achievement>("achievements"),
      this.db.select<Report>("reports"),
    ]);
    const q = search?.trim().toLowerCase() ?? "";
    return profiles
      .filter((p) => !q || p.username.includes(q) || p.display_name.toLowerCase().includes(q))
      .slice(0, 100)
      .map((p) => ({
        ...p,
        achievementsCount: achievements.filter((a) => a.user_id === p.id).length,
        reportsAgainst: reports.filter((r) => r.target_type === "user" && r.target_id === p.id).length,
      }));
  }

  async setUserRole(userId: string, role: Role, actorId: string) {
    if (actorId === userId) throw forbidden("You cannot change your own role.");
    const rows = await this.db.update<Profile>("profiles", { id: userId }, { role, updated_at: nowIso() });
    if (!rows[0]) throw notFound("User not found.");
    await this.addAuditLog(actorId, "user.role_changed", "profile", userId, { role });
    await this.notify(userId, {
      type: "admin",
      title: "Your role was updated",
      body: `Your account role is now: ${role}.`,
      link: "/dashboard",
    });
    return rows[0];
  }

  async getReviewQueue(statuses: string[] = ["submitted", "under_review", "more_evidence"]): Promise<ReviewQueueItem[]> {
    const achievements = await this.db.select<Achievement>("achievements", {
      where: { status: { in: statuses } },
      orderBy: "created_at",
      ascending: true,
      limit: 100,
    });
    if (!achievements.length) return [];
    const ids = achievements.map((a) => a.id);
    const [profiles, categories, types, evidence, reviews] = await Promise.all([
      this.getProfilesByIds(achievements.map((a) => a.user_id)),
      this.db.select<Category>("categories"),
      this.db.select<AchievementType>("achievement_types"),
      this.db.select<Evidence>("achievement_evidence", { where: { achievement_id: { in: ids } } }),
      this.db.select<AchievementReview>("achievement_reviews", { where: { achievement_id: { in: ids } } }),
    ]);
    return achievements.map((achievement) => {
      const author = profiles.get(achievement.user_id);
      const ai = reviews
        .filter((r) => r.achievement_id === achievement.id && r.kind === "ai")
        .sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? null;
      return {
        achievement,
        author: author
          ? toSummary(author)
          : { id: achievement.user_id, username: "unknown", display_name: "Unknown user", avatar_url: null, country: null, region: null, level: 1, total_xp: 0, verified_xp: 0, bio: "" },
        category: categories.find((c) => c.id === achievement.category_id) ?? null,
        type: types.find((t) => t.id === achievement.achievement_type_id) ?? null,
        evidenceCount: evidence.filter((e) => e.achievement_id === achievement.id).length,
        aiReview: ai,
        aiConfidence: ai?.confidence ?? null,
        fraudFlags: ai?.fraud_flags ?? [],
      };
    });
  }

  // -------------------------------------------------------------------------
  // Account export / deletion (non-auth parts; auth override in SupabaseStore)
  // -------------------------------------------------------------------------

  async exportUserData(userId: string) {
    const profile = await this.getProfileById(userId);
    if (!profile) throw notFound("Profile not found.");
    const [settings, achievements, ledger, skills, missions, follows, notifications, evidence] = await Promise.all([
      this.getProfileSettings(userId),
      this.listAchievementsByUser(userId, { limit: 1000 }),
      this.listXpLedger(userId, 5000),
      this.getUserSkills(userId),
      this.db.select<UserMission>("user_missions", { where: { user_id: userId } }),
      this.db.select<Follow>("follows", { where: { follower_id: userId } }),
      this.listNotifications(userId, 500),
      this.db.select<Evidence>("achievement_evidence", { where: { user_id: userId } }),
    ]);
    return {
      exported_at: nowIso(),
      profile,
      settings,
      achievements,
      evidence_metadata: evidence,
      xp_ledger: ledger,
      skills,
      missions,
      following: follows.map((f) => f.following_id),
      notifications: notifications.map((n) => ({ ...n, read_at: n.read_at })),
    };
  }

  async deleteUserData(userId: string) {
    const profile = await this.getProfileById(userId);
    if (!profile) throw notFound("Profile not found.");
    const achievements = await this.db.select<{ id: string }>("achievements", { where: { user_id: userId } });
    const achievementIds = achievements.map((a) => a.id);
    const comments = await this.db.select<{ id: string }>("comments", { where: { user_id: userId } });
    const commentIds = comments.map((c) => c.id);

    if (achievementIds.length) {
      await this.db.delete("reactions", { achievement_id: { in: achievementIds } });
      await this.db.delete("comments", { achievement_id: { in: achievementIds } });
      await this.db.delete("achievement_evidence", { achievement_id: { in: achievementIds } });
      await this.db.delete("achievement_reviews", { achievement_id: { in: achievementIds } });
      await this.db.delete("achievement_skills", { achievement_id: { in: achievementIds } });
      await this.db.delete("achievements", { id: { in: achievementIds } });
    }
    if (commentIds.length) {
      await this.db.delete("reactions", { user_id: userId });
      await this.db.delete("comments", { id: { in: commentIds } });
    }
    await Promise.all([
      this.db.delete("achievement_evidence", { user_id: userId }),
      this.db.delete("xp_ledger", { user_id: userId }),
      this.db.delete("user_skills", { user_id: userId }),
      this.db.delete("user_missions", { user_id: userId }),
      this.db.delete("follows", { follower_id: userId }),
      this.db.delete("follows", { following_id: userId }),
      this.db.delete("blocks", { blocker_id: userId }),
      this.db.delete("blocks", { blocked_id: userId }),
      this.db.delete("reactions", { user_id: userId }),
      this.db.delete("notifications", { user_id: userId }),
      this.db.delete("reports", { reporter_id: userId }),
      this.db.delete("profile_settings", { user_id: userId }),
    ]);
    await this.db.delete("profiles", { id: userId });
    await this.addAuditLog(null, "account.deleted", "profile", userId, { username: profile.username });
  }

  /** Internal bootstrap helper used to grant the first administrator. */
  async setRoleBootstrap(userId: string, role: Role): Promise<Profile | null> {
    const rows = await this.db.update<Profile>("profiles", { id: userId }, { role, updated_at: nowIso() });
    return rows[0] ?? null;
  }

  /** Cross-entity search: people, public achievements and public figures. */
  async searchAll(query: string, viewerId: string | null) {
    const q = query.trim().toLowerCase().slice(0, 60);
    if (q.length < 2) return { people: [], achievements: [], figures: [] };
    const [people, figures, candidates] = await Promise.all([
      this.listDiscoverProfiles({ viewerId, search: q, limit: 5 }),
      this.listPublicFigures().then((list) =>
        list.filter((f) => f.full_name.toLowerCase().includes(q) || f.headline.toLowerCase().includes(q)).slice(0, 5),
      ),
      this.db.select<Achievement>("achievements", {
        where: { status: "approved", visibility: "public" },
        orderBy: "created_at",
        ascending: false,
        limit: 300,
      }),
    ]);
    const matched = candidates
      .filter((a) => a.title.toLowerCase().includes(q) || a.description.toLowerCase().includes(q))
      .slice(0, 8);
    const achievements = await this.buildFeedItems(matched, viewerId);
    return { people, achievements, figures };
  }
}

export { SIGNUP_BONUS_TYPES };
