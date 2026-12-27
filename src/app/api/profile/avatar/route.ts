import { api, ok } from "@/lib/api";
import { requireAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { badRequest } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { saveAvatar } from "@/lib/storage";
import { validateAvatarFile } from "@/lib/evidence";

export const POST = api(async (req) => {
  const auth = await requireAuth();
  rateLimit(`avatar:${auth.id}`, 10, 60 * 60 * 1000);
  const contentType = req.headers.get("content-type") || "";
  if (!contentType.includes("multipart/form-data")) throw badRequest("Upload the avatar as form data.");
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw badRequest("Choose an image to upload.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = validateAvatarFile({ bytes, declaredMime: file.type, sizeBytes: file.size });
  if (!check.ok || !check.mime || !check.ext) throw badRequest(check.reason ?? "Invalid image.");
  const avatarUrl = await saveAvatar(auth.id, bytes, check.mime, check.ext);
  const store = await getStore();
  const profile = await store.updateProfile(auth.id, { avatar_url: avatarUrl });
  await store.addAuditLog(auth.id, "profile.avatar_updated", "profile", auth.id, {});
  return ok({ profile });
});
