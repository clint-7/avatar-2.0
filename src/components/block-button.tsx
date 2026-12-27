"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/client";

export function BlockButton({ userId, initialBlocked }: { userId: string; initialBlocked: boolean }) {
  const router = useRouter();
  const [blocked, setBlocked] = useState(initialBlocked);
  const [pending, setPending] = useState(false);

  async function toggle() {
    setPending(true);
    const next = !blocked;
    try {
      await apiFetch("/api/block", { json: { userId, action: next ? "block" : "unblock" } });
      setBlocked(next);
      toast.success(next ? "User blocked. Their content is hidden from you." : "User unblocked.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update block state.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Button type="button" variant="ghost" size="sm" onClick={() => void toggle()} disabled={pending} className={blocked ? "text-rose-300" : "text-muted-foreground"}>
      {blocked ? <ShieldOff /> : <Ban />} {blocked ? "Unblock" : "Block"}
    </Button>
  );
}
