"use client";

import { useSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, Suspense } from "react";

function LoginRedirectInner({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const searchParams = useSearchParams();
  
  // Use ref to track if redirect has been initiated (survives re-renders)
  const hasRedirected = useRef(false);
  
  // Get callback URL once (stable across renders)
  const rawCallback = searchParams.get("callbackUrl");

  useEffect(() => {
    // Prevent multiple redirects
    if (hasRedirected.current) {
      return;
    }
    
    // Wait for session to be authenticated
    if (status !== "authenticated" || !session?.user) {
      return;
    }
    
    // For admin routes, wait for role to be populated
    if (rawCallback?.startsWith("/admin") && session.user.role === undefined) {
      return;
    }
    
    // Mark as redirected immediately to prevent re-runs
    hasRedirected.current = true;
    
    // Determine safe callback URL
    let callbackUrl = "/dashboard";
    
    if (rawCallback && rawCallback.startsWith("/") && !rawCallback.startsWith("/login")) {
      // For admin routes, verify role
      if (rawCallback.startsWith("/admin")) {
        const userRole = session.user.role?.toUpperCase();
        if (userRole === "ADMIN" || userRole === "SUPERADMIN") {
          callbackUrl = rawCallback;
        }
        // else stays /dashboard
      } else {
        callbackUrl = rawCallback;
      }
    }
    
    // Redirect using window.location for reliable navigation
    window.location.href = callbackUrl;
  }, [status, session, rawCallback]);

  // Show loading UI while session is loading or authenticated (waiting for redirect)
  if (status === "loading" || status === "authenticated") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">
            {status === "authenticated" ? "Redirecting..." : "Checking session..."}
          </p>
        </div>
      </div>
    );
  }

  // Only render children when unauthenticated (show login form)
  return <>{children}</>;
}

export function LoginRedirect({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      }
    >
      <LoginRedirectInner>{children}</LoginRedirectInner>
    </Suspense>
  );
}
