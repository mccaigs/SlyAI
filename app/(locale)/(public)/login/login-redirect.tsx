"use client";

import { useSession } from "next-auth/react";
import { useSearchParams, useRouter } from "next/navigation";
import { useEffect, Suspense } from "react";

function LoginRedirectInner({ children }: { children: React.ReactNode }) {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  
  // Normalize callback URL to prevent redirect loops
  const rawCallback = searchParams.get("callbackUrl");
  const callbackUrl =
    rawCallback && rawCallback.startsWith("/") && !rawCallback.startsWith("/login")
      ? rawCallback
      : "/dashboard";

  useEffect(() => {
    if (status === "authenticated") {
      router.replace(callbackUrl as __next_route_internal_types__.RouteImpl<string>);
    }
  }, [status, callbackUrl, router]);

  // Don't render login form if already authenticated
  if (status === "authenticated") {
    return null;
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
