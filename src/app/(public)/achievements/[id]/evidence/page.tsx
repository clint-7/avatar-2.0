import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { EvidenceUploader } from "@/components/achievements/evidence-uploader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";

export const metadata: Metadata = { title: "Add evidence" };
export const dynamic = "force-dynamic";

export default async function AddEvidencePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await getAuth();
  if (!auth) redirect(`/login?next=/achievements/${id}/evidence`);
  const store = await getStore();
  const achievement = await store.getAchievement(id);
  if (!achievement || achievement.user_id !== auth.id) notFound();
  if (!["submitted", "more_evidence", "under_review"].includes(achievement.status)) {
    return (
      <div className="mx-auto max-w-2xl">
        <Card>
          <CardHeader>
            <CardTitle>Evidence is locked</CardTitle>
            <CardDescription>
              “{achievement.title}” is {achievement.status.replace("_", " ")}. Evidence can only be added while an achievement is in review or when a reviewer asks for more.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href={`/achievements/${id}`} className="text-sm text-violetx-300 hover:underline">
              ← Back to achievement
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }
  const existing = await store.listEvidence(id);
  const remaining = Math.max(0, 10 - existing.length);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href={`/achievements/${id}`} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to achievement
      </Link>
      <div>
        <p className="eyebrow">Evidence</p>
        <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight">Add evidence for “{achievement.title}”</h1>
        <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="h-3 w-3" /> Files are stored privately and never shown publicly.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Existing evidence ({existing.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {existing.length === 0 ? (
            <p className="text-sm text-muted-foreground">No evidence attached yet.</p>
          ) : (
            existing.map((e) => (
              <a key={e.id} href={`/api/evidence/${e.id}`} target="_blank" rel="noopener noreferrer" className="block rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5 text-sm hover:border-violetx-500/30">
                {e.file_name}
              </a>
            ))
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Upload more</CardTitle>
          <CardDescription>Adding evidence moves the achievement back into the review queue.</CardDescription>
        </CardHeader>
        <CardContent>
          <EvidenceUploader achievementId={id} remaining={remaining} />
        </CardContent>
      </Card>
    </div>
  );
}
