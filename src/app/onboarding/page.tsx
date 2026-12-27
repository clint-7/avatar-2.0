import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { OnboardingForm } from "@/components/onboarding-form";
import { getAuth } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Onboarding" };
export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const auth = await getAuth();
  if (!auth) redirect("/login?next=/onboarding");
  if (auth.profile.onboarded) redirect("/dashboard");

  return (
    <div className="relative min-h-screen">
      <div className="pointer-events-none absolute inset-0 grid-lines opacity-40 [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_70%)]" />
      <header className="relative z-10 container flex h-16 items-center justify-between">
        <Logo />
        <form action="/api/auth/logout" method="post">
          <button type="submit" className="text-sm text-muted-foreground hover:text-foreground">Sign out</button>
        </form>
      </header>
      <main className="relative z-10 container py-10 sm:py-16">
        <div className="mx-auto mb-8 max-w-xl text-center">
          <p className="eyebrow">Step 1 of 1</p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight">Welcome, {auth.profile.display_name.split(" ")[0]}</h1>
          <p className="mt-2 text-sm text-muted-foreground">Pick a username and tell people what you are working on. Every account starts at level 1 with 0 XP.</p>
        </div>
        <OnboardingForm initialName={auth.profile.display_name} />
      </main>
    </div>
  );
}
