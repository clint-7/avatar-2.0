import { api } from "@/lib/api";
import { requireAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { forbidden, notFound } from "@/lib/errors";
import { getEvidenceSignedUrl, readLocalEvidence } from "@/lib/storage";
import { supabaseConfigured } from "@/lib/env";

/**
 * Private evidence access. Only the owner or a reviewer/moderator/admin may
 * fetch it. Supabase mode redirects to a short-lived signed URL; local mode
 * streams the file from the private .data folder.
 */
export const GET = api<{ params: Promise<{ id: string }> }>(async (_req, { params }) => {
  const auth = await requireAuth();
  const { id } = await params;
  const store = await getStore();
  const evidence = await store.getEvidence(id);
  if (!evidence) throw notFound("Evidence not found.");

  const privileged = ["reviewer", "moderator", "admin"].includes(auth.profile.role);
  if (evidence.user_id !== auth.id && !privileged) {
    throw forbidden("You cannot access this evidence.");
  }
  if (evidence.kind === "link") {
    if (!evidence.url) throw notFound("Link not found.");
    return Response.redirect(evidence.url, 302);
  }
  if (!evidence.storage_path) throw notFound("Evidence file not found.");

  if (supabaseConfigured()) {
    const url = await getEvidenceSignedUrl(evidence.storage_path, 120);
    if (!url) throw notFound("Evidence file is unavailable.");
    return Response.redirect(url, 302);
  }

  const bytes = await readLocalEvidence(evidence.storage_path);
  if (!bytes) throw notFound("Evidence file is missing.");
  const filename = evidence.file_name.replace(/["\r\n]/g, "_");
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": evidence.mime_type || "application/octet-stream",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
