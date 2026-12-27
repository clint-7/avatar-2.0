import { api, ok, readJson } from "@/lib/api";
import { requireAuth, requireOnboarded } from "@/lib/auth/session";
import { assessAchievement } from "@/lib/ai";
import { getStore } from "@/lib/data";
import { achievementFingerprint } from "@/lib/fingerprint";
import { badRequest } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { achievementCreateSchema } from "@/lib/validation";

export const GET = api(async (req) => {
  const auth = await requireAuth();
  const store = await getStore();
  const url = new URL(req.url);
  const status = url.searchParams.get("status");
  const items = await store.listAchievementsByUser(auth.id, {
    status: status ? [status] : undefined,
    limit: 100,
  });
  return ok({ items });
});

export const POST = api(async (req) => {
  const auth = await requireOnboarded();
  rateLimit(`achievement-create:${auth.id}`, 10, 60 * 60 * 1000);
  const body = await readJson(req, achievementCreateSchema);
  const store = await getStore();
  const catalog = await store.getCatalog();
  const type = catalog.types.find((t) => t.id === body.achievement_type_id);
  if (!type) throw badRequest("Choose a valid achievement type.");
  const category = catalog.categories.find((c) => c.id === type.category_id);

  const today = new Date().toISOString().slice(0, 10);
  const earliest = "1950-01-01";
  if (body.completed_on > today) {
    throw badRequest("The completion date cannot be in the future.");
  }
  if (body.completed_on < earliest) {
    throw badRequest("Enter a valid completion date.");
  }

  const fingerprint = achievementFingerprint({
    userId: auth.id,
    title: body.title,
    achievementTypeId: type.id,
    completedOn: body.completed_on,
  });

  const achievement = await store.createAchievement(auth.id, {
    title: body.title,
    description: body.description,
    achievement_type_id: type.id,
    completed_on: body.completed_on,
    external_url: body.external_url || null,
    skill_ids: body.skill_ids,
    links: body.links,
    fingerprint,
  });

  const assessment = await assessAchievement({
    title: body.title,
    description: body.description,
    typeName: type.name,
    categoryName: category?.name ?? "General",
    baseXp: type.base_xp,
    completedOn: body.completed_on,
    documentCount: body.planned_documents,
    linkCount: body.links.length,
  });

  await store.addReview({
    achievement_id: achievement.id,
    reviewer_id: null,
    kind: "ai",
    decision: assessment.recommendation === "recommend" ? "recommend" : assessment.recommendation,
    difficulty: assessment.difficulty,
    impact: assessment.impact,
    consistency: assessment.consistency,
    originality: assessment.originality,
    evidence_quality: assessment.evidence_quality,
    confidence: assessment.confidence,
    notes: assessment.notes,
    missing_evidence: assessment.missing_evidence,
    fraud_flags: assessment.fraud_flags,
    engine: assessment.engine,
  });

  // Low-confidence or flagged submissions stay in "submitted" for triage.
  const nextStatus = assessment.recommendation === "comment" || assessment.confidence < 0.45 ? "submitted" : "under_review";
  const updated = await store.updateAchievementStatus(achievement.id, nextStatus);

  await store.notify(auth.id, {
    type: "achievement",
    title: "Achievement submitted",
    body: `"${achievement.title}" is now ${nextStatus === "under_review" ? "under review" : "waiting for triage"}. XP is awarded only after a reviewer approves it.`,
    link: `/achievements/${achievement.id}`,
  });

  return ok(
    {
      achievement: updated,
      assessment: {
        recommendation: assessment.recommendation,
        confidence: assessment.confidence,
        notes: assessment.notes,
        missing_evidence: assessment.missing_evidence,
        fraud_flags: assessment.fraud_flags,
        engine: assessment.engine,
        ai_assisted: assessment.engine !== "heuristic-rubric-v1",
      },
    },
    201,
  );
});
