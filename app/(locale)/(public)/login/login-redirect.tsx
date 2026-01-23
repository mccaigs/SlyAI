"use client";

import { useSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { useEffect, useCallback, useState, Suspense } from "react";

function LoginRedirectInner({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const searchParams = useSearchParams();
  const [isRedirecting, setIsRedirecting] = useState(false);
  
  // Normalize callback URL to prevent redirect loops
  const rawCallback = searchParams.get("callbackUrl");
  
  // Check if session data is fully loaded (including role for admin routes)
  const isSessionReady = useCallback(() => {
    if (status !== "authenticated" || !session?.user) {
      return false;
    }
    
    // For admin routes, we need the role to be present
    // The role should be populated by the JWT callback
    if (rawCallback?.startsWith("/admin")) {
      // If role is present, session is ready
      // If role is undefined/null, wait a bit more for session to fully hydrate
      return session.user.role !== undefined;
    }
    
    // For non-admin routes, session is ready as soon as authenticated
    return true;
  }, [status, session, rawCallback]);
  
  // Determine safe callback URL based on user role
  const getSafeCallbackUrl = useCallback(() => {
    // Don't redirect to login pages
    if (!rawCallback || !rawCallback.startsWith("/") || rawCallback.startsWith("/login")) {
      return "/dashboard";
    }
    
    // For admin routes, only allow if user has admin role
    if (rawCallback.startsWith("/admin")) {
      const userRole = session?.user?.role?.toUpperCase();
      if (userRole !== "ADMIN" && userRole !== "SUPERADMIN") {
        return "/dashboard";
      }
    }
    
    return rawCallback;
  }, [rawCallback, session?.user?.role]);

  useEffect(() => {
    // Only redirect when session is fully ready
    if (isSessionReady() && !isRedirecting) {
      setIsRedirecting(true);
      const callbackUrl = getSafeCallbackUrl();
      
      // Use window.location for more reliable navigation in production
      // router.replace can sometimes hang in edge cases
      window.location.href = callbackUrl;
    }
  }, [isSessionReady, getSafeCallbackUrl, isRedirecting]);

  // Show loading spinner while checking session or redirecting
  if (status === "authenticated" || status === "loading" || isRedirecting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">
            {isRedirecting ? "Redirecting..." : "Checking session..."}
          </p>
        </div>
      </div>
    );
  }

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
