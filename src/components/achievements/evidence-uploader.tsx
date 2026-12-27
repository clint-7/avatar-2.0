"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileText, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/client";

export function EvidenceUploader({ achievementId, remaining }: { achievementId: string; remaining: number }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(0);

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (files.length === 0 || pending) return;
    setPending(true);
    let ok = 0;
    for (const f of files) {
      const form = new FormData();
      form.append("file", f);
      try {
        await apiFetch(`/api/achievements/${achievementId}/evidence`, { form });
        ok += 1;
      } catch (error) {
        toast.error(`${f.name}: ${error instanceof Error ? error.message : "upload failed"}`);
      }
    }
    setDone((d) => d + ok);
    if (ok > 0) toast.success(`${ok} file(s) uploaded privately. The achievement is back in the review queue.`);
    setFiles([]);
    setPending(false);
    if (fileRef.current) fileRef.current.value = "";
    router.refresh();
  }

  return (
    <form onSubmit={upload} className="space-y-4">
      <input
        ref={fileRef}
        type="file"
        multiple
        accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const list = Array.from(e.target.files ?? []);
          const valid: File[] = [];
          for (const f of list) {
            if (f.size > 10 * 1024 * 1024) {
              toast.error(`${f.name} is larger than 10 MB.`);
              continue;
            }
            if (!["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(f.type)) {
              toast.error(`${f.name}: only PDF, JPG, PNG and WebP are accepted.`);
              continue;
            }
            valid.push(f);
          }
          setFiles(valid.slice(0, remaining));
        }}
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/[0.12] bg-white/[0.02] px-4 py-8 text-center transition-colors hover:border-violetx-500/40"
        disabled={remaining <= 0}
      >
        <Upload className="h-5 w-5 text-violetx-300" />
        <span className="text-sm font-medium">{remaining > 0 ? "Choose documents (PDF, JPG, PNG, WebP, max 10 MB)" : "Evidence limit reached"}</span>
        <span className="text-xs text-muted-foreground">Up to {remaining} more file(s) can be attached.</span>
      </button>
      {files.length > 0 ? (
        <ul className="space-y-2">
          {files.map((f) => (
            <li key={f.name} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5 text-sm">
              <FileText className="h-4 w-4 text-violetx-300" /> <span className="min-w-0 flex-1 truncate">{f.name}</span>
              <span className="text-xs text-muted-foreground">{(f.size / 1024 / 1024).toFixed(2)} MB</span>
            </li>
          ))}
        </ul>
      ) : null}
      {done > 0 && files.length === 0 ? (
        <p className="flex items-center gap-1.5 text-xs text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" /> {done} file(s) uploaded in this session.
        </p>
      ) : null}
      <Button type="submit" disabled={files.length === 0 || pending}>
        {pending ? <Loader2 className="animate-spin" /> : <Upload />} Upload evidence
      </Button>
    </form>
  );
}
