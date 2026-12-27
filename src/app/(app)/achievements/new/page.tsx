import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AchievementForm } from "@/components/achievements/achievement-form";
import { requireAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";

export const metadata: Metadata = { title: "Submit achievement" };
export const dynamic = "force-dynamic";

export default async function NewAchievementPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const auth = await requireAuth();
  if (!auth.profile.onboarded) redirect("/onboarding");
  const params = await searchParams;
  const store = await getStore();
  const catalog = await store.getCatalog();

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow">New achievement</p>
        <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">Document a real accomplishment</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Give reviewers clear details and supporting evidence. Submissions go through an AI-assisted pre-assessment, then a human
          decision. Only approved achievements earn XP.
        </p>
      </div>
      <AchievementForm categories={catalog.categories} types={catalog.types} skills={catalog.skills} presetTypeId={params.type} />
    </div>
  );
}
