import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5", className)}>
      <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violetx-500 to-indigo-600 shadow-[0_0_24px_-4px_rgba(139,92,246,0.8)]">
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 20V10" />
          <path d="M6 20V4" />
          <path d="M18 20v-6" />
          <path d="m3 9 5-5 4 4 6-6" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-display text-[17px] font-bold tracking-tight text-white">Ascend</span>
        <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.22em] text-violetx-300/70">Your life is your game</span>
      </span>
    </Link>
  );
}
