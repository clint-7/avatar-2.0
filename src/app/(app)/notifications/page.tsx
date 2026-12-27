import type { Metadata } from "next";
import { NotificationsPanel } from "@/components/notifications-panel";
import { requireAuth } from "@/lib/auth/session";
import { getStore } from "@/lib/data";

export const metadata: Metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const auth = await requireAuth();
  const store = await getStore();
  const items = await store.listNotifications(auth.id, 80);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="eyebrow">Notifications</p>
        <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">What happened while you were away</h1>
      </div>
      <NotificationsPanel initialItems={items} />
    </div>
  );
}
