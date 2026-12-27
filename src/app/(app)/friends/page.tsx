import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Users } from "lucide-react";
import { AchievementCard } from "@/components/achievement-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import Link from "next/link";
import { requireAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";

export const metadata: Metadata = { title: "Following feed" };
export const dynamic = "force-dynamic";

export default async function FollowingFeedPage() {
  const auth = await requireAuth();
  if (!auth.profile.onboarded) redirect("/onboarding");
  const store = await getStore();
  const items = await store.listPublicFeed({ viewerId: auth.id, followingOnly: true, limit: 30 });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="eyebrow">Following feed</p>
        <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">Progress from people you follow</h1>
        <p className="mt-1 text-sm text-muted-foreground">Approved achievements from accounts you follow, plus your own.</p>
      </div>
      {items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <Users className="h-6 w-6 text-violetx-300" />
            <p className="text-sm font-medium">Your following feed is empty</p>
            <p className="max-w-sm text-xs text-muted-foreground">Follow achievers from Discover to see their approved accomplishments here.</p>
            <Button asChild size="sm">
              <Link href="/discover">Discover people</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <AchievementCard key={item.achievement.id} item={item} signedIn viewerId={auth.id} />
          ))}
        </div>
      )}
    </div>
  );
}
