// Upload validation for evidence documents. Validation is done on the server
// from the file bytes — the client-provided MIME type is never trusted.

export const EVIDENCE_MAX_BYTES = 10 * 1024 * 1024; // 10 MB
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024; // 2 MB

export const ALLOWED_EVIDENCE_TYPES = [
  { mime: "application/pdf", ext: "pdf" },
  { mime: "image/jpeg", ext: "jpg" },
  { mime: "image/png", ext: "png" },
  { mime: "image/webp", ext: "webp" },
] as const;

export type EvidenceMime = (typeof ALLOWED_EVIDENCE_TYPES)[number]["mime"];

export interface FileCheckResult {
  ok: boolean;
  mime: EvidenceMime | null;
  ext: string | null;
  reason?: string;
}

function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  if (bytes.length < offset + signature.length) return false;
  for (let i = 0; i < signature.length; i++) {
    if (bytes[offset + i] !== signature[i]) return false;
  }
  return true;
}

/** Detect the real file type from magic bytes. */
export function sniffMime(bytes: Uint8Array): EvidenceMime | null {
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf"; // %PDF-
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (
    startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && // RIFF
    startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8) // WEBP
  ) {
    return "image/webp";
  }
  return null;
}

export function extensionForMime(mime: string): string | null {
  const found = ALLOWED_EVIDENCE_TYPES.find((t) => t.mime === mime);
  return found ? found.ext : null;
}

export function validateEvidenceFile(input: {
  bytes: Uint8Array;
  fileName: string;
  declaredMime?: string;
  sizeBytes?: number;
}): FileCheckResult {
  const size = input.sizeBytes ?? input.bytes.length;
  if (size <= 0) return { ok: false, mime: null, ext: null, reason: "File is empty." };
  if (size > EVIDENCE_MAX_BYTES) {
    return { ok: false, mime: null, ext: null, reason: "File is larger than the 10 MB limit." };
  }
  // Reject executable / script extensions outright, even if bytes look valid.
  const lower = input.fileName.toLowerCase();
  if (/\.(exe|dll|js|mjs|sh|bat|cmd|ps1|html?|svg|zip|rar|7z|docm|xlsm|php)$/.test(lower)) {
    return { ok: false, mime: null, ext: null, reason: "This file type is not allowed." };
  }
  const sniffed = sniffMime(input.bytes);
  if (!sniffed) {
    return {
      ok: false,
      mime: null,
      ext: null,
      reason: "Unsupported or unrecognized file content. Use PDF, JPG, PNG or WebP.",
    };
  }
  // If the client declared a type, it must match the real content.
  if (input.declaredMime && input.declaredMime !== "application/octet-stream" && input.declaredMime !== sniffed) {
    return {
      ok: false,
      mime: null,
      ext: null,
      reason: "File type does not match its content.",
    };
  }
  return { ok: true, mime: sniffed, ext: extensionForMime(sniffed) };
}

export function validateAvatarFile(input: {
  bytes: Uint8Array;
  declaredMime?: string;
  sizeBytes?: number;
}): FileCheckResult {
  const size = input.sizeBytes ?? input.bytes.length;
  if (size <= 0) return { ok: false, mime: null, ext: null, reason: "File is empty." };
  if (size > AVATAR_MAX_BYTES) {
    return { ok: false, mime: null, ext: null, reason: "Avatar must be 2 MB or smaller." };
  }
  const sniffed = sniffMime(input.bytes);
  if (!sniffed || sniffed === "application/pdf") {
    return { ok: false, mime: null, ext: null, reason: "Avatar must be a JPG, PNG or WebP image." };
  }
  if (input.declaredMime && input.declaredMime !== "application/octet-stream" && input.declaredMime !== sniffed) {
    return { ok: false, mime: null, ext: null, reason: "File type does not match its content." };
  }
  return { ok: true, mime: sniffed, ext: extensionForMime(sniffed) };
}

/** Safe random storage path — never derived from user-supplied names. */
export function buildStoragePath(userId: string, achievementId: string, ext: string): string {
  const rand = crypto.randomUUID();
  return `${userId}/${achievementId}/${rand}.${ext}`;
}

export function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
