"use client";

import { useState, useCallback } from "react";
import {
  RefreshCw,
  Expand,
  Minimize2,
  BookOpen,
  Loader2,
  Check,
  X,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

type WriterAction = "rewrite" | "expand" | "simplify" | "cite";

interface WriterAIToolbarProps {
  selectedText: string;
  onApply: (result: string) => void;
}

const ACTIONS: { id: WriterAction; label: string; icon: typeof RefreshCw; description: string }[] = [
  { id: "rewrite", label: "Rewrite", icon: RefreshCw, description: "Rephrase for clarity" },
  { id: "expand", label: "Expand", icon: Expand, description: "Add depth and detail" },
  { id: "simplify", label: "Simplify", icon: Minimize2, description: "Make clearer and concise" },
  { id: "cite", label: "Cite", icon: BookOpen, description: "Suggest citation points" },
];

export function WriterAIToolbar({ selectedText, onApply }: WriterAIToolbarProps) {
  const [loading, setLoading] = useState(false);
  const [activeAction, setActiveAction] = useState<WriterAction | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAction = useCallback(
    async (action: WriterAction) => {
      if (loading) return;
      setActiveAction(action);
      setLoading(true);
      setPreview(null);
      setError(null);

      try {
        const res = await fetch("/api/writer/assist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, selectedText }),
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.message || `Request failed (${res.status})`);
        }

        const data = await res.json();
        setPreview(data.result);
      } catch (err) {
        setError(err instanceof Error ? err.message : "AI assistance failed. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [loading, selectedText]
  );

  const handleApply = useCallback(() => {
    if (preview) {
      onApply(preview);
      setPreview(null);
      setActiveAction(null);
    }
  }, [preview, onApply]);

  const handleDismiss = useCallback(() => {
    setPreview(null);
    setActiveAction(null);
    setError(null);
  }, []);

  return (
    <div className="border-b border-border bg-muted/30 px-4 py-2 shrink-0">
      {/* Action buttons row */}
      {!preview && !loading && (
        <div className="flex items-center gap-2 flex-wrap">
          <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground mr-1">
            <Sparkles className="h-3.5 w-3.5" />
            AI Assist
          </span>
          {ACTIONS.map((action) => (
            <button
              key={action.id}
              onClick={() => handleAction(action.id)}
              title={action.description}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors",
                "border border-border bg-background text-foreground hover:bg-primary/10 hover:border-primary/30 hover:text-primary"
              )}
            >
              <action.icon className="h-3.5 w-3.5" />
              {action.label}
            </button>
          ))}
          <span className="text-xs text-muted-foreground ml-auto">
            {selectedText.length > 50
              ? `"${selectedText.slice(0, 50)}…"`
              : `"${selectedText}"`}
          </span>
        </div>
      )}

      {/* Loading state */}
      {loading && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>
            {activeAction === "rewrite" && "Rewriting…"}
            {activeAction === "expand" && "Expanding…"}
            {activeAction === "simplify" && "Simplifying…"}
            {activeAction === "cite" && "Suggesting citations…"}
          </span>
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-destructive">{error}</span>
          <button
            onClick={handleDismiss}
            className="rounded-md p-1 text-muted-foreground hover:text-foreground hover:bg-muted transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Preview state */}
      {preview && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Preview ({activeAction})
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={handleApply}
                className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition"
              >
                <Check className="h-3.5 w-3.5" />
                Apply
              </button>
              <button
                onClick={handleDismiss}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition"
              >
                <X className="h-3.5 w-3.5" />
                Dismiss
              </button>
            </div>
          </div>
          <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm text-foreground leading-relaxed max-h-48 overflow-y-auto">
            {preview}
          </div>
        </div>
      )}
    </div>
  );
}
