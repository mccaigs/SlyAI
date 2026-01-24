import { cookies } from "next/headers";
import { NextResponse } from "next/server";

// Force Node.js runtime - required for reliable cookie manipulation
export const runtime = "nodejs";

// Prevent any caching - logout must always execute fresh
export const dynamic = "force-dynamic";

/**
 * Server-side logout route that explicitly clears all next-auth session cookies.
 * This is the nuclear option - it physically deletes cookies regardless of client state.
 */
export async function POST(request: Request) {
  const cookieStore = await cookies();

  // All possible next-auth session cookie names
  // next-auth uses different names depending on environment (secure vs non-secure)
  const sessionCookieNames = [
    "next-auth.session-token",
    "__Secure-next-auth.session-token",
    "next-auth.csrf-token",
    "__Secure-next-auth.csrf-token",
    "next-auth.callback-url",
    "__Secure-next-auth.callback-url",
    "__Host-next-auth.csrf-token",
  ];

  // Delete each cookie by setting it to empty with immediate expiry
  for (const cookieName of sessionCookieNames) {
    cookieStore.delete(cookieName);
  }

  // Build absolute redirect URL to /login
  const url = new URL(request.url);
  const loginUrl = new URL("/login", url.origin);

  // Return redirect response with cache-busting headers
  const response = NextResponse.redirect(loginUrl, { status: 302 });

  // Explicitly set cookies to expire in the response headers as backup
  for (const cookieName of sessionCookieNames) {
    response.cookies.set(cookieName, "", {
      expires: new Date(0),
      path: "/",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    });
  }

  // Prevent any caching of this response
  response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Expires", "0");

  return response;
}

// Also support GET for direct navigation (form fallback)
export async function GET(request: Request) {
  return POST(request);
}
