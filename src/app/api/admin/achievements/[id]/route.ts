import { api, ok } from "@/lib/api";
import { requireReviewer } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { forbidden } from "@/lib/errors";

/** Review detail with private evidence for reviewers and admins. */
export const GET = api<{ params: Promise<{ id: string }> }>(async (_req, { params }) => {
  const auth = await requireReviewer();
  const { id } = await params;
  const store = await getStore();
  const detail = await store.getAchievementDetail(id, auth.profile);
  if (detail.achievement.user_id === auth.id) {
    throw forbidden("You cannot review your own achievement.");
  }
  return ok({ detail });
});
