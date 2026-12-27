import { NextResponse, type NextRequest } from "next/server";
import { supabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  let next = url.searchParams.get("next") || "/dashboard";
  if (!next.startsWith("/") || next.startsWith("//")) next = "/dashboard";

  if (code && supabaseConfigured()) {
    try {
      const sb = await createSupabaseServerClient();
      await sb.auth.exchangeCodeForSession(code);
    } catch (error) {
      console.error("[ascend] OAuth callback failed:", error);
    }
  }
  return NextResponse.redirect(new URL(next, req.url));
}
