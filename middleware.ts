import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { generateRequestId } from "@/lib/observability/request-context";

/**
 * =============================================================================
 * MINIMAL MIDDLEWARE - REQUEST ID ONLY
 * =============================================================================
 *
 * Authentication and authorization are now handled entirely by:
 * - Convex Auth for authentication state
 * - app/admin/layout.tsx for page-level role checks (Convex Auth)
 * - Individual API routes for API-level auth checks (Convex Auth)
 *
 * This middleware only adds request IDs for observability.
 *
 * =============================================================================
 */

export async function middleware(request: NextRequest) {
  const requestId = request.headers.get("x-request-id") || generateRequestId();
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", requestId);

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
