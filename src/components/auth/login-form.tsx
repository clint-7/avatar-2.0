"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, LogIn } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/client";

interface SessionInfo {
  mode: "local" | "supabase";
  googleEnabled: boolean;
  user: { onboarded: boolean } | null;
}

const DEMO_ACCOUNTS = [
  { label: "Achiever", email: "demo@ascend.demo", password: "AscendDemo#2026" },
  { label: "Reviewer", email: "reviewer@ascend.demo", password: "AscendReview#2026" },
  { label: "Admin", email: "admin@ascend.demo", password: "AscendAdmin#2026" },
];

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<SessionInfo | null>(null);

  useEffect(() => {
    apiFetch<SessionInfo>("/api/auth/session")
      .then(setSession)
      .catch(() => null);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      await apiFetch("/api/auth/login", { json: { email, password } });
      const info = await apiFetch<SessionInfo>("/api/auth/session");
      const target = next || (info.user?.onboarded ? "/dashboard" : "/onboarding");
      router.push(target);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
      setPending(false);
    }
  }

  async function google() {
    try {
      const res = await apiFetch<{ url: string | null; message?: string }>("/api/auth/oauth/google");
      if (res.url) {
        window.location.href = res.url;
      } else {
        toast.error(res.message ?? "Google sign-in is not configured.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Google sign-in is not available.");
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl">Welcome back</CardTitle>
        <CardDescription>Sign in to continue your climb.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <Button type="button" variant="secondary" className="w-full" onClick={() => void google()}>
          <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
            <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84C6.71 7.3 9.14 5.38 12 5.38Z" />
          </svg>
          Continue with Google
          {session && !session.googleEnabled ? <span className="text-[10px] text-muted-foreground">(needs Supabase)</span> : null}
        </Button>

        <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-muted-foreground">
          <span className="h-px flex-1 bg-white/[0.07]" /> or with email <span className="h-px flex-1 bg-white/[0.07]" />
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              <Link href="/forgot-password" className="text-xs text-violetx-300 hover:underline">
                Forgot password?
              </Link>
            </div>
            <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" />
          </div>
          {error ? <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{error}</p> : null}
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : <LogIn />} Sign in
          </Button>
        </form>

        {session?.mode === "local" ? (
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Local demo accounts (labeled demo data)</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {DEMO_ACCOUNTS.map((a) => (
                <button
                  key={a.email}
                  type="button"
                  onClick={() => {
                    setEmail(a.email);
                    setPassword(a.password);
                  }}
                  className="rounded-lg border border-white/[0.08] px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:border-violetx-500/40 hover:text-foreground"
                >
                  {a.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Demo password: <code className="text-violetx-200">AscendDemo#2026</code> (reviewer and admin use their own passwords shown in README).
            </p>
          </div>
        ) : null}

        <p className="text-center text-sm text-muted-foreground">
          New to Ascend?{" "}
          <Link href="/register" className="font-medium text-violetx-300 hover:underline">
            Create an account
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
