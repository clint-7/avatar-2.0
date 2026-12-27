import { api, ok } from "@/lib/api";
import { requireOnboarded } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { badRequest, conflict, forbidden, notFound } from "@/lib/errors";
import { EVIDENCE_MAX_BYTES, buildStoragePath, validateEvidenceFile } from "@/lib/evidence";
import { sha256Hex } from "@/lib/fingerprint";
import { rateLimit } from "@/lib/rate-limit";
import { deleteEvidenceObject, saveEvidenceObject } from "@/lib/storage";

const MAX_FILES_PER_ACHIEVEMENT = 10;

export const POST = api<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const auth = await requireOnboarded();
  const { id } = await params;
  rateLimit(`evidence-upload:${auth.id}`, 30, 60 * 60 * 1000);

  const store = await getStore();
  const achievement = await store.getAchievement(id);
  if (!achievement) throw notFound("Achievement not found.");
  if (achievement.user_id !== auth.id) throw forbidden("You can only add evidence to your own achievements.");
  if (!["submitted", "more_evidence", "under_review"].includes(achievement.status)) {
    throw conflict("Evidence cannot be changed for an achievement in its current status.");
  }
  const existing = await store.listEvidence(id);
  if (existing.length >= MAX_FILES_PER_ACHIEVEMENT) {
    throw conflict(`You can attach at most ${MAX_FILES_PER_ACHIEVEMENT} evidence items.`);
  }

  const contentType = req.headers.get("content-type") || "";
  if (!contentType.includes("multipart/form-data")) throw badRequest("Upload evidence as form data.");
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw badRequest("Choose a file to upload.");
  if (file.size > EVIDENCE_MAX_BYTES) throw badRequest("File is larger than the 10 MB limit.");

  const bytes = new Uint8Array(await file.arrayBuffer());
  // Validate the real content, not the client-supplied type or extension.
  const check = validateEvidenceFile({ bytes, fileName: file.name, declaredMime: file.type, sizeBytes: bytes.length });
  if (!check.ok || !check.mime || !check.ext) throw badRequest(check.reason ?? "Unsupported file.");

  const storagePath = buildStoragePath(auth.id, id, check.ext);
  await saveEvidenceObject(storagePath, bytes, check.mime);

  try {
    const safeName = file.name.replace(/[^\w.\- ()]/g, "_").slice(0, 120) || `evidence.${check.ext}`;
    const saved = await store.addEvidence(id, auth.id, [
      {
        kind: "document",
        file_name: safeName,
        mime_type: check.mime,
        size_bytes: bytes.length,
        storage_path: storagePath,
        sha256: sha256Hex(bytes),
      },
    ]);
    return ok({ evidence: saved.map((e) => ({ ...e, storage_path: undefined })) }, 201);
  } catch (error) {
    await deleteEvidenceObject(storagePath);
    throw error;
  }
});
