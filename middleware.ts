import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { generateRequestId } from "@/lib/observability/request-context";

/**
 * =============================================================================
 * AUTHENTICATION-ONLY MIDDLEWARE
 * =============================================================================
 *
 * This middleware handles AUTHENTICATION only, NOT authorization.
 * 
 * For /admin/* page routes:
 *   - No token → redirect to /login?callbackUrl=/admin
 *   - Token exists → allow through (role checks happen in layout)
 *
 * For /api/admin/* API routes:
 *   - No token → 401 Unauthorized
 *   - Token exists but wrong role → 403 Forbidden (API needs immediate response)
 *   - Token + admin role → allow through
 *
 * Role-based access for pages is enforced in app/admin/layout.tsx (Node runtime)
 * because Edge runtime (middleware) has unreliable access to JWT custom claims.
 *
 * =============================================================================
 */

export async function middleware(request: NextRequest) {
  const requestId = request.headers.get("x-request-id") || generateRequestId();
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", requestId);

  const pathname = request.nextUrl.pathname;

  // Get token once for all checks
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET,
  });

  // ==========================================================================
  // /api/admin/* - API routes need immediate auth + role response
  // ==========================================================================
  if (pathname.startsWith("/api/admin")) {
    if (!token) {
      const response = NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
      response.headers.set("x-request-id", requestId);
      return response;
    }

    // API routes check role here because they can't defer to a layout
    const userRole = (token.role as string)?.toUpperCase();
    if (userRole !== "ADMIN" && userRole !== "SUPERADMIN") {
      const response = NextResponse.json(
        { error: "Forbidden: Admin access required" },
        { status: 403 }
      );
      response.headers.set("x-request-id", requestId);
      return response;
    }

    const response = NextResponse.next({ request: { headers: requestHeaders } });
    response.headers.set("x-request-id", requestId);
    return response;
  }

  // ==========================================================================
  // /admin/* - Page routes: AUTHENTICATION ONLY, no role checks
  // ==========================================================================
  if (pathname.startsWith("/admin")) {
    // No token = unauthenticated → redirect to login
    if (!token) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      const redirectResponse = NextResponse.redirect(loginUrl);
      redirectResponse.headers.set("x-request-id", requestId);
      return redirectResponse;
    }

    // Token exists = authenticated → allow through
    // Role-based access is enforced in app/admin/layout.tsx (Node runtime)
    const response = NextResponse.next({ request: { headers: requestHeaders } });
    response.headers.set("x-request-id", requestId);
    return response;
  }

  // Fallback
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("x-request-id", requestId);
  return response;
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/api/admin/:path*",
  ],
};
