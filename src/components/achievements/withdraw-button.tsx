"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { apiFetch } from "@/lib/client";

export function WithdrawButton({ achievementId }: { achievementId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  async function withdraw() {
    setPending(true);
    try {
      await apiFetch(`/api/achievements/${achievementId}/withdraw`, { method: "POST" });
      toast.success("Achievement withdrawn.");
      setOpen(false);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not withdraw the achievement.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-muted-foreground">
          <Undo2 /> Withdraw
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Withdraw this achievement?</DialogTitle>
          <DialogDescription>
            It will leave the review queue and will not earn XP. You can submit it again later with a new completion date, title or type if needed.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Keep it
          </Button>
          <Button variant="destructive" onClick={() => void withdraw()} disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : <Undo2 />} Withdraw
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
