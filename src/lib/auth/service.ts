import "server-only";
import { cookies } from "next/headers";
import { getLocalAdapter, getStore } from "@/lib/data";
import { newId } from "@/lib/data/adapter";
import { appUrl, supabaseConfigured } from "@/lib/env";
import { AppError, badRequest, conflict, unauthorized } from "@/lib/errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hashPassword, randomToken, verifyPassword } from "./password";
import { SESSION_COOKIE } from "./session";
import { sha256Hex } from "@/lib/fingerprint";

const SESSION_DAYS = 30;

async function createLocalSession(userId: string) {
  const token = randomToken(32);
  const expires = new Date(Date.now() + SESSION_DAYS * 86400000);
  const adapter = getLocalAdapter();
  await adapter.insert("local_sessions", {
    id: token,
    user_id: userId,
    expires_at: expires.toISOString(),
    created_at: new Date().toISOString(),
  });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function registerWithEmail(input: { email: string; password: string; displayName?: string }): Promise<{ needsConfirmation: boolean }> {
  const email = input.email.toLowerCase();

  if (supabaseConfigured()) {
    const sb = await createSupabaseServerClient();
    const { data, error } = await sb.auth.signUp({
      email,
      password: input.password,
      options: {
        data: { display_name: input.displayName || email.split("@")[0] },
        emailRedirectTo: `${appUrl()}/auth/callback?next=/onboarding`,
      },
    });
    if (error) {
      throw new AppError(400, "signup_failed", error.message);
    }
    // A user with an empty identity list means the email is already registered.
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      throw conflict("An account with this email already exists.");
    }
    return { needsConfirmation: !data.session };
  }

  const adapter = getLocalAdapter();
  const existing = await adapter.select("local_users", { where: { email } });
  if (existing.length) throw conflict("An account with this email already exists.");

  const userId = newId();
  await adapter.insert("local_users", {
    id: userId,
    email,
    password_hash: hashPassword(input.password),
    created_at: new Date().toISOString(),
  });
  const store = await getStore();
  await store.createProfile({
    id: userId,
    display_name: input.displayName || email.split("@")[0],
  });
  await store.addAuditLog(userId, "auth.registered", "profile", userId, { mode: "local" });
  await createLocalSession(userId);
  return { needsConfirmation: false };
}

export async function loginWithEmail(input: { email: string; password: string }): Promise<void> {
  const email = input.email.toLowerCase();

  if (supabaseConfigured()) {
    const sb = await createSupabaseServerClient();
    const { error } = await sb.auth.signInWithPassword({ email, password: input.password });
    if (error) throw new AppError(401, "invalid_credentials", "Incorrect email or password.");
    return;
  }

  const adapter = getLocalAdapter();
  const users = await adapter.select<{ id: string; password_hash: string }>("local_users", { where: { email } });
  const user = users[0];
  if (!user || !verifyPassword(input.password, user.password_hash)) {
    // Generic message: do not reveal whether the email exists.
    throw new AppError(401, "invalid_credentials", "Incorrect email or password.");
  }
  await createLocalSession(user.id);
}

export async function logout(): Promise<void> {
  if (supabaseConfigured()) {
    const sb = await createSupabaseServerClient();
    await sb.auth.signOut();
    return;
  }
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    await getLocalAdapter().delete("local_sessions", { id: token });
  }
  cookieStore.delete(SESSION_COOKIE);
}

export async function requestPasswordReset(emailInput: string): Promise<{ sent: boolean; devResetUrl?: string }> {
  const email = emailInput.toLowerCase();
  if (supabaseConfigured()) {
    const sb = await createSupabaseServerClient();
    await sb.auth.resetPasswordForEmail(email, {
      redirectTo: `${appUrl()}/auth/callback?next=/reset-password`,
    });
    // Always report success to avoid account enumeration.
    return { sent: true };
  }

  const adapter = getLocalAdapter();
  const users = await adapter.select<{ id: string }>("local_users", { where: { email } });
  if (!users[0]) return { sent: true };
  const token = randomToken(24);
  await adapter.insert("local_tokens", {
    id: newId(),
    user_id: users[0].id,
    token_hash: sha256Hex(token),
    expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    used: false,
    created_at: new Date().toISOString(),
  });
  // Local mode has no email sender. The link is returned so development can continue.
  return { sent: true, devResetUrl: `${appUrl()}/reset-password?token=${token}` };
}

export async function resetPasswordWithToken(token: string, password: string): Promise<void> {
  if (supabaseConfigured()) {
    const sb = await createSupabaseServerClient();
    const { error } = await sb.auth.updateUser({ password });
    if (error) throw badRequest(error.message);
    return;
  }
  const adapter = getLocalAdapter();
  const hash = sha256Hex(token);
  const tokens = await adapter.select<{ id: string; user_id: string; expires_at: string; used: boolean }>("local_tokens", {
    where: { token_hash: hash },
  });
  const row = tokens[0];
  if (!row || row.used || new Date(row.expires_at).getTime() < Date.now()) {
    throw badRequest("This reset link is invalid or has expired.");
  }
  await adapter.update("local_users", { id: row.user_id }, { password_hash: hashPassword(password) });
  await adapter.update("local_tokens", { id: row.id }, { used: true });
  await adapter.delete("local_sessions", { user_id: row.user_id });
  const store = await getStore();
  await store.addAuditLog(row.user_id, "auth.password_reset", "profile", row.user_id, {});
}

export async function changePassword(password: string): Promise<void> {
  if (supabaseConfigured()) {
    const sb = await createSupabaseServerClient();
    const { error } = await sb.auth.updateUser({ password });
    if (error) throw badRequest(error.message);
    return;
  }
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) throw unauthorized();
  const adapter = getLocalAdapter();
  const sessions = await adapter.select<{ user_id: string }>("local_sessions", { where: { id: token } });
  if (!sessions[0]) throw unauthorized();
  await adapter.update("local_users", { id: sessions[0].user_id }, { password_hash: hashPassword(password) });
}

/** Returns the Google OAuth URL, or null when Supabase is not configured. */
export async function getOAuthUrl(): Promise<string | null> {
  if (!supabaseConfigured()) return null;
  const sb = await createSupabaseServerClient();
  const { data, error } = await sb.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${appUrl()}/auth/callback?next=/onboarding`, skipBrowserRedirect: true },
  });
  if (error || !data.url) return null;
  return data.url;
}
