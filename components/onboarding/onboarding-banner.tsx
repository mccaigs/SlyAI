"use client";

import { useState } from "react";
import { X, Sparkles } from "lucide-react";
import Link from "next/link";

interface OnboardingBannerProps {
  onboardingCompleted: boolean;
}

/**
 * Phase 3.5 — Dismissible onboarding banner.
 * Rules:
 * - Never traps user
 * - Never blocks features
 * - Dismissible per session (useState, not persisted)
 * - Only shown when onboarding is not completed
 */
export function OnboardingBanner({ onboardingCompleted }: OnboardingBannerProps) {
  const [dismissed, setDismissed] = useState(false);

  if (onboardingCompleted || dismissed) {
    return null;
  }

  return (
    <div className="relative flex items-center gap-3 border-b border-primary/20 bg-primary/5 px-4 py-2.5">
      <Sparkles className="h-4 w-4 shrink-0 text-primary" />
      <p className="flex-1 text-sm text-foreground">
        <span className="font-medium">Complete your profile</span>
        <span className="text-muted-foreground">
          {" "}— personalised onboarding helps StudentlyAI give you better, more relevant answers.
        </span>
      </p>
      <Link
        href={"/onboarding" as any}
        className="shrink-0 rounded-md bg-primary px-3 py-1 text-xs font-medium text-primary-foreground transition hover:bg-primary/90"
      >
        Set up profile
      </Link>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="shrink-0 rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
        aria-label="Dismiss onboarding banner"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
