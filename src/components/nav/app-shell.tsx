"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Bell,
  Compass,
  Crown,
  Gauge,
  Home,
  LayoutGrid,
  ListChecks,
  LogOut,
  Menu,
  PlusCircle,
  Settings,
  Shield,
  Sparkles,
  Star,
  Trophy,
  User,
  X,
  Network,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { GlobalSearch } from "@/components/nav/global-search";
import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/client";
import { cn } from "@/lib/utils";

export interface ShellUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  level: number;
  role: string;
  unread: number;
}

const MAIN = [
  { href: "/dashboard", label: "Dashboard", icon: Gauge },
  { href: "/achievements/new", label: "Submit achievement", icon: PlusCircle },
  { href: "/achievements", label: "My achievements", icon: ListChecks },
  { href: "/skills", label: "Skill tree", icon: Network },
  { href: "/missions", label: "Missions", icon: Trophy },
];

const EXPLORE = [
  { href: "/leaderboard", label: "Leaderboard", icon: Crown },
  { href: "/discover", label: "Discover people", icon: Compass },
  { href: "/famous", label: "Famous people", icon: Star },
];

const ACCOUNT = [
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/settings", label: "Settings", icon: Settings },
];

function NavLink({ href, label, icon: IconComp, active, badge }: { href: string; label: string; icon: typeof Home; active: boolean; badge?: number }) {
  return (
    <Link
      href={href}
      className={cn(
        "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all",
        active
          ? "bg-gradient-to-r from-violetx-600/25 to-violetx-600/5 text-white shadow-[inset_0_0_0_1px_rgba(139,92,246,0.25)]"
          : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground",
      )}
    >
      <IconComp className={cn("h-4 w-4", active ? "text-violetx-300" : "text-muted-foreground group-hover:text-violetx-300")} />
      <span className="flex-1">{label}</span>
      {badge ? (
        <span className="rounded-full bg-violetx-500/25 px-1.5 py-0.5 text-[10px] font-semibold text-violetx-200">{badge}</span>
      ) : null}
    </Link>
  );
}

export function AppShell({ user, children }: { user: ShellUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => (href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
  const isStaff = ["admin", "reviewer", "moderator"].includes(user.role);

  const sidebar = (
    <div className="flex h-full flex-col gap-6 p-5">
      <div className="flex items-center justify-between">
        <Logo href="/dashboard" />
        <button className="rounded-lg p-1.5 text-muted-foreground hover:bg-white/[0.06] lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
          <X className="h-5 w-5" />
        </button>
      </div>

      <Link
        href={`/@${user.username}`}
        onClick={() => setOpen(false)}
        className="surface surface-hover flex items-center gap-3 p-3"
      >
        <UserAvatar name={user.displayName} src={user.avatarUrl} className="h-11 w-11" />
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{user.displayName}</div>
          <div className="truncate text-xs text-muted-foreground">@{user.username}</div>
        </div>
        <span className="ml-auto flex h-8 min-w-8 items-center justify-center rounded-lg bg-violetx-600/25 px-2 text-xs font-bold text-violetx-200" title="Current level">
          {user.level}
        </span>
      </Link>

      <nav className="flex flex-1 flex-col gap-6 overflow-y-auto">
        <div className="space-y-1">
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">Progress</p>
          {MAIN.map((l) => (
            <div key={l.href} onClick={() => setOpen(false)}>
              <NavLink {...l} active={isActive(l.href)} />
            </div>
          ))}
        </div>
        <div className="space-y-1">
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">Explore</p>
          {EXPLORE.map((l) => (
            <div key={l.href} onClick={() => setOpen(false)}>
              <NavLink {...l} active={isActive(l.href)} />
            </div>
          ))}
        </div>
        <div className="space-y-1">
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">Account</p>
          {ACCOUNT.map((l) => (
            <div key={l.href} onClick={() => setOpen(false)}>
              <NavLink {...l} active={isActive(l.href)} badge={l.href === "/notifications" && user.unread > 0 ? user.unread : undefined} />
            </div>
          ))}
          {isStaff ? (
            <div onClick={() => setOpen(false)}>
              <NavLink href="/admin" label="Admin" icon={Shield} active={isActive("/admin")} />
            </div>
          ) : null}
        </div>
      </nav>

      <Button
        variant="ghost"
        className="justify-start text-muted-foreground"
        onClick={async () => {
          await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => null);
          window.location.href = "/";
        }}
      >
        <LogOut /> Sign out
      </Button>
    </div>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[272px_1fr]">
      <aside className="sticky top-0 hidden h-screen border-r border-white/[0.05] bg-surface-900/40 backdrop-blur-xl lg:block">{sidebar}</aside>

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-0 h-full w-[290px] border-r border-white/[0.06] bg-surface-900">{sidebar}</div>
        </div>
      ) : null}

      <div className="flex min-h-screen min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-white/[0.05] bg-background/75 px-4 backdrop-blur-xl sm:px-6">
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] lg:hidden"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex-1 max-w-xl">
            <GlobalSearch />
          </div>
          <Button asChild variant="ghost" size="icon" className="relative" aria-label="Notifications">
            <Link href="/notifications">
              <Bell className="h-[18px] w-[18px]" />
              {user.unread > 0 ? (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-violetx-400 ring-2 ring-background" />
              ) : null}
            </Link>
          </Button>
          <Button asChild size="sm" className="hidden sm:inline-flex">
            <Link href="/achievements/new">
              <Sparkles /> New achievement
            </Link>
          </Button>
        </header>
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
        <footer className="border-t border-white/[0.04] px-6 py-5 text-center text-xs text-muted-foreground/70">
          Project Ascend · Your life is your game. Approved achievements earn XP.
        </footer>
      </div>
    </div>
  );
}

export { LayoutGrid, User };
