"use client";

import { Button } from "@/components/ui/button";
import { CheckCircle, Globe, GraduationCap, BookOpen, FileText, Sparkles } from "lucide-react";
import type { OnboardingState } from "@/lib/onboarding/types";
import { COUNTRIES, EDUCATION_LEVELS, REFERENCING_STYLES } from "@/lib/onboarding/types";

interface ConfirmStepProps {
  state: OnboardingState;
  onComplete: () => void;
  onBack: () => void;
  isSubmitting: boolean;
}

export function ConfirmStep({ state, onComplete, onBack, isSubmitting }: ConfirmStepProps) {
  const { basics, academics, writingSamples, analysis } = state;

  const countryName = COUNTRIES.find((c) => c.code === basics?.country)?.name ?? basics?.country;
  const educationLabel =
    EDUCATION_LEVELS.find((e) => e.value === basics?.educationLevel)?.label ?? basics?.educationLevel;
  const referencingLabel =
    REFERENCING_STYLES.find((r) => r.value === academics?.referencingStyle)?.label ??
    academics?.referencingStyle;

  const getSpellingLabel = (convention?: string): string => {
    switch (convention) {
      case "british":
        return "British English";
      case "american":
        return "American English";
      default:
        return "Mixed";
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-xl font-semibold text-foreground">Ready to Go!</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Review your profile and start using StudentlyAI
        </p>
      </div>

      {/* Summary sections */}
      <div className="space-y-4">
        {/* Basics */}
        {basics && (
          <div className="rounded-lg border border-border p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Globe className="h-4 w-4 text-primary" />
              Location & Education
            </div>
            <div className="mt-3 grid gap-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Country</span>
                <span className="font-medium text-foreground">{countryName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Education Level</span>
                <span className="font-medium text-foreground">{educationLabel}</span>
              </div>
            </div>
          </div>
        )}

        {/* Academics */}
        {academics && (
          <div className="rounded-lg border border-border p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <GraduationCap className="h-4 w-4 text-primary" />
              Academic Context
            </div>
            <div className="mt-3 grid gap-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subjects</span>
                <span className="font-medium text-foreground text-right">
                  {academics.subjects.join(", ")}
                </span>
              </div>
              {academics.institution && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Institution</span>
                  <span className="font-medium text-foreground">{academics.institution}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Referencing Style</span>
                <span className="font-medium text-foreground">{referencingLabel}</span>
              </div>
            </div>
          </div>
        )}

        {/* Writing Samples */}
        {writingSamples && writingSamples.length > 0 && (
          <div className="rounded-lg border border-border p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <FileText className="h-4 w-4 text-primary" />
              Writing Samples
            </div>
            <div className="mt-3 grid gap-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Documents uploaded</span>
                <span className="font-medium text-foreground">{writingSamples.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total word count</span>
                <span className="font-medium text-foreground">
                  {writingSamples.reduce((sum, s) => sum + s.wordCount, 0).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* AI Writing Profile */}
        {analysis && (
          <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Sparkles className="h-4 w-4 text-primary" />
              Your AI Writing Profile
            </div>
            <div className="mt-3 grid gap-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Spelling</span>
                <span className="font-medium text-foreground">
                  {getSpellingLabel(analysis.spellingConvention)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tone</span>
                <span className="font-medium capitalize text-foreground">
                  {analysis.toneDescriptor}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Formality</span>
                <span className="font-medium text-foreground">
                  {analysis.formalityScore < 0.3
                    ? "Casual"
                    : analysis.formalityScore < 0.6
                    ? "Balanced"
                    : "Formal"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Vocabulary</span>
                <span className="font-medium text-foreground">
                  {analysis.vocabularyLevel < 0.3
                    ? "Accessible"
                    : analysis.vocabularyLevel < 0.6
                    ? "Academic"
                    : "Advanced"}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* What happens next */}
      <div className="rounded-lg bg-muted/50 p-4">
        <p className="text-sm font-medium text-foreground">What happens next?</p>
        <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
          <li className="flex items-start gap-2">
            <CheckCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-green-500" />
            All AI responses will match your writing style
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-green-500" />
            Citations will use {referencingLabel} format
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-green-500" />
            Content will be appropriate for your education level
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-green-500" />
            {getSpellingLabel(analysis?.spellingConvention)} spelling will be used
          </li>
        </ul>
      </div>

      <div className="flex gap-3 pt-4">
        <Button type="button" variant="outline" onClick={onBack} disabled={isSubmitting}>
          Back
        </Button>
        <Button onClick={onComplete} className="flex-1" disabled={isSubmitting}>
          {isSubmitting ? "Completing..." : "Complete Setup"}
        </Button>
      </div>
    </div>
  );
}
