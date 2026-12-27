import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/register-form";
import { getAuth } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Create account" };
export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const auth = await getAuth();
  if (auth) redirect(auth.profile.onboarded ? "/dashboard" : "/onboarding");
  return <RegisterForm />;
}
