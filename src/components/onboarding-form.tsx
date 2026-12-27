"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AtSign, Check, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/client";
import { slugifyUsername } from "@/lib/utils";

export function OnboardingForm({ initialName }: { initialName: string }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState(initialName);
  const [bio, setBio] = useState("");
  const [country, setCountry] = useState("");
  const [region, setRegion] = useState("");
  const [check, setCheck] = useState<{ available: boolean; reason: string | null } | null>(null);
  const [checking, setChecking] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function checkUsername(value: string) {
    const v = value.toLowerCase();
    setUsername(v);
    if (v.length < 3) {
      setCheck(null);
      return;
    }
    setChecking(true);
    try {
      const res = await apiFetch<{ available: boolean; reason: string | null }>(`/api/users/check-username?u=${encodeURIComponent(v)}`);
      setCheck(res);
    } catch {
      setCheck(null);
    } finally {
      setChecking(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      await apiFetch("/api/onboarding", {
        json: {
          username,
          display_name: displayName,
          bio,
          country: country || undefined,
          region: region || undefined,
        },
      });
      toast.success("Welcome to Ascend. You start at level 1 with 0 XP.");
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete onboarding.");
      setPending(false);
    }
  }

  return (
    <Card className="mx-auto w-full max-w-xl">
      <CardHeader>
        <span className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-violetx-500/15 text-violetx-300">
          <Sparkles className="h-5 w-5" />
        </span>
        <CardTitle className="text-2xl">Set up your achiever profile</CardTitle>
        <CardDescription>This is your public identity. You can change it later in settings.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor="username">Username</Label>
            <div className="relative">
              <AtSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="username"
                required
                value={username}
                onChange={(e) => void checkUsername(slugifyUsername(e.target.value))}
                placeholder="your_handle"
                className="pl-9"
                minLength={3}
                maxLength={24}
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              Your profile will live at{" "}
              <span className="text-violetx-200">@{username || "your_handle"}</span>. Use lowercase letters, numbers and underscores.
            </p>
            {username.length >= 3 ? (
              <p className="flex items-center gap-1.5 text-xs">
                {checking ? (
                  <span className="inline-flex items-center gap-1 text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" /> Checking…</span>
                ) : check?.available ? (
                  <span className="inline-flex items-center gap-1 text-emerald-300"><Check className="h-3 w-3" /> Available</span>
                ) : check?.reason ? (
                  <span className="text-rose-300">{check.reason}</span>
                ) : null}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="displayName">Display name</Label>
            <Input id="displayName" required value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={60} placeholder="Your name" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bio">Short bio (optional)</Label>
            <Textarea id="bio" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={400} placeholder="What are you building or working toward?" />
            <p className="text-right text-[11px] text-muted-foreground">{bio.length}/400</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="country">Country (optional)</Label>
              <Input id="country" value={country} onChange={(e) => setCountry(e.target.value)} maxLength={60} placeholder="e.g. India" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="region">State / region (optional)</Label>
              <Input id="region" value={region} onChange={(e) => setRegion(e.target.value)} maxLength={60} placeholder="e.g. Assam" />
            </div>
          </div>
          <p className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 text-xs text-muted-foreground">
            Country and region appear on leaderboards and your profile. You can hide them at any time in Settings → Privacy.
          </p>

          {error ? <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{error}</p> : null}
          <Button type="submit" className="w-full" disabled={pending || (check !== null && !check.available)}>
            {pending ? <Loader2 className="animate-spin" /> : <Sparkles />} Enter Ascend
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
