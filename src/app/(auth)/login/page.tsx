import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getAuth } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Log in" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const auth = await getAuth();
  if (auth) redirect(auth.profile.onboarded ? "/dashboard" : "/onboarding");
  const params = await searchParams;
  let next = params.next ?? "";
  if (!next.startsWith("/") || next.startsWith("//")) next = "";
  return <LoginForm next={next} />;
}
