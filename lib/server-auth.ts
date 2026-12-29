import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { Role } from "@/lib/context";

export interface AuthenticatedUser {
  id: string;
  email?: string;
  role: Role;
  mode: "supabase" | "dev_local";
}

export type ServerAuthResult =
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; response: NextResponse };

export function isSupabaseServerConfigured(): boolean {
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

function getServerSupabaseClient(accessToken?: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: accessToken ? { headers: { Authorization: `Bearer ${accessToken}` } } : undefined,
  });
}

export function extractAccessToken(req: NextRequest): string | null {
  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }

  const directCookie = req.cookies.get("sb-access-token")?.value;
  if (directCookie) return directCookie;

  return null;
}

/**
 * Verifies the caller's Supabase session and enforces allowed roles server-side.
 * - When Supabase is configured: ALWAYS verifies the JWT via `auth.getUser(token)`
 *   and reads the authoritative role from `profiles`. Never trusts client body role/ids.
 * - When Supabase is NOT configured:
 *   - In production (`NODE_ENV === "production"`): fails closed with 503.
 *   - In local dev/test: allows requests in `dev_local` mode so demo flows remain testable.
 */
export async function requireServerAuth(
  req: NextRequest,
  allowedRoles?: Role[]
): Promise<ServerAuthResult> {
  if (!isSupabaseServerConfigured()) {
    if (process.env.NODE_ENV === "production") {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Server authentication is not configured." },
          { status: 503 }
        ),
      };
    }

    return {
      ok: true,
      user: {
        id: req.headers.get("x-dev-user-id") || "dev-local",
        role: (allowedRoles?.[0] || "farmer") as Role,
        mode: "dev_local",
      },
    };
  }

  const token = extractAccessToken(req);
  if (!token) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required. Missing bearer token or session cookie." },
        { status: 401 }
      ),
    };
  }

  try {
    const client = getServerSupabaseClient(token);
    const { data: userData, error: userErr } = await client.auth.getUser(token);
    if (userErr || !userData?.user) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Invalid or expired session token." },
          { status: 401 }
        ),
      };
    }

    const { data: profile } = await client
      .from("profiles")
      .select("role")
      .eq("id", userData.user.id)
      .maybeSingle();

    const rawRole = String(profile?.role || userData.user.user_metadata?.role || "farmer");
    const validRoles: Role[] = ["farmer", "buyer", "seller", "expert", "admin"];
    const role: Role = validRoles.includes(rawRole as Role) ? (rawRole as Role) : "farmer";

    if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(role)) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: `Forbidden: requires role ${allowedRoles.join(" or ")}.` },
          { status: 403 }
        ),
      };
    }

    return {
      ok: true,
      user: {
        id: userData.user.id,
        email: userData.user.email,
        role,
        mode: "supabase",
      },
    };
  } catch (err) {
    console.error("Server auth verification failed:", err);
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Unable to verify authentication session." },
        { status: 500 }
      ),
    };
  }
}
