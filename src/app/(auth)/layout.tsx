import Link from "next/link";
import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col">
      <div className="pointer-events-none absolute inset-0 grid-lines opacity-40 [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_70%)]" />
      <div className="pointer-events-none absolute -top-32 left-1/2 h-[420px] w-[700px] -translate-x-1/2 rounded-full bg-violetx-600/20 blur-[120px]" />
      <header className="relative z-10 container flex h-16 items-center justify-between">
        <Logo />
        <Link href="/" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
          ← Back to home
        </Link>
      </header>
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">{children}</div>
      </main>
      <footer className="relative z-10 py-6 text-center text-xs text-muted-foreground/70">
        Private evidence · Human-reviewed XP · No purchased points
      </footer>
    </div>
  );
}
