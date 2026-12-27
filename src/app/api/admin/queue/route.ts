import { api, ok } from "@/lib/api";
import { requireReviewer } from "@/lib/auth/session";
import { getStore } from "@/lib/data";

const ALLOWED = ["submitted", "under_review", "more_evidence", "approved", "rejected"];

export const GET = api(async (req) => {
  await requireReviewer();
  const url = new URL(req.url);
  const requested = url.searchParams.get("status");
  const statuses = requested && ALLOWED.includes(requested)
    ? [requested]
    : ["submitted", "under_review", "more_evidence"];
  const store = await getStore();
  const queue = await store.getReviewQueue(statuses);
  return ok({ queue, statuses });
});
