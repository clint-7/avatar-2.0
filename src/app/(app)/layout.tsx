import { redirect } from "next/navigation";
import { AppShell } from "@/components/nav/app-shell";
import { getAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const auth = await getAuth();
  if (!auth) redirect("/login");
  if (!auth.profile.onboarded) redirect("/onboarding");

  const store = await getStore();
  const notifications = await store.listNotifications(auth.id, 30);
  const unread = notifications.filter((n) => !n.read_at).length;

  return (
    <AppShell
      user={{
        id: auth.id,
        username: auth.profile.username,
        displayName: auth.profile.display_name,
        avatarUrl: auth.profile.avatar_url,
        level: auth.profile.level,
        role: auth.profile.role,
        unread,
      }}
    >
      {children}
    </AppShell>
  );
}
