import { api, ok, readJson } from "@/lib/api";
import { requireReviewer } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { forbidden } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { reviewDecisionSchema } from "@/lib/validation";

export const POST = api<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const auth = await requireReviewer();
  const { id } = await params;
  rateLimit(`review:${auth.id}`, 120, 10 * 60 * 1000);
  const body = await readJson(req, reviewDecisionSchema);
  const store = await getStore();
  const achievement = await store.getAchievement(id);
  if (!achievement) throw forbidden("Achievement not found.");
  if (achievement.user_id === auth.id) {
    throw forbidden("You cannot review or approve your own achievement.");
  }
  const result = await store.decideAchievement({
    achievementId: id,
    reviewer: { id: auth.id, role: auth.profile.role },
    decision: body.decision,
    scores: {
      difficulty: body.difficulty,
      impact: body.impact,
      consistency: body.consistency,
      originality: body.originality,
      evidence_quality: body.evidence_quality,
    },
    notes: body.notes,
  });
  return ok(result);
});
