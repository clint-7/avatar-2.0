import { api, ok } from "@/lib/api";
import { getAuth } from "@/lib/auth/session";
import { storeMode } from "@/lib/data";
import { supabaseConfigured } from "@/lib/env";

export const GET = api(async () => {
  const auth = await getAuth();
  return ok({
    authenticated: Boolean(auth),
    mode: storeMode(),
    googleEnabled: supabaseConfigured(),
    user: auth
      ? {
          id: auth.id,
          email: auth.email,
          username: auth.profile.username,
          displayName: auth.profile.display_name,
          role: auth.profile.role,
          onboarded: auth.profile.onboarded,
          level: auth.profile.level,
          avatarUrl: auth.profile.avatar_url,
        }
      : null,
  });
});
