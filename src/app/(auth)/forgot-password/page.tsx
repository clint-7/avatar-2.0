"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [devUrl, setDevUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await apiFetch<{ sent: boolean; devResetUrl: string | null }>("/api/auth/forgot-password", { json: { email } });
      setSent(true);
      setDevUrl(res.devResetUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the reset email.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl">Reset your password</CardTitle>
        <CardDescription>Enter your email and we will send a reset link when email delivery is configured.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {sent ? (
          <div className="space-y-4">
            <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-sm text-emerald-200">
              If an account exists for <span className="font-medium">{email}</span>, a reset link has been created.
            </p>
            {devUrl ? (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-sm">
                <p className="font-medium text-amber-200">Local mode: no email sender is connected.</p>
                <p className="mt-1 text-xs text-amber-100/80">Use this one-time link directly (valid for 60 minutes):</p>
                <Link href={devUrl.replace(/^https?:\/\/[^/]+/, "")} className="mt-2 block break-all text-xs font-medium text-violetx-200 underline">
                  {devUrl}
                </Link>
              </div>
            ) : null}
            <Button asChild variant="secondary" className="w-full">
              <Link href="/login">Back to login</Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
            </div>
            {error ? <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{error}</p> : null}
            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" /> : <Mail />} Send reset link
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              <Link href="/login" className="text-violetx-300 hover:underline">
                Back to login
              </Link>
            </p>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
