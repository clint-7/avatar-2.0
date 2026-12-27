import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PATHS = new Set([
  "/dashboard",
  "/achievements",
  "/achievements/new",
  "/skills",
  "/missions",
  "/notifications",
  "/settings",
  "/admin",
  "/onboarding",
  "/friends",
]);

function isProtected(pathname: string): boolean {
  if (PROTECTED_PATHS.has(pathname)) return true;
  if (pathname.startsWith("/admin/")) return true;
  return false;
}

function supabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Public profile route: /@username -> /u/username
  if (pathname.startsWith("/@")) {
    const username = pathname.slice(2).split("/")[0];
    if (username) {
      const url = request.nextUrl.clone();
      url.pathname = `/u/${encodeURIComponent(decodeURIComponent(username))}`;
      return NextResponse.rewrite(url);
    }
  }

  let response = NextResponse.next({ request });
  let signedIn = false;

  if (supabaseConfigured()) {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL as string,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
            response = NextResponse.next({ request });
            for (const { name, value, options } of cookiesToSet) {
              response.cookies.set(name, value, options);
            }
          },
        },
      },
    );
    try {
      const { data } = await supabase.auth.getUser();
      signedIn = Boolean(data.user);
    } catch {
      signedIn = false;
    }
  } else {
    const token = request.cookies.get("ascend_session")?.value;
    signedIn = Boolean(token && token.length >= 32);
  }

  if (!signedIn && isProtected(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
