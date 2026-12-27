import { api, ok } from "@/lib/api";
import { getStore } from "@/lib/data";
import { usernameSchema } from "@/lib/validation";

export const GET = api(async (req) => {
  const url = new URL(req.url);
  const raw = (url.searchParams.get("u") ?? "").toLowerCase();
  const parsed = usernameSchema.safeParse(raw);
  if (!parsed.success) {
    return ok({ available: false, reason: parsed.error.issues[0]?.message ?? "Invalid username." });
  }
  const store = await getStore();
  const available = await store.usernameAvailable(parsed.data);
  return ok({ available, reason: available ? null : "That username is already taken." });
});
