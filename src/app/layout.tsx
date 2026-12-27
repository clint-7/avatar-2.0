import type { Metadata } from "next";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Project Ascend — Your life is your game",
    template: "%s · Project Ascend",
  },
  description:
    "Document real-world accomplishments, earn verified XP, level up, and build a trusted achievement portfolio. Your actions earn XP. Your accomplishments build your identity.",
  applicationName: "Project Ascend",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* Fonts load at runtime; system fallbacks apply if the CDN is unreachable. */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Sora:wght@500;600;700;800&display=swap"
        />
      </head>
      <body className="font-sans">
        {children}
        <Toaster
          theme="dark"
          position="top-right"
          toastOptions={{
            style: { background: "#161724", border: "1px solid rgba(139,92,246,0.3)", color: "#f5f3ff" },
          }}
        />
      </body>
    </html>
  );
}
