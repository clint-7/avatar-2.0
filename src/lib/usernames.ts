// Shared username rules. Used by the API validation layer and the data store.

export const USERNAME_RE = /^[a-z0-9_]{3,24}$/;

export const RESERVED_USERNAMES = [
  "admin",
  "administrator",
  "reviewer",
  "moderator",
  "support",
  "ascend",
  "root",
  "system",
  "api",
  "login",
  "register",
  "settings",
  "dashboard",
  "official",
  "staff",
] as const;

export function isReservedUsername(value: string): boolean {
  return (RESERVED_USERNAMES as readonly string[]).includes(value);
}

/** Lowercase, 3–24 chars, letters/digits/underscore, no edge underscores, not reserved. */
export function isValidUsername(value: string): boolean {
  if (!USERNAME_RE.test(value)) return false;
  if (/^_|_$/.test(value)) return false;
  return !isReservedUsername(value);
}

export function usernameRuleMessage(value: string): string | null {
  const v = value.trim().toLowerCase();
  if (v.length < 3) return "Username must be at least 3 characters.";
  if (v.length > 24) return "Username must be at most 24 characters.";
  if (!/^[a-z0-9_]+$/.test(v)) return "Use only lowercase letters, numbers and underscores.";
  if (/^_|_$/.test(v)) return "Username cannot start or end with an underscore.";
  if (isReservedUsername(v)) return "This username is reserved.";
  return null;
}
