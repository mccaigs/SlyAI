"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Loader2 } from "lucide-react";

interface FeatureGuardProps {
  feature: "agents_enabled";
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function FeatureGuard({ feature, children, fallback }: FeatureGuardProps) {
  const isEnabled = useQuery(api.featureFlags.getFeatureFlag, { key: feature });

  if (isEnabled === undefined) {
    // Loading state
    return (
      <div className="flex min-h-[200px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isEnabled) {
    return fallback || null;
  }

  return <>{children}</>;
}
