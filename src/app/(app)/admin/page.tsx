import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { requireAuth } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const auth = await requireAuth();
  if (!auth.profile.onboarded) redirect("/onboarding");
  const role = auth.profile.role;
  if (role !== "admin" && role !== "reviewer" && role !== "moderator") redirect("/dashboard");
  return <AdminDashboard role={role} />;
}
