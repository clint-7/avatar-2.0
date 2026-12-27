import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { getLocalAdapter, getStore } from "@/lib/data";
import { adminEmails, supabaseConfigured } from "@/lib/env";
import { forbidden, unauthorized } from "@/lib/errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Profile, Role } from "@/lib/types";

export const SESSION_COOKIE = "ascend_session";

export interface AuthContext {
  id: string;
  email: string;
  profile: Profile;
}

export const getAuth = cache(async (): Promise<AuthContext | null> => {
  const store = await getStore();

  if (supabaseConfigured()) {
    let userId: string | null = null;
    let email = "";
    try {
      const sb = await createSupabaseServerClient();
      const { data } = await sb.auth.getUser();
      if (!data.user) return null;
      userId = data.user.id;
      email = data.user.email ?? "";
    } catch {
      return null;
    }
    let profile = await store.getProfileById(userId);
    if (!profile) {
      profile = await store.createProfile({
        id: userId,
        display_name: email.split("@")[0] || "New Achiever",
      });
    }
    return { id: userId, email, profile: await maybePromote(profile, email) };
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token || token.length < 32) return null;
  const adapter = getLocalAdapter();
  const sessions = await adapter.select<{ id: string; user_id: string; expires_at: string }>("local_sessions", {
    where: { id: token },
  });
  const session = sessions[0];
  if (!session) return null;
  if (new Date(session.expires_at).getTime() < Date.now()) {
    await adapter.delete("local_sessions", { id: token });
    return null;
  }
  const users = await adapter.select<{ id: string; email: string }>("local_users", { where: { id: session.user_id } });
  const user = users[0];
  if (!user) return null;
  const profile = await store.getProfileById(user.id);
  if (!profile) return null;
  return { id: user.id, email: user.email, profile: await maybePromote(profile, user.email) };
});

async function maybePromote(profile: Profile, email: string): Promise<Profile> {
  if (profile.role !== "user") return profile;
  if (!adminEmails().includes(email.toLowerCase())) return profile;
  const store = await getStore();
  const updated = await store.setRoleBootstrap(profile.id, "admin");
  return updated ?? profile;
}

export async function requireAuth(): Promise<AuthContext> {
  const auth = await getAuth();
  if (!auth) throw unauthorized();
  return auth;
}

export async function requireOnboarded(): Promise<AuthContext> {
  const auth = await requireAuth();
  if (!auth.profile.onboarded) {
    throw forbidden("Complete onboarding before using this feature.");
  }
  return auth;
}

export function hasRole(role: Role, allowed: Role[]): boolean {
  return allowed.includes(role);
}

export async function requireRole(...roles: Role[]): Promise<AuthContext> {
  const auth = await requireAuth();
  if (!roles.includes(auth.profile.role)) {
    throw forbidden("Your account does not have permission for this action.");
  }
  return auth;
}

export const requireAdmin = () => requireRole("admin");
export const requireReviewer = () => requireRole("reviewer", "admin");
export const requireModerator = () => requireRole("moderator", "admin");
