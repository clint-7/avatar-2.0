import { api, ok } from "@/lib/api";
import { logout } from "@/lib/auth/service";

export const POST = api(async () => {
  await logout();
  return ok({ ok: true });
});
