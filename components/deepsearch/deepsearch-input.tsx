"use client";

import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { Search, Loader2, ChevronDown, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export type SearchDepth = "quick" | "standard" | "exhaustive";
export type SourceType = "web" | "academic" | "government" | "mixed";

interface DeepSearchInputProps {
  onSubmit: (query: string, depth: SearchDepth, sources: SourceType) => void;
  isLoading: boolean;
  disabled?: boolean;
}

const DEPTH_OPTIONS: Array<{ value: SearchDepth; label: string; description: string }> = [
  { value: "quick", label: "Quick", description: "Fast results, fewer sources (~15s)" },
  { value: "standard", label: "Standard", description: "Balanced depth and speed (~30s)" },
  { value: "exhaustive", label: "Exhaustive", description: "Comprehensive research (~60s)" },
];

const SOURCE_OPTIONS: Array<{ value: SourceType; label: string; description: string }> = [
  { value: "mixed", label: "Mixed", description: "All source types combined" },
  { value: "academic", label: "Academic", description: "Scholarly journals and papers" },
  { value: "government", label: "Government", description: "Official publications and data" },
  { value: "web", label: "Web", description: "Reputable websites and news" },
];

export function DeepSearchInput({ onSubmit, isLoading, disabled }: DeepSearchInputProps) {
  const [query, setQuery] = useState("");
  const [depth, setDepth] = useState<SearchDepth>("standard");
  const [sources, setSources] = useState<SourceType>("mixed");
  const [depthOpen, setDepthOpen] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "auto";
      textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`;
    }
  }, [query]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!query.trim() || isLoading || disabled) return;
    onSubmit(query.trim(), depth, sources);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="w-full space-y-4">
      <div className="relative">
        <textarea
          ref={textareaRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask a research-grade question (e.g. What are the long-term economic effects of universal basic income?)"
          rows={3}
          disabled={isLoading || disabled}
          className={cn(
            "w-full resize-none rounded-2xl border border-border bg-background px-4 py-4 pr-12",
            "text-base placeholder:text-muted-foreground",
            "focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary",
            "disabled:opacity-50 disabled:cursor-not-allowed",
            "min-h-[100px] max-h-[200px]"
          )}
        />
        <div className="absolute bottom-3 right-3">
          <Search className="h-5 w-5 text-muted-foreground" />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Depth Selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setDepthOpen(!depthOpen);
                setSourcesOpen(false);
              }}
              className={cn(
                "flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2",
                "text-sm hover:bg-muted transition-colors",
                depthOpen && "ring-2 ring-primary/20 border-primary"
              )}
            >
              <span className="text-muted-foreground">Depth:</span>
              <span className="font-medium">
                {DEPTH_OPTIONS.find(o => o.value === depth)?.label}
              </span>
              <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", depthOpen && "rotate-180")} />
            </button>
            
            {depthOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setDepthOpen(false)} />
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="absolute left-0 top-full z-50 mt-1 w-64 rounded-xl border border-border bg-background p-1 shadow-lg"
                >
                  {DEPTH_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => {
                        setDepth(option.value);
                        setDepthOpen(false);
                      }}
                      className={cn(
                        "flex w-full items-start gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-muted",
                        depth === option.value && "bg-muted"
                      )}
                    >
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center">
                        {depth === option.value && <Check className="h-4 w-4 text-primary" />}
                      </div>
                      <div>
                        <p className="text-sm font-medium">{option.label}</p>
                        <p className="text-xs text-muted-foreground">{option.description}</p>
                      </div>
                    </button>
                  ))}
                </motion.div>
              </>
            )}
          </div>

          {/* Sources Selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setSourcesOpen(!sourcesOpen);
                setDepthOpen(false);
              }}
              className={cn(
                "flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2",
                "text-sm hover:bg-muted transition-colors",
                sourcesOpen && "ring-2 ring-primary/20 border-primary"
              )}
            >
              <span className="text-muted-foreground">Sources:</span>
              <span className="font-medium">
                {SOURCE_OPTIONS.find(o => o.value === sources)?.label}
              </span>
              <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", sourcesOpen && "rotate-180")} />
            </button>
            
            {sourcesOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setSourcesOpen(false)} />
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="absolute left-0 top-full z-50 mt-1 w-64 rounded-xl border border-border bg-background p-1 shadow-lg"
                >
                  {SOURCE_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => {
                        setSources(option.value);
                        setSourcesOpen(false);
                      }}
                      className={cn(
                        "flex w-full items-start gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-muted",
                        sources === option.value && "bg-muted"
                      )}
                    >
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center">
                        {sources === option.value && <Check className="h-4 w-4 text-primary" />}
                      </div>
                      <div>
                        <p className="text-sm font-medium">{option.label}</p>
                        <p className="text-xs text-muted-foreground">{option.description}</p>
                      </div>
                    </button>
                  ))}
                </motion.div>
              </>
            )}
          </div>
        </div>

        <Button
          type="submit"
          disabled={!query.trim() || isLoading || disabled}
          size="lg"
          className="gap-2"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Researching...
            </>
          ) : (
            <>
              <Search className="h-4 w-4" />
              Run DeepSearch
            </>
          )}
        </Button>
      </div>

      <p className="text-center text-xs text-muted-foreground">
        Press <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium">⌘</kbd> + <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium">Enter</kbd> to search
      </p>
    </form>
  );
}
