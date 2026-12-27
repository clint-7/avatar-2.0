import { api, ok, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { notFound } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { xpAdjustmentSchema } from "@/lib/validation";

export const POST = api(async (req) => {
  const auth = await requireAdmin();
  rateLimit(`xp-adjust:${auth.id}`, 60, 10 * 60 * 1000);
  const body = await readJson(req, xpAdjustmentSchema);
  const store = await getStore();
  const target = await store.getProfileById(body.user_id);
  if (!target) throw notFound("User not found.");
  // Prefix the key so admin keys can never collide with achievement/mission keys.
  const idempotencyKey = `admin_adjust:${body.idempotency_key}`;
  const existing = await store.listXpLedger(body.user_id, 5000);
  if (existing.some((e) => e.idempotency_key === idempotencyKey)) {
    return ok({ duplicate: true, profile: target, awarded: false, leveledUp: false, newLevel: target.level });
  }
  const result = await store.awardXp({
    user_id: body.user_id,
    amount: body.amount,
    kind: "admin_adjustment",
    verified: true,
    source_id: null,
    idempotency_key: idempotencyKey,
    description: `Admin adjustment: ${body.reason}`,
    created_by: auth.id,
    skill_ids: [],
  });
  await store.addAuditLog(auth.id, "xp.admin_adjustment", "profile", body.user_id, {
    amount: body.amount,
    reason: body.reason,
    idempotency_key: idempotencyKey,
    awarded: result.awarded,
    new_level: result.newLevel,
  });
  await store.notify(body.user_id, {
    type: "xp",
    title: body.amount > 0 ? `Admin XP adjustment: +${body.amount}` : `Admin XP adjustment: ${body.amount}`,
    body: `Reason: ${body.reason}`,
    link: "/notifications",
  });
  return ok({
    duplicate: !result.awarded,
    awarded: result.awarded,
    profile: result.profile,
    leveledUp: result.leveledUp,
    newLevel: result.newLevel,
  });
});
