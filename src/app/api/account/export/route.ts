import { api } from "@/lib/api";
import { requireAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { rateLimit } from "@/lib/rate-limit";

export const GET = api(async () => {
  const auth = await requireAuth();
  rateLimit(`export:${auth.id}`, 3, 24 * 60 * 60 * 1000);
  const store = await getStore();
  const data = await store.exportUserData(auth.id);
  await store.addAuditLog(auth.id, "account.exported", "profile", auth.id, {});
  return new Response(JSON.stringify(data, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="ascend-export-${auth.profile.username}.json"`,
      "Cache-Control": "no-store",
    },
  });
});
