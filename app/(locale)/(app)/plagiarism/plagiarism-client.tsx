"use client";

import { useState } from "react";
import {
  Upload,
  FileText,
  AlertTriangle,
  CheckCircle,
  AlertCircle,
  Loader2,
  ExternalLink,
  MessageSquare,
  Clock,
  Trash2,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface RecentReport {
  id: string;
  similarityScore: number;
  riskLevel: string;
  createdAt: string;
  textPreview: string;
}

interface Source {
  url: string;
  title: string;
  matchPercentage: number;
  matchedText: string;
}

interface PlagiarismResult {
  similarityScore: number;
  riskLevel: "low" | "medium" | "high";
  sources: Source[];
  highlightedText: string;
}

interface PlagiarismClientProps {
  recentReports: RecentReport[];
}

export function PlagiarismClient({ recentReports }: PlagiarismClientProps) {
  const [text, setText] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  const [result, setResult] = useState<PlagiarismResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCheck = async () => {
    if (!text.trim()) return;

    setIsChecking(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch("/api/plagiarism", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });

      if (!response.ok) {
        throw new Error("Failed to check plagiarism");
      }

      const data = await response.json();
      setResult(data);
    } catch {
      setError("An error occurred while checking for plagiarism. Please try again.");
    } finally {
      setIsChecking(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // For now, just read text files. PDF/DOCX would need additional processing
    if (file.type === "text/plain") {
      const reader = new FileReader();
      reader.onload = (event) => {
        setText(event.target?.result as string);
      };
      reader.readAsText(file);
    } else {
      setError("Currently only .txt files are supported. PDF and DOCX support coming soon.");
    }
  };

  const getRiskIcon = (level: string) => {
    switch (level) {
      case "low":
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case "medium":
        return <AlertTriangle className="h-5 w-5 text-yellow-500" />;
      case "high":
        return <AlertCircle className="h-5 w-5 text-red-500" />;
      default:
        return null;
    }
  };

  const getRiskColour = (level: string) => {
    switch (level) {
      case "low":
        return "text-green-500 bg-green-500/10 border-green-500/20";
      case "medium":
        return "text-yellow-500 bg-yellow-500/10 border-yellow-500/20";
      case "high":
        return "text-red-500 bg-red-500/10 border-red-500/20";
      default:
        return "text-muted-foreground bg-muted border-border";
    }
  };

  return (
    <div className="mt-6 space-y-6 sm:mt-8">
      {/* Input area */}
      <div className="rounded-2xl border border-border bg-card p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">Check Your Work</h2>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground">
            <Upload className="h-4 w-4" />
            Upload file
            <input
              type="file"
              accept=".txt,.pdf,.docx"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste your essay, assignment, or any text you want to check for plagiarism..."
          rows={10}
          className="mt-4 w-full resize-none rounded-xl border border-border bg-background px-4 py-3 text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        />

        <div className="mt-4 flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {text.length} characters • {text.split(/\s+/).filter(Boolean).length} words
          </p>
          <button
            type="button"
            onClick={handleCheck}
            disabled={!text.trim() || isChecking}
            className={`flex items-center gap-2 rounded-lg px-6 py-2.5 text-sm font-medium transition ${
              text.trim() && !isChecking
                ? "bg-primary text-primary-foreground hover:bg-primary/90"
                : "cursor-not-allowed bg-muted text-muted-foreground"
            }`}
          >
            {isChecking ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Checking...
              </>
            ) : (
              <>
                <FileText className="h-4 w-4" />
                Run Plagiarism Check
              </>
            )}
          </button>
        </div>
      </div>

      {/* Error message */}
      {error && (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4">
          <p className="text-sm text-red-500">{error}</p>
        </div>
      )}

      {/* Results */}
      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-6"
          >
            {/* Summary */}
            <div className="rounded-2xl border border-border bg-card p-6">
              <h2 className="text-lg font-semibold text-foreground">Results</h2>

              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                {/* Similarity score */}
                <div className="rounded-xl border border-border p-4 text-center">
                  <p className="text-sm text-muted-foreground">Similarity Score</p>
                  <p className="mt-1 text-3xl font-bold text-foreground">
                    {result.similarityScore}%
                  </p>
                </div>

                {/* Risk level */}
                <div className={`rounded-xl border p-4 text-center ${getRiskColour(result.riskLevel)}`}>
                  <p className="text-sm opacity-80">Risk Level</p>
                  <div className="mt-1 flex items-center justify-center gap-2">
                    {getRiskIcon(result.riskLevel)}
                    <span className="text-xl font-bold capitalize">{result.riskLevel}</span>
                  </div>
                </div>

                {/* Sources found */}
                <div className="rounded-xl border border-border p-4 text-center">
                  <p className="text-sm text-muted-foreground">Sources Found</p>
                  <p className="mt-1 text-3xl font-bold text-foreground">
                    {result.sources.length}
                  </p>
                </div>
              </div>
            </div>

            {/* Detected sources */}
            {result.sources.length > 0 && (
              <div className="rounded-2xl border border-border bg-card p-6">
                <h2 className="text-lg font-semibold text-foreground">Detected Sources</h2>
                <div className="mt-4 space-y-3">
                  {result.sources.map((source, index) => (
                    <div
                      key={index}
                      className="rounded-xl border border-border p-4"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <a
                            href={source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 font-medium text-foreground hover:text-primary"
                          >
                            {source.title}
                            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                          </a>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {source.matchPercentage}% match
                          </p>
                        </div>
                      </div>
                      <div className="mt-3 rounded-lg bg-muted/50 p-3">
                        <p className="text-sm italic text-muted-foreground">
                          &quot;{source.matchedText}&quot;
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-wrap gap-3">
              <a
                href={`/chat?context=${encodeURIComponent("Please help me rewrite this passage to be more original: " + text.slice(0, 500))}`}
                className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                <MessageSquare className="h-4 w-4" />
                Rewrite with AI
              </a>
              <button
                type="button"
                onClick={() => {
                  setText("");
                  setResult(null);
                }}
                className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
              >
                <Trash2 className="h-4 w-4" />
                Clear & Start Over
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Recent checks */}
      {recentReports.length > 0 && !result && (
        <div className="rounded-2xl border border-border bg-card p-6">
          <h2 className="text-lg font-semibold text-foreground">Your Recent Checks</h2>
          <div className="mt-4 space-y-3">
            {recentReports.map((report) => (
              <div
                key={report.id}
                className="flex items-center justify-between gap-4 rounded-xl border border-border p-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-foreground">{report.textPreview}</p>
                  <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(report.createdAt).toLocaleDateString("en-GB")}
                    </span>
                    <span>{report.similarityScore}% similarity</span>
                  </div>
                </div>
                <div className={`rounded-full border px-3 py-1 text-xs font-medium capitalize ${getRiskColour(report.riskLevel)}`}>
                  {report.riskLevel}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
