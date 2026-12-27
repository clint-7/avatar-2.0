"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, FileText, Link2, Loader2, Plus, ShieldAlert, Upload, X } from "lucide-react";
import { toast } from "sonner";
import type { AchievementType, Category, Skill } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectInput } from "@/components/ui/select-input";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/client";
import { toDateInput } from "@/lib/utils";

const MAX_FILES = 10;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

interface CreateResult {
  achievement: { id: string; title: string; status: string };
  assessment: {
    recommendation: string;
    confidence: number;
    notes: string;
    missing_evidence: string[];
    fraud_flags: string[];
    engine: string;
    ai_assisted: boolean;
  };
}

export function AchievementForm({
  categories,
  types,
  skills,
  presetTypeId,
}: {
  categories: Category[];
  types: AchievementType[];
  skills: Skill[];
  presetTypeId?: string;
}) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [typeId, setTypeId] = useState(presetTypeId && types.some((t) => t.id === presetTypeId && t.active) ? presetTypeId : "");
  const [description, setDescription] = useState("");
  const [completedOn, setCompletedOn] = useState(toDateInput());
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [externalUrl, setExternalUrl] = useState("");
  const [links, setLinks] = useState<string[]>([""]);
  const [files, setFiles] = useState<File[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CreateResult | null>(null);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [uploadedCount, setUploadedCount] = useState(0);

  const activeTypesByCategory = useMemo(() => {
    return categories
      .map((c) => ({ category: c, items: types.filter((t) => t.category_id === c.id && t.active) }))
      .filter((g) => g.items.length > 0);
  }, [categories, types]);

  const selectedType = types.find((t) => t.id === typeId) ?? null;
  const selectedCategory = categories.find((c) => c.id === selectedType?.category_id) ?? null;

  function toggleSkill(id: string) {
    setSelectedSkills((prev) => {
      if (prev.includes(id)) return prev.filter((s) => s !== id);
      if (prev.length >= 5) {
        toast.error("Link at most 5 skills to one achievement.");
        return prev;
      }
      return [...prev, id];
    });
  }

  function addFiles(list: FileList | null) {
    if (!list) return;
    const next: File[] = [];
    for (const f of Array.from(list)) {
      if (files.length + next.length >= MAX_FILES) {
        toast.error(`You can attach at most ${MAX_FILES} files.`);
        break;
      }
      if (f.size > MAX_FILE_BYTES) {
        toast.error(`${f.name} is larger than 10 MB.`);
        continue;
      }
      if (!ALLOWED.includes(f.type)) {
        toast.error(`${f.name}: only PDF, JPG, PNG and WebP are accepted.`);
        continue;
      }
      next.push(f);
    }
    if (next.length) setFiles((prev) => [...prev, ...next]);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setError(null);
    setUploadErrors([]);
    if (!typeId) {
      setError("Choose an achievement type.");
      return;
    }
    setPending(true);
    try {
      const cleanLinks = links.map((l) => l.trim()).filter(Boolean);
      const res = await apiFetch<CreateResult>("/api/achievements", {
        json: {
          title,
          achievement_type_id: typeId,
          description,
          completed_on: completedOn,
          external_url: externalUrl.trim(),
          skill_ids: selectedSkills,
          links: cleanLinks,
          planned_documents: files.length,
        },
      });

      const errs: string[] = [];
      let uploaded = 0;
      for (const f of files) {
        const form = new FormData();
        form.append("file", f);
        try {
          await apiFetch(`/api/achievements/${res.achievement.id}/evidence`, { form });
          uploaded += 1;
        } catch (err) {
          errs.push(`${f.name}: ${err instanceof Error ? err.message : "upload failed"}`);
        }
      }
      setUploadedCount(uploaded);
      setUploadErrors(errs);
      setResult(res);
      toast.success("Achievement submitted. A reviewer will check it.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit the achievement.");
    } finally {
      setPending(false);
    }
  }

  if (result) {
    const a = result.assessment;
    const recLabel =
      a.recommendation === "recommend"
        ? "Looks solid for review"
        : a.recommendation === "request_evidence"
          ? "More evidence is recommended"
          : "A reviewer should look closely";
    return (
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-2xl space-y-5">
        <Card className="text-center">
          <CardContent className="pt-8">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-300">
              <CheckCircle2 className="h-7 w-7" />
            </span>
            <h2 className="mt-4 font-display text-2xl font-bold">Submitted for review</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              “{result.achievement.title}” is now {result.achievement.status === "under_review" ? "under review" : "waiting for triage"}. XP is
              awarded only after a human reviewer approves it.
            </p>
            {files.length > 0 ? (
              <p className="mt-2 text-xs text-muted-foreground">
                {uploadedCount} of {files.length} evidence file(s) stored privately.
              </p>
            ) : null}
            {uploadErrors.length > 0 ? (
              <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-left text-xs text-amber-200">
                <p className="font-semibold">Some files were not uploaded:</p>
                <ul className="mt-1 list-disc pl-4">
                  {uploadErrors.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
                <p className="mt-1">You can add evidence from the achievement page while it is still in review.</p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between gap-2 text-base">
              <span>AI-assisted pre-assessment</span>
              <Badge variant="secondary">{a.engine}</Badge>
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              {a.ai_assisted ? "Generated by the configured AI provider." : "Generated by the built-in transparent rubric (no AI provider configured)."} This is a
              recommendation only. It does not authenticate documents.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant={a.recommendation === "recommend" ? "success" : a.recommendation === "request_evidence" ? "warning" : "info"}>{recLabel}</Badge>
              <span className="text-xs text-muted-foreground">Confidence: {Math.round(a.confidence * 100)}%</span>
            </div>
            {a.missing_evidence.length > 0 ? (
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.07] p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                  <AlertTriangle className="h-3.5 w-3.5" /> Suggested additions
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-amber-100/85">
                  {a.missing_evidence.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {a.fraud_flags.length > 0 ? (
              <div className="rounded-xl border border-rose-500/25 bg-rose-500/[0.07] p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-200">
                  <ShieldAlert className="h-3.5 w-3.5" /> Flags for the reviewer
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-rose-100/85">
                  {a.fraud_flags.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <p className="text-xs leading-relaxed text-muted-foreground">{a.notes}</p>
          </CardContent>
        </Card>

        <div className="flex flex-wrap gap-2">
          <Button asChild className="flex-1">
            <Link href={`/achievements/${result.achievement.id}`}>View achievement</Link>
          </Button>
          <Button asChild variant="secondary" className="flex-1">
            <Link href="/achievements">My achievements</Link>
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setResult(null);
              setTitle("");
              setDescription("");
              setSelectedSkills([]);
              setExternalUrl("");
              setLinks([""]);
              setFiles([]);
              setCompletedOn(toDateInput());
            }}
          >
            Submit another
          </Button>
        </div>
      </motion.div>
    );
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">What did you accomplish?</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="title">Title</Label>
            <Input id="title" required minLength={5} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Passed AWS Solutions Architect certification" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="type">Category &amp; achievement type</Label>
              <SelectInput id="type" required value={typeId} onChange={(e) => setTypeId(e.target.value)}>
                <option value="">Choose a type…</option>
                {activeTypesByCategory.map((g) => (
                  <optgroup key={g.category.id} label={g.category.name}>
                    {g.items.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} · up to {t.base_xp} XP
                      </option>
                    ))}
                  </optgroup>
                ))}
              </SelectInput>
              {selectedType ? (
                <p className="text-[11px] text-muted-foreground">
                  Base XP: <span className="font-semibold text-violetx-200">{selectedType.base_xp}</span>. Final XP = base × assessment score ÷ 100.
                </p>
              ) : (
                <p className="text-[11px] text-muted-foreground">Pick the closest match. Reviewers may adjust the assessment scores, not the base XP.</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="completedOn">Completion date</Label>
              <Input id="completedOn" type="date" required max={toDateInput()} value={completedOn} onChange={(e) => setCompletedOn(e.target.value)} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              required
              minLength={30}
              maxLength={3000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-[140px]"
              placeholder="Explain what you did, how long it took, what changed and how it can be verified. Specific numbers and outcomes help reviewers."
            />
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>Minimum 30 characters.</span>
              <span>{description.length}/3000</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="externalUrl">Main proof link (optional)</Label>
            <Input id="externalUrl" type="url" value={externalUrl} onChange={(e) => setExternalUrl(e.target.value)} placeholder="https://…" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Related skills</CardTitle>
          <p className="text-xs text-muted-foreground">Approved achievements add XP to each linked skill. Choose up to 5.</p>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {skills.map((s) => {
              const active = selectedSkills.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggleSkill(s.id)}
                  className={`rounded-xl border px-3 py-1.5 text-xs transition-colors ${
                    active ? "border-violetx-500/50 bg-violetx-500/20 text-violetx-100" : "border-white/[0.08] bg-white/[0.02] text-muted-foreground hover:border-violetx-500/30 hover:text-foreground"
                  }`}
                >
                  {s.name}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Evidence</CardTitle>
          <p className="text-xs text-muted-foreground">
            Documents are stored in a private bucket. Only you and reviewers can open them. Accepted: PDF, JPG, PNG, WebP up to 10 MB each.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <input
              ref={fileInput}
              type="file"
              multiple
              accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                addFiles(e.target.files);
                if (fileInput.current) fileInput.current.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/[0.12] bg-white/[0.02] px-4 py-7 text-center transition-colors hover:border-violetx-500/40 hover:bg-violetx-500/[0.04]"
            >
              <Upload className="h-5 w-5 text-violetx-300" />
              <span className="text-sm font-medium">Add evidence documents</span>
              <span className="text-xs text-muted-foreground">Click to choose files. Values are validated on the server.</span>
            </button>
            {files.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {files.map((f, i) => (
                  <li key={`${f.name}-${i}`} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5">
                    <FileText className="h-4 w-4 shrink-0 text-violetx-300" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{f.name}</p>
                      <p className="text-[11px] text-muted-foreground">{(f.size / 1024 / 1024).toFixed(2)} MB</p>
                    </div>
                    <button type="button" onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))} className="rounded-lg p-1 text-muted-foreground hover:bg-white/[0.06] hover:text-foreground" aria-label={`Remove ${f.name}`}>
                      <X className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label>Evidence links (optional)</Label>
            {links.map((link, i) => (
              <div key={i} className="flex gap-2">
                <div className="relative flex-1">
                  <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="url"
                    value={link}
                    onChange={(e) => setLinks((prev) => prev.map((l, idx) => (idx === i ? e.target.value : l)))}
                    placeholder="https://link-to-public-proof"
                    className="pl-9"
                  />
                </div>
                {links.length > 1 ? (
                  <Button type="button" variant="ghost" size="icon" onClick={() => setLinks((prev) => prev.filter((_, idx) => idx !== i))} aria-label="Remove link">
                    <X />
                  </Button>
                ) : null}
              </div>
            ))}
            {links.length < 5 ? (
              <Button type="button" variant="ghost" size="sm" onClick={() => setLinks((prev) => [...prev, ""])}>
                <Plus /> Add another link
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {error ? <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200">{error}</p> : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {selectedCategory ? `${selectedCategory.name} · ` : ""}
          Submissions are reviewed by a person before any XP is awarded.
        </p>
        <div className="flex gap-2">
          <Button asChild variant="ghost" type="button">
            <Link href="/achievements">Cancel</Link>
          </Button>
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : <Upload />} {pending ? "Submitting…" : "Submit for review"}
          </Button>
        </div>
      </div>
    </form>
  );
}
