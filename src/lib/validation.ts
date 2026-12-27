import { z } from "zod";
import { usernameRuleMessage } from "./usernames";

const unsafe = /[\u0000-\u001f\u007f]/;

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(5)
  .max(254)
  .email("Enter a valid email address.");

export const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters.")
  .max(200, "Password is too long.")
  .refine((v) => /[a-zA-Z]/.test(v) && /\d/.test(v), "Use at least one letter and one number.");

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Username must be at least 3 characters.")
  .max(24, "Username must be at most 24 characters.")
  .regex(/^[a-z0-9_]+$/, "Use only lowercase letters, numbers and underscores.")
  .refine((v) => !/^_|_$/.test(v), "Username cannot start or end with an underscore.")
  .refine((v) => usernameRuleMessage(v) === null, "This username is reserved or not allowed.");

export const displayNameSchema = z.string().trim().min(1, "Display name is required.").max(60);

export const bioSchema = z
  .string()
  .trim()
  .max(400, "Bio must be 400 characters or fewer.")
  .refine((v) => !unsafe.test(v), "Bio contains invalid characters.");

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((v) => !unsafe.test(v), "Contains invalid characters.");

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: displayNameSchema.optional(),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required.").max(200),
});

export const onboardingSchema = z.object({
  username: usernameSchema,
  display_name: displayNameSchema,
  bio: bioSchema.default(""),
  country: optionalText(60).optional(),
  region: optionalText(60).optional(),
});

export const profileUpdateSchema = z.object({
  display_name: displayNameSchema.optional(),
  bio: bioSchema.optional(),
  country: optionalText(60).nullable().optional(),
  region: optionalText(60).nullable().optional(),
  username: usernameSchema.optional(),
});

export const profileSettingsSchema = z.object({
  is_public: z.boolean().optional(),
  show_country: z.boolean().optional(),
  show_region: z.boolean().optional(),
  show_skills: z.boolean().optional(),
  show_achievements: z.boolean().optional(),
  allow_follows: z.boolean().optional(),
  allow_comments: z.boolean().optional(),
  email_notifications: z.boolean().optional(),
});

export const externalUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === "https:" || u.protocol === "http:";
    } catch {
      return false;
    }
  }, "Enter a valid http(s) link.");

export const achievementCreateSchema = z.object({
  title: z.string().trim().min(5, "Title must be at least 5 characters.").max(120).refine((v) => !unsafe.test(v)),
  achievement_type_id: z.string().min(1, "Choose an achievement type."),
  description: z
    .string()
    .trim()
    .min(30, "Describe what you did in at least 30 characters.")
    .max(3000, "Description is too long.")
    .refine((v) => !unsafe.test(v)),
  completed_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid completion date."),
  external_url: z.union([externalUrlSchema, z.literal("")]).optional(),
  skill_ids: z.array(z.string()).max(5, "Link at most 5 skills.").optional().default([]),
  links: z.array(externalUrlSchema).max(5, "Add at most 5 evidence links.").optional().default([]),
  // Advisory hint for the pre-assessment only; reviewers inspect real evidence.
  planned_documents: z.number().int().min(0).max(10).optional().default(0),
});

export const scoreSchema = z.number().int().min(0).max(100);

export const reviewDecisionSchema = z.object({
  decision: z.enum(["approve", "reject", "request_evidence"]),
  difficulty: scoreSchema,
  impact: scoreSchema,
  consistency: scoreSchema,
  originality: scoreSchema,
  evidence_quality: scoreSchema,
  notes: optionalText(2000).min(3, "Add a short reviewer note."),
});

export const commentSchema = z.object({
  body: z.string().trim().min(1, "Comment cannot be empty.").max(600, "Comment is too long.").refine((v) => !unsafe.test(v)),
});

export const reportSchema = z.object({
  target_type: z.enum(["achievement", "comment", "profile", "user"]),
  target_id: z.string().min(1),
  reason: z.enum(["spam", "harassment", "fraud", "fake_evidence", "impersonation", "inappropriate", "other"]),
  details: optionalText(1000).default(""),
});

export const missionCompleteSchema = z.object({
  mission_id: z.string().min(1),
  note: z.string().trim().min(20, "Describe what you did in at least 20 characters.").max(600),
  proof_url: z.union([externalUrlSchema, z.literal("")]).optional(),
});

export const xpAdjustmentSchema = z.object({
  user_id: z.string().min(1),
  amount: z.number().int().min(-50000).max(50000).refine((v) => v !== 0, "Amount must not be zero."),
  reason: z.string().trim().min(5, "Give a reason for the adjustment.").max(300),
  idempotency_key: z.string().min(8).max(100),
});

export const figureClaimSchema = z.object({
  claim_note: z
    .string()
    .trim()
    .min(30, "Explain your relationship to this person in at least 30 characters.")
    .max(1500),
  official_url: externalUrlSchema,
});

export const roleUpdateSchema = z.object({
  user_id: z.string().min(1),
  role: z.enum(["user", "reviewer", "moderator", "admin"]),
});

export const categoryTypeUpdateSchema = z.object({
  id: z.string().min(1),
  base_xp: z.number().int().min(0).max(20000),
  active: z.boolean(),
});

export const reportResolveSchema = z.object({
  status: z.enum(["resolved", "dismissed"]),
  resolution_note: optionalText(500).min(3, "Add a resolution note."),
  hide_content: z.boolean().optional().default(false),
});

export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Invalid request.";
}
