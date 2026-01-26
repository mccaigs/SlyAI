"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactNode, useState } from "react";
import { ConvexAuthClientProvider } from "./convex-auth-provider";

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <ConvexAuthClientProvider>
        {children}
      </ConvexAuthClientProvider>
    </QueryClientProvider>
  );
}
