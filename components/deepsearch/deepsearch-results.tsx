"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  FileText, 
  BookOpen, 
  Link2, 
  ChevronDown, 
  ChevronUp,
  ExternalLink,
  Copy,
  Check,
  AlertCircle,
  Sparkles,
  Clock,
  Database,
} from "lucide-react";
import { cn } from "@/lib/utils";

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

interface DeepSearchResultsProps {
  result: DeepSearchResult;
  query: string;
}

export function DeepSearchResults({ result, query }: DeepSearchResultsProps) {
  const [activeTab, setActiveTab] = useState<"summary" | "analysis" | "citations">("summary");
  const [expandedCitation, setExpandedCitation] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const handleCopyCitation = async (citation: Citation) => {
    const text = `${citation.title}. ${citation.url}`;
    await navigator.clipboard.writeText(text);
    setCopiedId(citation.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const confidenceColors = {
    high: "text-green-600 bg-green-50 dark:text-green-400 dark:bg-green-950",
    medium: "text-yellow-600 bg-yellow-50 dark:text-yellow-400 dark:bg-yellow-950",
    low: "text-red-600 bg-red-50 dark:text-red-400 dark:bg-red-950",
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full space-y-6"
    >
      {/* Query Header */}
      <div className="rounded-2xl border border-border bg-muted/30 p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-400 to-orange-600">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm text-muted-foreground">Research query</p>
            <p className="text-base font-medium text-foreground">{query}</p>
          </div>
        </div>
      </div>

      {/* Metadata Bar */}
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Database className="h-4 w-4" />
          <span>{result.metadata.sourcesUsed} sources used</span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Clock className="h-4 w-4" />
          <span>{((result.durationMs || 0) / 1000).toFixed(1)}s</span>
        </div>
        <div className={cn(
          "flex items-center gap-2 rounded-full px-2.5 py-0.5 text-xs font-medium",
          confidenceColors[result.metadata.confidenceLevel]
        )}>
          <span className="capitalize">{result.metadata.confidenceLevel} confidence</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-border">
        <div className="flex gap-1">
          {[
            { id: "summary" as const, label: "Summary", icon: FileText },
            { id: "analysis" as const, label: "Detailed Analysis", icon: BookOpen },
            { id: "citations" as const, label: `Citations (${result.citations.length})`, icon: Link2 },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors",
                activeTab === tab.id
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <AnimatePresence mode="wait">
        {activeTab === "summary" && (
          <motion.div
            key="summary"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 10 }}
            className="space-y-4"
          >
            <div className="prose prose-sm dark:prose-invert max-w-none">
              <div className="rounded-2xl border border-border bg-background p-6">
                <h3 className="mt-0 flex items-center gap-2 text-lg font-semibold">
                  <FileText className="h-5 w-5 text-primary" />
                  Key Findings
                </h3>
                <div className="whitespace-pre-wrap text-foreground leading-relaxed">
                  {result.summary}
                </div>
              </div>
            </div>

            {/* Limitations */}
            {result.metadata.limitations && result.metadata.limitations.length > 0 && (
              <div className="rounded-xl border border-yellow-200 bg-yellow-50 p-4 dark:border-yellow-900 dark:bg-yellow-950/50">
                <div className="flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 shrink-0 text-yellow-600 dark:text-yellow-400" />
                  <div>
                    <p className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
                      Research Limitations
                    </p>
                    <ul className="mt-2 space-y-1 text-sm text-yellow-700 dark:text-yellow-300">
                      {result.metadata.limitations.map((limitation, i) => (
                        <li key={i}>• {limitation}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        )}

        {activeTab === "analysis" && (
          <motion.div
            key="analysis"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 10 }}
            className="space-y-4"
          >
            <div className="prose prose-sm dark:prose-invert max-w-none">
              <div className="rounded-2xl border border-border bg-background p-6">
                <h3 className="mt-0 flex items-center gap-2 text-lg font-semibold">
                  <BookOpen className="h-5 w-5 text-primary" />
                  Detailed Analysis
                </h3>
                <div className="whitespace-pre-wrap text-foreground leading-relaxed">
                  {result.analysis}
                </div>
              </div>
            </div>

            {/* Query Decomposition */}
            {result.metadata.queryDecomposition.length > 1 && (
              <div className="rounded-xl border border-border bg-muted/30 p-4">
                <p className="text-sm font-medium text-muted-foreground mb-2">
                  Research sub-queries explored:
                </p>
                <ul className="space-y-1 text-sm text-foreground">
                  {result.metadata.queryDecomposition.map((q, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-primary font-medium">{i + 1}.</span>
                      {q}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </motion.div>
        )}

        {activeTab === "citations" && (
          <motion.div
            key="citations"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 10 }}
            className="space-y-3"
          >
            {result.citations.length === 0 ? (
              <div className="rounded-xl border border-border bg-muted/30 p-8 text-center">
                <Link2 className="mx-auto h-8 w-8 text-muted-foreground" />
                <p className="mt-2 text-sm text-muted-foreground">No citations available</p>
              </div>
            ) : (
              result.citations.map((citation) => (
                <div
                  key={citation.id}
                  className="rounded-xl border border-border bg-background overflow-hidden"
                >
                  <button
                    onClick={() => setExpandedCitation(
                      expandedCitation === citation.id ? null : citation.id
                    )}
                    className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
                        {citation.id}
                      </span>
                      <div className="min-w-0">
                        <p className="font-medium text-foreground truncate">
                          {citation.title}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground capitalize">
                            {citation.sourceType}
                          </span>
                          {citation.authors && citation.authors.length > 0 && (
                            <span className="text-xs text-muted-foreground truncate">
                              {citation.authors.join(", ")}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    {expandedCitation === citation.id ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                    )}
                  </button>

                  <AnimatePresence>
                    {expandedCitation === citation.id && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="border-t border-border bg-muted/20 p-4 space-y-3">
                          {citation.snippet && (
                            <p className="text-sm text-muted-foreground">
                              {citation.snippet}
                            </p>
                          )}
                          <div className="flex items-center gap-2">
                            <a
                              href={citation.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1.5 text-sm text-primary hover:underline"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              Open source
                            </a>
                            <button
                              onClick={() => handleCopyCitation(citation)}
                              className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
                            >
                              {copiedId === citation.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-green-500" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  Copy citation
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
