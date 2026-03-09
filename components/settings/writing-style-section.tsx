"use client";

import { useState, useCallback } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { PenLine, Loader2, Trash2 } from "lucide-react";

export function WritingStyleSection() {
  const styleProfile = useQuery(api.styleProfiles.getMyStyleProfile);
  const deleteProfile = useMutation(api.styleProfiles.deleteMyStyleProfile);

  const [isAnalysing, setIsAnalysing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [writingSample, setWritingSample] = useState("");
  const [showInput, setShowInput] = useState(false);

  const handleAnalyse = useCallback(async () => {
    if (!writingSample.trim() || writingSample.trim().length < 200) {
      setError("Please provide a writing sample of at least 200 characters.");
      return;
    }

    setIsAnalysing(true);
    setError(null);

    try {
      const res = await fetch("/api/style-analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ writingSample: writingSample.trim() }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        const msg =
          data?.error?.message || data?.message || "Analysis failed. Please try again.";
        setError(msg);
        return;
      }

      // Success — clear input and hide form
      setWritingSample("");
      setShowInput(false);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsAnalysing(false);
    }
  }, [writingSample]);

  const handleDelete = useCallback(async () => {
    setIsDeleting(true);
    setError(null);
    try {
      await deleteProfile();
    } catch {
      setError("Failed to delete style profile. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  }, [deleteProfile]);

  const hasProfile = styleProfile && styleProfile._id;

  return (
    <section id="writing-style" className="rounded-xl border border-border bg-card p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <PenLine className="h-5 w-5 text-muted-foreground" />
          <h2 className="text-lg font-medium text-foreground">Writing Style</h2>
        </div>
      </div>

      <p className="text-sm text-muted-foreground mb-4">
        Analyse a sample of your writing so the AI can match your natural style. This is
        optional and can be removed at any time.
      </p>

      {/* Status */}
      <div className="mb-4 rounded-lg border border-border bg-muted/30 px-4 py-3">
        {styleProfile === undefined ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : hasProfile ? (
          <div className="space-y-2">
            <p className="text-sm text-foreground font-medium">
              Last analysed:{" "}
              <span className="font-normal text-muted-foreground">
                {new Date(styleProfile.analysedAt).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </span>
            </p>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded-md bg-muted px-2 py-1">
                Tone: {styleProfile.writingTone}
              </span>
              <span className="rounded-md bg-muted px-2 py-1">
                Voice: {styleProfile.academicVoice}
              </span>
              <span className="rounded-md bg-muted px-2 py-1">
                Vocabulary: {styleProfile.vocabularyComplexity}
              </span>
              <span className="rounded-md bg-muted px-2 py-1">
                Formality: {styleProfile.formalityLevel}/5
              </span>
              {styleProfile.referencingStyle !== "unknown" &&
                styleProfile.referencingStyle !== "none" && (
                  <span className="rounded-md bg-muted px-2 py-1">
                    References: {styleProfile.referencingStyle.toUpperCase()}
                  </span>
                )}
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Not analysed</p>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="mb-4 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3">
          <p className="text-sm text-destructive">{error}</p>
        </div>
      )}

      {/* Writing sample input */}
      {showInput && (
        <div className="mb-4 space-y-3">
          <label htmlFor="writing-sample" className="block text-sm font-medium text-foreground">
            Paste a sample of your writing
          </label>
          <p className="text-xs text-muted-foreground">
            This should be your own academic writing (e.g. an essay, report, or coursework
            excerpt). Minimum 200 characters. Your sample is analysed once and never stored.
          </p>
          <textarea
            id="writing-sample"
            value={writingSample}
            onChange={(e) => setWritingSample(e.target.value)}
            placeholder="Paste your writing sample here…"
            rows={8}
            maxLength={10000}
            disabled={isAnalysing}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50 resize-y"
          />
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              {writingSample.length.toLocaleString()} / 10,000 characters
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowInput(false);
                  setWritingSample("");
                  setError(null);
                }}
                disabled={isAnalysing}
                className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-muted transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAnalyse}
                disabled={isAnalysing || writingSample.trim().length < 200}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {isAnalysing && <Loader2 className="h-4 w-4 animate-spin" />}
                {isAnalysing ? "Analysing…" : "Analyse"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Actions */}
      {!showInput && (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setShowInput(true);
              setError(null);
            }}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            {hasProfile ? "Re-analyse my writing" : "Analyse my writing"}
          </button>
          {hasProfile && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={isDeleting}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              {isDeleting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              Remove style profile
            </button>
          )}
        </div>
      )}
    </section>
  );
}
