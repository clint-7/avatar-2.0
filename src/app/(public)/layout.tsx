import { SiteHeader } from "@/components/nav/site-header";
import { getAuth } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const auth = await getAuth();
  return (
    <div className="min-h-screen">
      <SiteHeader
        user={
          auth
            ? {
                username: auth.profile.username,
                displayName: auth.profile.display_name,
                avatarUrl: auth.profile.avatar_url,
                level: auth.profile.level,
                role: auth.profile.role,
              }
            : null
        }
      />
      <main className="container py-8 lg:py-10">{children}</main>
    </div>
  );
}
