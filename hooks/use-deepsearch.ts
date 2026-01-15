"use client";

import { useState, useCallback } from "react";

export type SearchDepth = "quick" | "standard" | "exhaustive";
export type SourceType = "web" | "academic" | "government" | "mixed";
export type ProgressStage = "decomposing" | "searching" | "filtering" | "synthesizing" | "citing";

interface Citation {
  id: number;
  title: string;
  url: string;
  sourceType: string;
  authors?: string[];
  publishedDate?: string;
  snippet?: string;
}

interface DeepSearchResult {
  summary: string;
  analysis: string;
  citations: Citation[];
  metadata: {
    queryDecomposition: string[];
    sourcesSearched: number;
    sourcesUsed: number;
    confidenceLevel: "high" | "medium" | "low";
    limitations?: string[];
  };
  durationMs?: number;
}

interface DeepSearchProgress {
  stage: ProgressStage;
  message: string;
}

interface UseDeepSearchReturn {
  result: DeepSearchResult | null;
  query: string;
  isLoading: boolean;
  error: string | null;
  progress: DeepSearchProgress | null;
  runSearch: (query: string, depth: SearchDepth, sources: SourceType) => Promise<void>;
  reset: () => void;
}

const STAGE_MESSAGES: Record<ProgressStage, string> = {
  decomposing: "Analysing your research question...",
  searching: "Searching sources...",
  filtering: "Evaluating source quality...",
  synthesizing: "Synthesising research findings...",
  citing: "Formatting citations...",
};

export function useDeepSearch(): UseDeepSearchReturn {
  const [result, setResult] = useState<DeepSearchResult | null>(null);
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<DeepSearchProgress | null>(null);

  const simulateProgress = useCallback((depth: SearchDepth) => {
    const stages: ProgressStage[] = ["decomposing", "searching", "filtering", "synthesizing", "citing"];
    const baseDelay = depth === "quick" ? 2500 : depth === "standard" ? 5000 : 8000;
    
    stages.forEach((stage, index) => {
      setTimeout(() => {
        setProgress({
          stage,
          message: STAGE_MESSAGES[stage],
        });
      }, baseDelay * index);
    });
  }, []);

  const runSearch = useCallback(async (
    searchQuery: string,
    depth: SearchDepth,
    sources: SourceType
  ) => {
    setIsLoading(true);
    setError(null);
    setResult(null);
    setQuery(searchQuery);
    
    // Start progress simulation
    setProgress({
      stage: "decomposing",
      message: STAGE_MESSAGES.decomposing,
    });
    simulateProgress(depth);

    try {
      const response = await fetch("/api/deepsearch", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          query: searchQuery,
          depth,
          sources,
          citationStyle: "apa",
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        
        if (response.status === 401) {
          throw new Error("Please sign in to use DeepSearch.");
        }
        if (response.status === 402) {
          throw new Error("An active subscription is required to use DeepSearch.");
        }
        if (response.status === 429) {
          throw new Error("You've reached your DeepSearch credit limit for this period.");
        }
        
        throw new Error(errorData.error || "Failed to run DeepSearch. Please try again.");
      }

      const data = await response.json();
      setResult(data);
      setProgress(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
      setProgress(null);
    } finally {
      setIsLoading(false);
    }
  }, [simulateProgress]);

  const reset = useCallback(() => {
    setResult(null);
    setQuery("");
    setError(null);
    setProgress(null);
  }, []);

  return {
    result,
    query,
    isLoading,
    error,
    progress,
    runSearch,
    reset,
  };
}
