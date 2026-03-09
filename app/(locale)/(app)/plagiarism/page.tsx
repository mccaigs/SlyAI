"use client";

import { useState, useCallback } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import {
  FileCheck,
  Upload,
  FileText,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Info,
  ChevronDown,
  ChevronUp,
  Clock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

// --- Types (mirrors API response) ---
interface PlagiarismFlag {
  text: string;
  reason: string;
  severity: "low" | "medium" | "high";
}

interface PlagiarismResult {
  submissionId: string;
  overallScore: number;
  verdict: "likely_human" | "mixed" | "likely_ai";
  confidence: "low" | "medium" | "high";
  flags: PlagiarismFlag[];
  summary: string;
  wordCount: number;
  analyzedAt: string;
  cached?: boolean;
}

// --- Constants ---
const MIN_TEXT_LENGTH = 50;
const MAX_TEXT_LENGTH = 50_000;

// --- Helpers ---
function getVerdictConfig(verdict: string) {
  switch (verdict) {
    case "likely_human":
      return {
        label: "Likely Human-Written",
        color: "text-emerald-600 dark:text-emerald-400",
        bg: "bg-emerald-50 dark:bg-emerald-950/30",
        border: "border-emerald-200 dark:border-emerald-800",
        icon: CheckCircle2,
      };
    case "likely_ai":
      return {
        label: "Likely AI-Generated",
        color: "text-red-600 dark:text-red-400",
        bg: "bg-red-50 dark:bg-red-950/30",
        border: "border-red-200 dark:border-red-800",
        icon: AlertTriangle,
      };
    default:
      return {
        label: "Mixed / Uncertain",
        color: "text-amber-600 dark:text-amber-400",
        bg: "bg-amber-50 dark:bg-amber-950/30",
        border: "border-amber-200 dark:border-amber-800",
        icon: Info,
      };
  }
}

function getSeverityColor(severity: string) {
  switch (severity) {
    case "high":
      return "border-l-red-500";
    case "medium":
      return "border-l-amber-500";
    default:
      return "border-l-blue-500";
  }
}

function getScoreColor(score: number) {
  if (score <= 30) return "text-emerald-600 dark:text-emerald-400";
  if (score <= 69) return "text-amber-600 dark:text-amber-400";
  return "text-red-600 dark:text-red-400";
}

function getScoreBarColor(score: number) {
  if (score <= 30) return "bg-emerald-500";
  if (score <= 69) return "bg-amber-500";
  return "bg-red-500";
}

// --- Components ---

function ScoreDisplay({ score, verdict, confidence }: { score: number; verdict: string; confidence: string }) {
  const config = getVerdictConfig(verdict);
  const VerdictIcon = config.icon;

  return (
    <div className={cn("rounded-xl border p-6", config.bg, config.border)}>
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            <VerdictIcon className={cn("h-5 w-5", config.color)} />
            <span className={cn("text-lg font-semibold", config.color)}>
              {config.label}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Confidence: {confidence}
          </p>
        </div>
        <div className="text-right">
          <div className={cn("text-3xl font-bold tabular-nums", getScoreColor(score))}>
            {score}
          </div>
          <div className="text-xs text-muted-foreground">/ 100</div>
        </div>
      </div>
      <div className="mt-4">
        <div className="h-2 w-full rounded-full bg-muted">
          <div
            className={cn("h-2 rounded-full transition-all duration-500", getScoreBarColor(score))}
            style={{ width: `${score}%` }}
          />
        </div>
        <div className="mt-1 flex justify-between text-xs text-muted-foreground">
          <span>Human</span>
          <span>AI-Generated</span>
        </div>
      </div>
    </div>
  );
}

function FlagsList({ flags }: { flags: PlagiarismFlag[] }) {
  const [expanded, setExpanded] = useState(false);

  if (flags.length === 0) return null;

  const visibleFlags = expanded ? flags : flags.slice(0, 2);

  return (
    <div className="mt-4">
      <h3 className="text-sm font-medium text-foreground mb-2">
        Flagged Passages ({flags.length})
      </h3>
      <div className="space-y-2">
        {visibleFlags.map((flag, i) => (
          <div
            key={i}
            className={cn(
              "rounded-lg border border-border bg-card p-3 border-l-4",
              getSeverityColor(flag.severity)
            )}
          >
            <p className="text-sm text-foreground italic">
              &ldquo;{flag.text}&rdquo;
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{flag.reason}</p>
          </div>
        ))}
      </div>
      {flags.length > 2 && (
        <button
          onClick={() => setExpanded(!expanded)}
          className="mt-2 flex items-center gap-1 text-xs text-primary hover:underline"
        >
          {expanded ? (
            <>
              <ChevronUp className="h-3 w-3" /> Show fewer
            </>
          ) : (
            <>
              <ChevronDown className="h-3 w-3" /> Show {flags.length - 2} more
            </>
          )}
        </button>
      )}
    </div>
  );
}

function ResultDisplay({ result }: { result: PlagiarismResult }) {
  return (
    <div className="mt-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-medium text-foreground">Analysis Result</h2>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {result.cached && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs">Cached</span>
          )}
          <span>{result.wordCount} words</span>
          <span>&middot;</span>
          <span>{new Date(result.analyzedAt).toLocaleString()}</span>
        </div>
      </div>

      <ScoreDisplay
        score={result.overallScore}
        verdict={result.verdict}
        confidence={result.confidence}
      />

      <div className="rounded-xl border border-border bg-card p-4">
        <h3 className="text-sm font-medium text-foreground mb-2">Summary</h3>
        <p className="text-sm text-muted-foreground leading-relaxed">
          {result.summary}
        </p>
      </div>

      <FlagsList flags={result.flags} />

      {/* Honest disclaimer */}
      <div className="rounded-lg border border-border/40 bg-muted/30 p-3">
        <div className="flex items-start gap-2">
          <Info className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
          <p className="text-xs text-muted-foreground leading-relaxed">
            This analysis uses AI-based heuristics to estimate the likelihood of AI-generated content.
            It does not compare against a database of published works and is not a definitive check.
            Results should be interpreted as one data point, not a final judgement.
          </p>
        </div>
      </div>
    </div>
  );
}

function PreviousCheckCard({ submission }: { submission: any }) {
  const config = submission.aiLikelihoodScore != null
    ? getVerdictConfig(
        submission.aiLikelihoodScore <= 30
          ? "likely_human"
          : submission.aiLikelihoodScore <= 69
          ? "mixed"
          : "likely_ai"
      )
    : null;

  return (
    <div className="rounded-xl border border-border bg-card p-4 flex items-center justify-between">
      <div className="flex items-center gap-3 min-w-0">
        <FileText className="h-5 w-5 text-muted-foreground shrink-0" />
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground truncate">
            {submission.wordCount ? `${submission.wordCount} words` : "Text submission"}
          </p>
          <p className="text-xs text-muted-foreground">
            {new Date(submission.createdAt).toLocaleDateString("en-GB")}
          </p>
        </div>
      </div>
      {config && submission.aiLikelihoodScore != null && (
        <div className="flex items-center gap-2 shrink-0">
          <span className={cn("text-sm font-semibold tabular-nums", getScoreColor(submission.aiLikelihoodScore))}>
            {submission.aiLikelihoodScore}
          </span>
          <span className={cn("text-xs", config.color)}>{config.label}</span>
        </div>
      )}
      {!config && (
        <span className="text-xs text-muted-foreground flex items-center gap-1">
          <Clock className="h-3 w-3" /> Pending
        </span>
      )}
    </div>
  );
}

// --- Main Page ---

export default function PlagiarismPage() {
  const [text, setText] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<PlagiarismResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Fetch previous submissions
  const previousChecks = useQuery(api.assignments.listMySubmissions, {
    limit: 10,
    appKey: "studentlyai",
  });

  const charCount = text.length;
  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;
  const isValidLength = charCount >= MIN_TEXT_LENGTH && charCount <= MAX_TEXT_LENGTH;
  const canSubmit = isValidLength && !isAnalyzing;

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;

    setIsAnalyzing(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch("/api/plagiarism", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        const message =
          data?.error?.message ||
          data?.message ||
          `Analysis failed (${response.status}). Please try again.`;
        setError(message);
        return;
      }

      const data: PlagiarismResult = await response.json();
      setResult(data);
    } catch (err) {
      setError(
        "Unable to reach the analysis service. Please check your connection and try again."
      );
    } finally {
      setIsAnalyzing(false);
    }
  }, [canSubmit, text]);

  return (
    <div className="flex flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto w-full max-w-screen-md">
        {/* Header */}
        <div>
          <h1 className="text-xl font-semibold text-foreground sm:text-2xl flex items-center gap-2">
            <FileCheck className="h-6 w-6" />
            AI Writing Check
          </h1>
          <p className="mt-1 text-sm text-muted-foreground sm:text-base">
            Check your writing for indicators of AI-generated content.
          </p>
        </div>

        {/* Disclaimer banner */}
        <div className="mt-4 rounded-lg border border-border/40 bg-muted/20 p-3">
          <div className="flex items-start gap-2">
            <Info className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
            <p className="text-xs text-muted-foreground leading-relaxed">
              This tool uses AI-based heuristic analysis to estimate the likelihood that text was generated by an AI model.
              It does not compare against a database of published works. Results are indicative, not definitive.
            </p>
          </div>
        </div>

        {/* Submission Form */}
        <div className="mt-6 rounded-xl border border-border bg-card p-6">
          <h2 className="text-lg font-medium text-foreground mb-4">
            New Check
          </h2>

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste your essay, assignment, or any text you want to check..."
            disabled={isAnalyzing}
            className={cn(
              "min-h-[200px] w-full rounded-lg border bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-ring transition-colors resize-y",
              isAnalyzing && "opacity-50 cursor-not-allowed",
              charCount > MAX_TEXT_LENGTH && "border-red-500 focus:ring-red-500"
            )}
          />

          {/* Character / word count */}
          <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-3">
              <span>{wordCount} words</span>
              <span
                className={cn(
                  charCount > 0 && charCount < MIN_TEXT_LENGTH && "text-amber-500",
                  charCount > MAX_TEXT_LENGTH && "text-red-500"
                )}
              >
                {charCount.toLocaleString()} / {MAX_TEXT_LENGTH.toLocaleString()} characters
              </span>
            </div>
            {charCount > 0 && charCount < MIN_TEXT_LENGTH && (
              <span className="text-amber-500">
                Minimum {MIN_TEXT_LENGTH} characters required
              </span>
            )}
          </div>

          {/* Error display */}
          {error && (
            <div className="mt-3 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 p-3">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
                <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
              </div>
            </div>
          )}

          {/* Submit button */}
          <div className="mt-4 flex items-center justify-end">
            <Button
              onClick={handleSubmit}
              disabled={!canSubmit}
              className="gap-2"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analysing...
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  Check Writing
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Result */}
        {result && <ResultDisplay result={result} />}

        {/* Previous Checks */}
        <div className="mt-8">
          <h2 className="text-lg font-medium text-foreground mb-4">
            Previous Checks
          </h2>

          {previousChecks === undefined ? (
            <div className="flex min-h-[120px] items-center justify-center rounded-2xl border border-border/40 bg-muted/20">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : previousChecks.length === 0 ? (
            <div className="flex min-h-[120px] flex-col items-center justify-center rounded-2xl border border-border/40 bg-muted/20">
              <FileText className="h-10 w-10 text-muted-foreground/50" />
              <p className="mt-3 text-center text-sm text-muted-foreground">
                No previous checks yet. Submit text above to get started.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {previousChecks.map((submission: any) => (
                <PreviousCheckCard key={submission._id} submission={submission} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
