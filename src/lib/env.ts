export function supabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

export function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
}

export function sessionSecret(): string {
  return process.env.APP_SESSION_SECRET || "ascend-local-dev-secret-change-me";
}

export function googleOAuthEnabled(): boolean {
  return supabaseConfigured();
}

export function aiConfig() {
  const apiKey = process.env.AI_API_KEY || "";
  const baseUrl = (process.env.AI_API_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.AI_MODEL || "gpt-4o-mini";
  return { enabled: Boolean(apiKey), apiKey, baseUrl, model };
}

export function evidenceBucket(): string {
  return process.env.SUPABASE_EVIDENCE_BUCKET || "achievement-evidence";
}

export function avatarBucket(): string {
  return process.env.SUPABASE_AVATAR_BUCKET || "avatars";
}

export function localSeedEnabled(): boolean {
  return (process.env.ASCEND_LOCAL_SEED || "true").toLowerCase() !== "false";
}

export function adminEmails(): string[] {
  return (process.env.ASCEND_ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}
