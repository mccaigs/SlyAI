import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { generateRequestId } from "@/lib/observability/request-context";

/**
 * =============================================================================
 * ADMIN ROUTE PROTECTION MIDDLEWARE
 * =============================================================================
 *
 * This middleware ONLY runs on /admin/* and /api/admin/* routes.
 * 
 * - /login, /api/auth, and all public routes are NOT processed here
 * - Authentication for other protected routes is handled by layouts/pages
 * - Request correlation IDs are added for observability
 *
 * =============================================================================
 */

export async function middleware(request: NextRequest) {
  // Generate correlation ID for request tracing
  const requestId = request.headers.get("x-request-id") || generateRequestId();
  
  // Clone request headers and add request ID
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", requestId);

  const pathname = request.nextUrl.pathname;

  // SECURITY: Admin API route enforcement for /api/admin/*
  if (pathname.startsWith("/api/admin")) {
    const token = await getToken({
      req: request,
      secret: process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET,
    });

    if (!token) {
      const response = NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
      response.headers.set("x-request-id", requestId);
      return response;
    }

    // Check admin role for API routes (case-insensitive)
    const userRole = (token.role as string)?.toUpperCase();
    if (userRole !== "ADMIN" && userRole !== "SUPERADMIN") {
      const response = NextResponse.json(
        { error: "Forbidden: Admin access required" },
        { status: 403 }
      );
      response.headers.set("x-request-id", requestId);
      return response;
    }

    const response = NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
    response.headers.set("x-request-id", requestId);
    return response;
  }

  // Handle authentication AND authorization for admin page routes
  if (pathname.startsWith("/admin")) {
    const token = await getToken({
      req: request,
      secret: process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET,
    });

    // Not authenticated - redirect to login
    if (!token) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      const redirectResponse = NextResponse.redirect(loginUrl);
      redirectResponse.headers.set("x-request-id", requestId);
      return redirectResponse;
    }

    // Get role from token (case-insensitive check)
    const tokenRole = token.role as string | undefined;
    const userRole = tokenRole?.toUpperCase();
    
    // Valid admin roles
    const isAdmin = userRole === "ADMIN" || userRole === "SUPERADMIN";
    
    if (!isAdmin) {
      // Authenticated but not admin - redirect to 403 Forbidden page
      const forbiddenUrl = new URL("/403", request.url);
      const redirectResponse = NextResponse.redirect(forbiddenUrl);
      redirectResponse.headers.set("x-request-id", requestId);
      return redirectResponse;
    }

    const response = NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
    response.headers.set("x-request-id", requestId);
    return response;
  }

  // Fallback (should not reach here with correct matcher)
  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
  response.headers.set("x-request-id", requestId);
  return response;
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/api/admin/:path*",
  ],
};
