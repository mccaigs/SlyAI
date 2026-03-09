import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { generateCorrelationId } from "@/lib/error-tracking";

const isPublicRoute = createRouteMatcher([
  "/",
  "/login(.*)",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/register(.*)",
  "/pricing(.*)",
  "/docs(.*)",
  "/changelog(.*)",
  "/terms(.*)",
  "/privacy(.*)",
  "/cookies(.*)",
  "/contact(.*)",
  "/api/webhooks(.*)",
  "/api/stripe/webhook(.*)",
  "/api/plans(.*)",
  "/api/currency(.*)",
  "/api/email(.*)",
]);

export default clerkMiddleware(async (auth, req) => {
  // Protect non-public routes — redirects unauthenticated users to sign-in
  if (!isPublicRoute(req)) {
    await auth.protect();
  }

  // Add correlation ID for observability
  const correlationId = generateCorrelationId();
  
  const response = NextResponse.next({
    request: req,
  });
  
  response.headers.set("X-Request-ID", correlationId);
  
  return response;
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
