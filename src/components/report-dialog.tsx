"use client";

import { useState } from "react";
import { Flag, Loader2 } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { SelectInput } from "@/components/ui/select-input";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/client";

const REASONS = [
  { value: "spam", label: "Spam" },
  { value: "harassment", label: "Harassment" },
  { value: "fraud", label: "Fraud or scam" },
  { value: "fake_evidence", label: "Fake evidence" },
  { value: "impersonation", label: "Impersonation" },
  { value: "inappropriate", label: "Inappropriate content" },
  { value: "other", label: "Other" },
];

export function ReportDialog({
  targetType,
  targetId,
  label = "Report",
  compact = false,
}: {
  targetType: "achievement" | "comment" | "profile" | "user";
  targetId: string;
  label?: string;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("fake_evidence");
  const [details, setDetails] = useState("");
  const [pending, setPending] = useState(false);

  async function submit() {
    setPending(true);
    try {
      await apiFetch("/api/reports", { json: { target_type: targetType, target_id: targetId, reason, details } });
      toast.success("Report sent. A moderator will review it.");
      setOpen(false);
      setDetails("");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not send the report.";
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
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className={
            compact
              ? "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-300"
              : "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-300"
          }
        >
          <Flag className="h-3.5 w-3.5" /> {label}
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Report {targetType === "comment" ? "comment" : targetType === "achievement" ? "achievement" : "profile"}</DialogTitle>
          <DialogDescription>
            Reports go to the moderation team. False reports can be removed, and repeated abuse may be limited.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="report-reason">Reason</Label>
            <SelectInput id="report-reason" value={reason} onChange={(e) => setReason(e.target.value)}>
              {REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </SelectInput>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="report-details">Details (optional)</Label>
            <Textarea id="report-details" value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} placeholder="What should the moderator know?" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={() => void submit()} disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : <Flag />} Send report
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
