"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import type { Notification } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/client";
import { timeAgo } from "@/lib/utils";

export function NotificationsPanel({ initialItems }: { initialItems: Notification[] }) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [pending, setPending] = useState(false);
  const unread = items.filter((i) => !i.read_at).length;

  async function markAll() {
    setPending(true);
    try {
      await apiFetch("/api/notifications/read", { json: {} });
      const now = new Date().toISOString();
      setItems((prev) => prev.map((i) => ({ ...i, read_at: i.read_at ?? now })));
      toast.success("All notifications marked as read.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update notifications.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{unread} unread</p>
        <Button size="sm" variant="secondary" onClick={() => void markAll()} disabled={pending || unread === 0}>
          <CheckCheck /> Mark all as read
        </Button>
      </div>
      {items.length === 0 ? (
        <div className="surface flex flex-col items-center gap-2 px-6 py-12 text-center">
          <Bell className="h-6 w-6 text-violetx-300" />
          <p className="text-sm font-medium">No notifications yet</p>
          <p className="text-xs text-muted-foreground">Review decisions, reactions, comments and follows appear here.</p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {items.map((n) => (
            <li key={n.id} className={`surface p-4 ${n.read_at ? "opacity-75" : "border-violetx-500/25"}`}>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className={`text-sm ${n.read_at ? "text-muted-foreground" : "font-semibold text-foreground"}`}>{n.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{n.body}</p>
                  <p className="mt-1.5 text-[11px] text-muted-foreground/70">{timeAgo(n.created_at)}</p>
                </div>
                {n.link ? (
                  <Link href={n.link} className="shrink-0 text-xs text-violetx-300 hover:underline">
                    Open →
                  </Link>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
