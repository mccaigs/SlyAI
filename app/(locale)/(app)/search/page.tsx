"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Search, History, RotateCcw, Sparkles } from "lucide-react";
import { DeepSearchInput, DeepSearchResults, DeepSearchProgress } from "@/components/deepsearch";
import { useDeepSearch } from "@/hooks/use-deepsearch";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function SearchPage() {
  const { result, query, isLoading, error, progress, runSearch, reset } = useDeepSearch();

  return (
    <div className="flex flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto w-full max-w-screen-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-6 sm:mb-8">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-orange-400 to-orange-600">
                <Search className="h-5 w-5 text-white" />
              </div>
              <h1 className="text-xl font-semibold text-foreground sm:text-2xl">DeepSearch</h1>
            </div>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base max-w-2xl">
              Run research-grade queries with structured analysis and citations. 
              DeepSearch is slower and more deliberate than chat—designed for students, academics, and professionals.
            </p>
          </div>
          
          {result && (
            <Button
              variant="outline"
              size="sm"
              onClick={reset}
              className="shrink-0 gap-2"
            >
              <RotateCcw className="h-4 w-4" />
              New Search
            </Button>
          )}
        </div>

        {/* Main Content Area */}
        <AnimatePresence mode="wait">
          {!result && !isLoading && (
            <motion.div
              key="input"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              {/* Input Form */}
              <div className="rounded-2xl border border-border bg-background p-6 shadow-sm">
                <DeepSearchInput
                  onSubmit={runSearch}
                  isLoading={isLoading}
                />
              </div>

              {/* Error Display */}
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-xl border border-destructive/50 bg-destructive/10 p-4"
                >
                  <p className="text-sm text-destructive">{error}</p>
                </motion.div>
              )}

              {/* Feature Highlights */}
              <div className="grid gap-4 sm:grid-cols-3">
                {[
                  {
                    icon: Sparkles,
                    title: "Research-Grade",
                    description: "Multi-step analysis with source verification and citation mapping.",
                  },
                  {
                    icon: Search,
                    title: "Citation-First",
                    description: "Every major claim is mapped to a source. No hallucinated references.",
                  },
                  {
                    icon: History,
                    title: "Persistent Results",
                    description: "Your research runs are saved for future reference and re-runs.",
                  },
                ].map((feature) => (
                  <div
                    key={feature.title}
                    className="rounded-xl border border-border/50 bg-muted/20 p-4"
                  >
                    <feature.icon className="h-5 w-5 text-primary mb-2" />
                    <h3 className="text-sm font-medium text-foreground">{feature.title}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">{feature.description}</p>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {isLoading && progress && (
            <motion.div
              key="progress"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="py-12"
            >
              <DeepSearchProgress
                stage={progress.stage}
                message={progress.message}
              />
            </motion.div>
          )}

          {result && !isLoading && (
            <motion.div
              key="results"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <DeepSearchResults result={result} query={query} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
