import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { avatarBucket, evidenceBucket, supabaseConfigured } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { createAdminClient } from "@/lib/supabase/admin";

function dataDir(...parts: string[]): string {
  const base = path.join(process.cwd(), ".data");
  const full = path.resolve(base, ...parts);
  if (!full.startsWith(path.resolve(base))) {
    throw new AppError(400, "bad_path", "Invalid storage path.");
  }
  return full;
}

/** Store a private evidence document. Returns nothing; the path is saved in the DB. */
export async function saveEvidenceObject(storagePath: string, bytes: Uint8Array, mime: string): Promise<void> {
  if (supabaseConfigured()) {
    const sb = createAdminClient();
    const { error } = await sb.storage.from(evidenceBucket()).upload(storagePath, bytes, {
      contentType: mime,
      upsert: false,
    });
    if (error) throw new AppError(500, "storage_failed", "Could not store the evidence file.");
    return;
  }
  const full = dataDir("evidence", storagePath);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, bytes);
}

export async function readLocalEvidence(storagePath: string): Promise<Buffer | null> {
  try {
    return await fs.readFile(dataDir("evidence", storagePath));
  } catch {
    return null;
  }
}

/** Short-lived signed URL for private evidence (Supabase mode). */
export async function getEvidenceSignedUrl(storagePath: string, expiresInSeconds = 120): Promise<string | null> {
  if (!supabaseConfigured()) return null;
  const sb = createAdminClient();
  const { data, error } = await sb.storage.from(evidenceBucket()).createSignedUrl(storagePath, expiresInSeconds);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export async function deleteEvidenceObject(storagePath: string): Promise<void> {
  if (supabaseConfigured()) {
    const sb = createAdminClient();
    await sb.storage.from(evidenceBucket()).remove([storagePath]);
    return;
  }
  try {
    await fs.unlink(dataDir("evidence", storagePath));
  } catch {
    // Already gone.
  }
}

/** Avatars are public profile images. Returns a URL to store on the profile. */
export async function saveAvatar(userId: string, bytes: Uint8Array, mime: string, ext: string): Promise<string> {
  if (supabaseConfigured()) {
    const sb = createAdminClient();
    const objectPath = `${userId}/avatar.${ext}`;
    const { error } = await sb.storage.from(avatarBucket()).upload(objectPath, bytes, {
      contentType: mime,
      upsert: true,
    });
    if (error) throw new AppError(500, "storage_failed", "Could not store the avatar.");
    const { data } = sb.storage.from(avatarBucket()).getPublicUrl(objectPath);
    return `${data.publicUrl}?v=${Date.now()}`;
  }
  const full = dataDir("avatars", `${userId}.${ext}`);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, bytes);
  await fs.writeFile(dataDir("avatars", `${userId}.meta`), JSON.stringify({ mime, ext }), "utf8");
  return `/api/avatars/${userId}?v=${Date.now()}`;
}

export async function readLocalAvatar(userId: string): Promise<{ bytes: Buffer; mime: string } | null> {
  // userId must be a UUID-like string; reject anything else.
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(userId)) return null;
  try {
    const metaRaw = await fs.readFile(dataDir("avatars", `${userId}.meta`), "utf8");
    const meta = JSON.parse(metaRaw) as { mime: string; ext: string };
    const bytes = await fs.readFile(dataDir("avatars", `${userId}.${meta.ext}`));
    return { bytes, mime: meta.mime };
  } catch {
    return null;
  }
}
