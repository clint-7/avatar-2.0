import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SettingsPanel } from "@/components/settings/settings-panel";
import { requireAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const auth = await requireAuth();
  if (!auth.profile.onboarded) redirect("/onboarding");
  const store = await getStore();
  const [profile, settings, ledger] = await Promise.all([
    store.getProfileById(auth.id),
    store.getProfileSettings(auth.id),
    store.listXpLedger(auth.id, 200),
  ]);
  if (!profile) redirect("/login");

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <p className="eyebrow">Settings</p>
        <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">Profile, privacy and account</h1>
      </div>
      <SettingsPanel profile={profile} settings={settings} ledger={ledger} mode={store.mode} />
    </div>
  );
}
