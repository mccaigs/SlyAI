import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { defaultLocale, isValidLocale } from "@/i18n";
import { getToken } from "next-auth/jwt";
import { generateRequestId } from "@/lib/observability/request-context";

/**
 * =============================================================================
 * OBSERVABILITY, LOCALE & AUTH MIDDLEWARE
 * =============================================================================
 *
 * REQUEST CORRELATION:
 * - Generates unique requestId (UUID) for every request
 * - Attaches to request headers and response headers (x-request-id)
 * - Enables end-to-end tracing across middleware, API routes, and AI execution
 *
 * ⚠️  NO BROWSER AUTO-DETECTION (localeDetection: false equivalent)
 * ⚠️  Locales come ONLY from: explicit selector, URL, or stored preference
 * ⚠️  Uses SUPPORTED_LOCALES from the single source of truth (@/i18n)
 *
 * Public routes (no auth required):
 * - / (root homepage)
 * - /pricing
 * - /blog
 * - /login
 * - /register
 * - Locale variants: /en, /en/pricing, /gb/blog, etc.
 *
 * Protected routes (auth required):
 * - /app/**
 * - /chat/**
 * - /dashboard/**
 * - /admin/** (also requires admin role)
 *
 * =============================================================================
 */

function isPublicRoute(pathname: string): boolean {
  // Split into segments and filter out empty strings
  const segments = pathname.split("/").filter(Boolean);
  
  // If first segment is a supported locale, remove it to check the base path
  if (segments.length > 0 && isValidLocale(segments[0])) {
    segments.shift();
  }
  
  // Reconstruct path (e.g., /en/login -> /login, /en -> /)
  const cleanPath = "/" + segments.join("/");

  // Public routes
  const publicRoutes = [
    "/",
    "/pricing",
    "/blog",
    "/login",
    "/register",
  ];

  const isPublic = publicRoutes.includes(cleanPath);
  return isPublic;
}

async function handleAuthCheck(request: NextRequest, pathname: string): Promise<NextResponse | null> {
  const isPublic = isPublicRoute(pathname);
  
  // Skip auth check for public routes
  if (isPublic) {
    return null;
  }

  // Check authentication
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET,
  });

  if (!token) {
    // Prevent redirecting /login (or locale equivalents) to /login
    const segments = pathname.split("/").filter(Boolean);
    const cleanPath = segments.length > 0 && isValidLocale(segments[0]) 
      ? "/" + segments.slice(1).join("/")
      : "/" + segments.join("/");
      
    if (cleanPath === "/login") {
      return null;
    }

    // Redirect to login with callback URL
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Note: Admin role enforcement is handled in the admin layout
  // Cannot use Prisma in middleware (Edge Runtime limitation)

  return null;
}

export async function middleware(request: NextRequest) {
  // Generate correlation ID for request tracing
  const requestId = request.headers.get("x-request-id") || generateRequestId();
  
  // Clone request headers and add request ID
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", requestId);

  // Skip POST requests entirely (server actions, form submissions)
  if (request.method !== "GET") {
    const response = NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
    response.headers.set("x-request-id", requestId);
    return response;
  }

  // Skip if it's a Next.js internal request or static file
  const pathname = request.nextUrl.pathname;
  if (
    pathname.startsWith("/_next") ||
    pathname.includes(".")
  ) {
    const response = NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
    response.headers.set("x-request-id", requestId);
    return response;
  }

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

  // Skip other API routes (they handle their own auth)
  if (pathname.startsWith("/api")) {
    const response = NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
    response.headers.set("x-request-id", requestId);
    return response;
  }

  // ❌ BLOCK locale-prefixed admin routes (e.g., /fr/admin, /en-GB/admin)
  // Redirect to clean /admin path
  if (pathname.match(/^\/[a-z]{2}(-[A-Z]{2})?\/admin/)) {
    return NextResponse.redirect(
      new URL(pathname.replace(/^\/[^/]+/, ""), request.url)
    );
  }

  // Handle authentication AND authorization for admin routes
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

    // Check admin role (case-insensitive)
    const userRole = (token.role as string)?.toUpperCase();
    if (userRole !== "ADMIN" && userRole !== "SUPERADMIN") {
      // Authenticated but not admin - redirect to dashboard
      const dashboardUrl = new URL("/dashboard", request.url);
      const redirectResponse = NextResponse.redirect(dashboardUrl);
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

  // Handle authentication for protected routes
  const authCheck = await handleAuthCheck(request, pathname);
  if (authCheck) {
    authCheck.headers.set("x-request-id", requestId);
    return authCheck;
  }

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  // Attach request ID to response headers
  response.headers.set("x-request-id", requestId);

  // Check if locale cookie already exists
  const localeCookie = request.cookies.get("NEXT_LOCALE")?.value;

  // Only set cookie if:
  // 1. No cookie exists, OR
  // 2. Cookie has an invalid/unsupported locale
  if (!localeCookie || !isValidLocale(localeCookie)) {
    // NO browser auto-detection - always use defaultLocale
    // Users must explicitly select their language via the language switcher
    response.cookies.set("NEXT_LOCALE", defaultLocale, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365, // 1 year
      sameSite: "lax",
    });
  }

  return response;
}

export const config = {
  // Only run on page routes
  matcher: ["/", "/((?!_next|api|favicon.ico).*)"],
};
