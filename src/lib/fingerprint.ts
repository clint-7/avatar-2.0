import { createHash } from "node:crypto";

/** Stable duplicate-detection fingerprint for an achievement. */
export function achievementFingerprint(input: {
  userId: string;
  title: string;
  achievementTypeId: string;
  completedOn: string;
}): string {
  const normalizedTitle = input.title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const raw = `${input.userId}|${normalizedTitle}|${input.achievementTypeId}|${input.completedOn}`;
  return createHash("sha256").update(raw).digest("hex");
}

export function sha256Hex(data: Uint8Array | string): string {
  return createHash("sha256").update(data).digest("hex");
}
