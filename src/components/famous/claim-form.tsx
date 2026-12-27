"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, Loader2 } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/client";

export function ClaimForm({ slug, name }: { slug: string; name: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [url, setUrl] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    try {
      await apiFetch(`/api/famous/${slug}/claim`, { json: { claim_note: note, official_url: url } });
      toast.success("Claim submitted. An administrator will review it.");
      setOpen(false);
      setNote("");
      setUrl("");
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not submit the claim.";
      if (/signed in/i.test(message)) {
        window.location.href = `/login?next=/famous/${slug}`;
        return;
      }
      toast.error(message);
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <BadgeCheck /> Claim this profile
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Claim the profile of {name}</DialogTitle>
          <DialogDescription>
            An administrator reviews every claim. Provide a public official link that shows your relationship to this person, plus a short
            explanation. Identity verification is a manual step; claiming does not create an endorsement.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="official_url">Official or verifiable link</Label>
            <Input id="official_url" type="url" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://official-site-or-verified-profile" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="claim_note">Relationship and verification details</Label>
            <Textarea id="claim_note" required minLength={30} maxLength={1500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Who are you, and how can the team verify this? Minimum 30 characters." />
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending || note.trim().length < 30}>
              {pending ? <Loader2 className="animate-spin" /> : <BadgeCheck />} Submit claim
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
