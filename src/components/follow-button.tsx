"use client";

import { useState } from "react";
import { UserCheck, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/client";

export function FollowButton({
  userId,
  initialFollowing,
  size = "default",
  className,
}: {
  userId: string;
  initialFollowing: boolean;
  size?: "sm" | "default" | "lg";
  className?: string;
}) {
  const [following, setFollowing] = useState(initialFollowing);
  const [pending, setPending] = useState(false);

  async function toggle() {
    if (pending) return;
    setPending(true);
    const next = !following;
    setFollowing(next);
    try {
      await apiFetch("/api/follow", { json: { userId, action: next ? "follow" : "unfollow" } });
    } catch (error) {
      setFollowing(!next);
      const message = error instanceof Error ? error.message : "Could not update follow.";
      if (/signed in/i.test(message)) {
        window.location.href = "/login";
        return;
      }
      toast.error(message);
    } finally {
      setPending(false);
    }
  }

  return (
    <Button
      type="button"
      onClick={() => void toggle()}
      disabled={pending}
      size={size}
      variant={following ? "secondary" : "default"}
      className={className}
    >
      {following ? <UserCheck /> : <UserPlus />}
      {following ? "Following" : "Follow"}
    </Button>
  );
}
