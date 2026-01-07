"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import type { 
  OnboardingState, 
  OnboardingStep,
  BasicsData,
  AcademicsData,
  WritingSampleData,
  AIWritingAnalysis,
} from "@/lib/onboarding/types";
import { STEP_LABELS } from "@/lib/onboarding/types";
import { BasicsStep } from "./steps/basics-step";
import { AcademicsStep } from "./steps/academics-step";
import { WritingStep } from "./steps/writing-step";
import { AnalysisStep } from "./steps/analysis-step";
import { ConfirmStep } from "./steps/confirm-step";

interface OnboardingWizardProps {
  userId: string;
  initialState: OnboardingState;
}

export function OnboardingWizard({ userId, initialState }: OnboardingWizardProps) {
  const router = useRouter();
  const [state, setState] = useState<OnboardingState>(initialState);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateState = useCallback((updates: Partial<OnboardingState>) => {
    setState((prev) => ({ ...prev, ...updates }));
  }, []);

  const goToStep = useCallback(async (step: OnboardingStep) => {
    setError(null);
    
    // Persist step progress
    try {
      await fetch("/api/onboarding/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step }),
      });
    } catch (err) {
      console.error("Failed to persist step progress:", err);
    }
    
    updateState({ step });
  }, [updateState]);

  const handleBasicsComplete = useCallback(async (data: BasicsData) => {
    setIsSubmitting(true);
    setError(null);
    
    try {
      const res = await fetch("/api/onboarding/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step: 2, basics: data }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Failed to save basics");
      }

      updateState({ basics: data, step: 2 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setIsSubmitting(false);
    }
  }, [updateState]);

  const handleAcademicsComplete = useCallback(async (data: AcademicsData) => {
    setIsSubmitting(true);
    setError(null);
    
    try {
      const res = await fetch("/api/onboarding/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step: 3, academics: data }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Failed to save academics");
      }

      updateState({ academics: data, step: 3 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setIsSubmitting(false);
    }
  }, [updateState]);

  const handleWritingComplete = useCallback(async (samples: WritingSampleData[]) => {
    setIsSubmitting(true);
    setError(null);
    
    try {
      const res = await fetch("/api/onboarding/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step: 4 }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Failed to save progress");
      }

      updateState({ writingSamples: samples, step: 4 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setIsSubmitting(false);
    }
  }, [updateState]);

  const handleAnalysisComplete = useCallback(async (analysis: AIWritingAnalysis) => {
    setIsSubmitting(true);
    setError(null);
    
    try {
      const res = await fetch("/api/onboarding/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step: 5, analysis }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Failed to save analysis");
      }

      updateState({ analysis, step: 5 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setIsSubmitting(false);
    }
  }, [updateState]);

  const handleConfirmComplete = useCallback(async () => {
    setIsSubmitting(true);
    setError(null);
    
    try {
      const res = await fetch("/api/onboarding/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Failed to complete onboarding");
      }

      router.push("/chat");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
      setIsSubmitting(false);
    }
  }, [router]);

  const renderStep = () => {
    switch (state.step) {
      case 1:
        return (
          <BasicsStep
            initialData={state.basics}
            onComplete={handleBasicsComplete}
            isSubmitting={isSubmitting}
          />
        );
      case 2:
        return (
          <AcademicsStep
            initialData={state.academics}
            onComplete={handleAcademicsComplete}
            onBack={() => goToStep(1)}
            isSubmitting={isSubmitting}
          />
        );
      case 3:
        return (
          <WritingStep
            userId={userId}
            initialSamples={state.writingSamples}
            onComplete={handleWritingComplete}
            onBack={() => goToStep(2)}
            isSubmitting={isSubmitting}
          />
        );
      case 4:
        return (
          <AnalysisStep
            userId={userId}
            onComplete={handleAnalysisComplete}
            onBack={() => goToStep(3)}
            isSubmitting={isSubmitting}
          />
        );
      case 5:
        return (
          <ConfirmStep
            state={state}
            onComplete={handleConfirmComplete}
            onBack={() => goToStep(4)}
            isSubmitting={isSubmitting}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-8">
      {/* Progress indicator */}
      <div className="flex items-center justify-center gap-2">
        {([1, 2, 3, 4, 5] as OnboardingStep[]).map((step) => (
          <div key={step} className="flex items-center">
            <div
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium transition-colors",
                step < state.step
                  ? "bg-primary text-primary-foreground"
                  : step === state.step
                  ? "bg-primary text-primary-foreground ring-2 ring-primary ring-offset-2 ring-offset-background"
                  : "bg-muted text-muted-foreground"
              )}
            >
              {step < state.step ? <Check className="h-4 w-4" /> : step}
            </div>
            {step < 5 && (
              <div
                className={cn(
                  "h-0.5 w-8 mx-1",
                  step < state.step ? "bg-primary" : "bg-muted"
                )}
              />
            )}
          </div>
        ))}
      </div>

      {/* Step labels */}
      <div className="flex justify-center">
        <span className="text-sm font-medium text-foreground">
          {STEP_LABELS[state.step]}
        </span>
      </div>

      {/* Error message */}
      {error && (
        <div className="rounded-lg bg-destructive/10 p-4 text-center text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Step content */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
        {renderStep()}
      </div>
    </div>
  );
}
