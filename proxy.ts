import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PREFIXES = ["/app", "/buyer", "/seller", "/expert", "/admin"];

function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    url &&
      url.trim() !== "" &&
      !url.includes("your-supabase-project-id") &&
      anonKey &&
      anonKey.trim() !== "" &&
      !anonKey.includes("your-supabase-anon-key")
  );
}

function hasSupabaseAuthCookie(request: NextRequest): boolean {
  const cookies = request.cookies.getAll();
  return cookies.some(
    (c) =>
      c.name === "sb-access-token" ||
      (c.name.startsWith("sb-") && c.name.endsWith("-auth-token") && c.value.length > 0)
  );
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  // Optimistic auth redirect when Supabase is configured.
  // Authoritative auth & role checks happen inside API routes and server handlers.
  if (isProtected && isSupabaseConfigured() && !hasSupabaseAuthCookie(request)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const response = NextResponse.next();
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  return response;
}

export const config = {
  matcher: [
    "/app/:path*",
    "/buyer/:path*",
    "/seller/:path*",
    "/expert/:path*",
    "/admin/:path*",
  ],
};
