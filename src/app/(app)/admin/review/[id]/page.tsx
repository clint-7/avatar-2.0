import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ReviewConsole } from "@/components/admin/review-console";
import { requireAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";

export const metadata: Metadata = { title: "Review achievement" };
export const dynamic = "force-dynamic";

export default async function ReviewDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  const role = auth.profile.role;
  if (role !== "admin" && role !== "reviewer") redirect("/dashboard");
  const { id } = await params;
  const store = await getStore();

  let detail;
  try {
    detail = await store.getAchievementDetail(id, auth.profile);
  } catch {
    notFound();
  }
  if (detail.achievement.user_id === auth.id) {
    return (
      <div className="surface mx-auto max-w-xl p-8 text-center">
        <h1 className="font-display text-xl font-semibold">You cannot review your own achievement</h1>
        <p className="mt-2 text-sm text-muted-foreground">Ask another reviewer or administrator to decide this submission.</p>
      </div>
    );
  }

  return <ReviewConsole detail={detail} reviewerName={auth.profile.display_name} />;
}
