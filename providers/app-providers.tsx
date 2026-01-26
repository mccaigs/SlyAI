"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactNode, useState } from "react";
import { ConvexAuthClientProvider } from "./convex-auth-provider";
import { ConvexAuthStatus } from "@/components/auth/convex-auth-status";

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <ConvexAuthClientProvider>
        {children}
        <ConvexAuthStatus />
      </ConvexAuthClientProvider>
    </QueryClientProvider>
  );
}
