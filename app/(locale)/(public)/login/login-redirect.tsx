"use client";

import { useSession } from "next-auth/react";
import { useSearchParams, useRouter } from "next/navigation";
import { useEffect, useCallback, Suspense } from "react";

function LoginRedirectInner({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  
  // Normalize callback URL to prevent redirect loops
  const rawCallback = searchParams.get("callbackUrl");
  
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
    if (status === "authenticated") {
      const callbackUrl = getSafeCallbackUrl();
      router.replace(callbackUrl as __next_route_internal_types__.RouteImpl<string>);
    }
  }, [status, getSafeCallbackUrl, router]);

  // Show loading spinner while redirect is in progress
  if (status === "authenticated") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  // Show loading state while checking session
  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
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
