"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Loader2, AlertCircle, CheckCircle, RefreshCw } from "lucide-react";
import type { AIWritingAnalysis } from "@/lib/onboarding/types";

interface AnalysisStepProps {
  userId: string;
  onComplete: (analysis: AIWritingAnalysis) => void;
  onBack: () => void;
  isSubmitting: boolean;
}

type AnalysisStatus = "idle" | "analysing" | "complete" | "error";

export function AnalysisStep({ userId, onComplete, onBack, isSubmitting }: AnalysisStepProps) {
  const [status, setStatus] = useState<AnalysisStatus>("idle");
  const [analysis, setAnalysis] = useState<AIWritingAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runAnalysis = useCallback(async () => {
    setStatus("analysing");
    setError(null);

    try {
      const res = await fetch("/api/onboarding/analyse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Analysis failed");
      }

      const result: AIWritingAnalysis = await res.json();
      setAnalysis(result);
      setStatus("complete");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analysis failed");
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    if (status === "idle") {
      runAnalysis();
    }
  }, [status, runAnalysis]);

  const handleContinue = () => {
    if (analysis) {
      onComplete(analysis);
    }
  };

  const formatPercentage = (value: number) => `${Math.round(value * 100)}%`;
  
  const getScoreLabel = (score: number): string => {
    if (score < 0.3) return "Low";
    if (score < 0.6) return "Moderate";
    return "High";
  };

  const getSpellingLabel = (convention: string): string => {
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
        <h2 className="text-xl font-semibold text-foreground">Analysing Your Writing Style</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Our AI is learning your unique writing patterns
        </p>
      </div>

      {/* Loading state */}
      {status === "analysing" && (
        <div className="flex flex-col items-center justify-center py-12">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
          <p className="mt-4 text-sm text-muted-foreground">
            Analysing writing samples...
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            This may take a minute
          </p>
        </div>
      )}

      {/* Error state */}
      {status === "error" && (
        <div className="flex flex-col items-center justify-center py-8">
          <div className="flex items-center gap-2 text-destructive">
            <AlertCircle className="h-5 w-5" />
            <span className="text-sm font-medium">Analysis failed</span>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">{error}</p>
          <Button
            onClick={() => {
              setStatus("idle");
            }}
            variant="outline"
            className="mt-4"
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Try Again
          </Button>
        </div>
      )}

      {/* Results */}
      {status === "complete" && analysis && (
        <div className="space-y-6">
          {/* Success badge */}
          <div className="flex items-center justify-center gap-2 text-green-600 dark:text-green-400">
            <CheckCircle className="h-5 w-5" />
            <span className="text-sm font-medium">Analysis complete</span>
          </div>

          {/* Key findings */}
          <div className="grid gap-4 sm:grid-cols-2">
            {/* Spelling Convention */}
            <div className="rounded-lg border border-border bg-muted/30 p-4">
              <p className="text-xs font-medium uppercase text-muted-foreground">
                Spelling Convention
              </p>
              <p className="mt-1 text-lg font-semibold text-foreground">
                {getSpellingLabel(analysis.spellingConvention)}
              </p>
            </div>

            {/* Tone */}
            <div className="rounded-lg border border-border bg-muted/30 p-4">
              <p className="text-xs font-medium uppercase text-muted-foreground">Tone</p>
              <p className="mt-1 text-lg font-semibold capitalize text-foreground">
                {analysis.toneDescriptor}
              </p>
            </div>

            {/* Formality */}
            <div className="rounded-lg border border-border bg-muted/30 p-4">
              <p className="text-xs font-medium uppercase text-muted-foreground">Formality</p>
              <div className="mt-2 flex items-center gap-2">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-primary"
                    style={{ width: formatPercentage(analysis.formalityScore) }}
                  />
                </div>
                <span className="text-sm font-medium text-foreground">
                  {getScoreLabel(analysis.formalityScore)}
                </span>
              </div>
            </div>

            {/* Vocabulary Level */}
            <div className="rounded-lg border border-border bg-muted/30 p-4">
              <p className="text-xs font-medium uppercase text-muted-foreground">
                Vocabulary Level
              </p>
              <div className="mt-2 flex items-center gap-2">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-primary"
                    style={{ width: formatPercentage(analysis.vocabularyLevel) }}
                  />
                </div>
                <span className="text-sm font-medium text-foreground">
                  {getScoreLabel(analysis.vocabularyLevel)}
                </span>
              </div>
            </div>

            {/* Sentence Complexity */}
            <div className="rounded-lg border border-border bg-muted/30 p-4">
              <p className="text-xs font-medium uppercase text-muted-foreground">
                Sentence Complexity
              </p>
              <div className="mt-2 flex items-center gap-2">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-primary"
                    style={{ width: formatPercentage(analysis.sentenceComplexity) }}
                  />
                </div>
                <span className="text-sm font-medium text-foreground">
                  {getScoreLabel(analysis.sentenceComplexity)}
                </span>
              </div>
            </div>

            {/* Passive Voice */}
            <div className="rounded-lg border border-border bg-muted/30 p-4">
              <p className="text-xs font-medium uppercase text-muted-foreground">
                Passive Voice Usage
              </p>
              <div className="mt-2 flex items-center gap-2">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-primary"
                    style={{ width: formatPercentage(analysis.passiveVoiceRatio) }}
                  />
                </div>
                <span className="text-sm font-medium text-foreground">
                  {formatPercentage(analysis.passiveVoiceRatio)}
                </span>
              </div>
            </div>
          </div>

          {/* Writing patterns */}
          {analysis.structuralPatterns.length > 0 && (
            <div className="rounded-lg border border-border bg-muted/30 p-4">
              <p className="text-xs font-medium uppercase text-muted-foreground">
                Detected Writing Patterns
              </p>
              <ul className="mt-2 space-y-1">
                {analysis.structuralPatterns.map((pattern, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-foreground">
                    <CheckCircle className="h-3.5 w-3.5 text-green-500" />
                    {pattern}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Statistics */}
          <div className="rounded-lg border border-border bg-muted/30 p-4">
            <p className="text-xs font-medium uppercase text-muted-foreground">
              Statistical Markers
            </p>
            <div className="mt-2 grid grid-cols-3 gap-4 text-center">
              <div>
                <p className="text-2xl font-semibold text-foreground">
                  {Math.round(analysis.avgSentenceLength)}
                </p>
                <p className="text-xs text-muted-foreground">Avg. words/sentence</p>
              </div>
              <div>
                <p className="text-2xl font-semibold text-foreground">
                  {Math.round(analysis.avgParagraphLength)}
                </p>
                <p className="text-xs text-muted-foreground">Avg. sentences/para</p>
              </div>
              <div>
                <p className="text-2xl font-semibold text-foreground">
                  {analysis.avgWordLength.toFixed(1)}
                </p>
                <p className="text-xs text-muted-foreground">Avg. word length</p>
              </div>
            </div>
          </div>

          {/* Confidence */}
          <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <span>Analysis confidence:</span>
            <span
              className={cn(
                "font-medium",
                analysis.confidenceScore >= 0.7
                  ? "text-green-600 dark:text-green-400"
                  : analysis.confidenceScore >= 0.5
                  ? "text-yellow-600 dark:text-yellow-400"
                  : "text-orange-600 dark:text-orange-400"
              )}
            >
              {formatPercentage(analysis.confidenceScore)}
            </span>
          </div>
        </div>
      )}

      <div className="flex gap-3 pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
          disabled={isSubmitting || status === "analysing"}
        >
          Back
        </Button>
        <Button
          onClick={handleContinue}
          className="flex-1"
          disabled={status !== "complete" || isSubmitting}
        >
          {isSubmitting ? "Saving..." : "Continue"}
        </Button>
      </div>
    </div>
  );
}
