import { api, ok } from "@/lib/api";
import { getOAuthUrl } from "@/lib/auth/service";

export const GET = api(async () => {
  const url = await getOAuthUrl();
  if (!url) {
    return ok({
      url: null,
      message: "Google sign-in turns on when Supabase Auth is configured (NEXT_PUBLIC_SUPABASE_URL and keys).",
    });
  }
  return ok({ url });
});
