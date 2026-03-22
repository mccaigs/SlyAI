"use client";

/**
 * StudentlyAI Sheets — AI Actions Panel
 *
 * A slide-over panel that integrates AI directly into the spreadsheet:
 * - Ask AI about the current selection
 * - Explain formulas
 * - Generate a table from natural language
 * - Clean/transform data
 * - Chart suggestions
 *
 * Uses the existing StudentlyAI ChatAction for AI execution.
 * Respects plan limits via the standard enforcement path.
 */

import { useState, useCallback } from "react";
import { X, Sparkles, Loader2, Send, Copy, Check } from "lucide-react";
import type { CellData } from "@/lib/sheets/formula-engine";
import { cellKey, parseCellRef } from "@/lib/sheets/formula-engine";

interface AiPanelProps {
    isOpen: boolean;
    onClose: () => void;
    action: string;
    selectedRange: { start: string; end: string } | null;
    cells: Record<string, CellData>;
    onApplyResult: (cells: Record<string, CellData>) => void;
}

const ACTION_LABELS: Record<string, { title: string; placeholder: string; description: string }> = {
    ask_selection: {
        title: "Ask AI about selection",
        placeholder: "e.g. What does this data show? Summarise the trends...",
        description: "Ask a question about the selected cells. AI will analyse the data and provide insights.",
    },
    explain_formula: {
        title: "Explain formula",
        placeholder: "AI will explain the formula in the active cell...",
        description: "Get a plain-English explanation of the formula in the selected cell.",
    },
    generate_table: {
        title: "Generate table from text",
        placeholder: "e.g. Monthly revenue for Q1 2025 with columns for Month, Revenue, Growth%...",
        description: "Describe the table you want and AI will generate the data.",
    },
    clean_data: {
        title: "Clean this data",
        placeholder: "e.g. Remove duplicates, standardise formats, fix typos...",
        description: "AI will analyse and clean the selected data range.",
    },
    chart_suggestion: {
        title: "Chart suggestion",
        placeholder: "AI will suggest the best chart type for your data...",
        description: "Get a recommendation for how best to visualise the selected data.",
    },
};

export function AiPanel({ isOpen, onClose, action, selectedRange, cells, onApplyResult }: AiPanelProps) {
    const [prompt, setPrompt] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [result, setResult] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);

    const actionInfo = ACTION_LABELS[action] || ACTION_LABELS.ask_selection;

    // Build context from selected cells
    const getSelectionContext = useCallback(() => {
        if (!selectedRange) return "No cells selected.";

        const start = parseCellRef(selectedRange.start);
        const end = parseCellRef(selectedRange.end);
        if (!start || !end) return `Cell ${selectedRange.start}: ${cells[selectedRange.start]?.value || "(empty)"}`;

        const minCol = Math.min(start.col, end.col);
        const maxCol = Math.max(start.col, end.col);
        const minRow = Math.min(start.row, end.row);
        const maxRow = Math.max(start.row, end.row);

        const rows: string[] = [];
        // Header row
        const headers = [""];
        for (let c = minCol; c <= maxCol; c++) {
            headers.push(cellKey(c, 0).replace(/\d+/, ""));
        }

        for (let r = minRow; r <= maxRow; r++) {
            const cols: string[] = [String(r + 1)];
            for (let c = minCol; c <= maxCol; c++) {
                const key = cellKey(c, r);
                const cell = cells[key];
                const val = cell?.formula || cell?.value || "";
                cols.push(val);
            }
            rows.push(cols.join("\t"));
        }
        return `Selected range ${selectedRange.start}:${selectedRange.end}:\n${rows.join("\n")}`;
    }, [selectedRange, cells]);

    const handleSubmit = useCallback(async () => {
        // AI integration is coming in a future update.
        // The panel UI and selection context are ready — wiring to the
        // live AI pipeline is the remaining step.
    }, []);

    const handleCopy = useCallback(() => {
        if (result) {
            navigator.clipboard.writeText(result);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    }, [result]);

    if (!isOpen) return null;

    return (
        <div className="flex flex-col w-80 border-l border-border bg-card/50 backdrop-blur-sm shrink-0 animate-in slide-in-from-right-5 duration-200">
            {/* Header */}
            <div className="flex items-center justify-between p-3 border-b border-border">
                <div className="flex items-center gap-2">
                    <div className="flex items-center justify-center w-6 h-6 rounded-md bg-primary/10">
                        <Sparkles className="w-3.5 h-3.5 text-primary" />
                    </div>
                    <h3 className="text-sm font-semibold text-foreground">{actionInfo.title}</h3>
                </div>
                <button
                    onClick={onClose}
                    className="rounded-md p-1 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                    <X className="w-4 h-4" />
                </button>
            </div>

            {/* Coming soon banner */}
            <div className="mx-3 mt-2 mb-1 rounded-lg bg-primary/10 border border-primary/20 px-3 py-2 text-xs text-primary">
                AI features are coming soon — this will be available at launch.
            </div>

            {/* Description */}
            <p className="px-3 py-2 text-xs text-muted-foreground border-b border-border/50">
                {actionInfo.description}
            </p>

            {/* Input area */}
            <div className="p-3">
                <div className="relative">
                    <textarea
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        placeholder={actionInfo.placeholder}
                        className="w-full h-20 resize-none rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition"
                        onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                                e.preventDefault();
                                handleSubmit();
                            }
                        }}
                    />
                    <button
                        onClick={handleSubmit}
                        disabled
                        className="absolute bottom-2 right-2 rounded-md p-1.5 bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
                        title="Coming soon"
                    >
                        {isLoading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                            <Send className="w-3.5 h-3.5" />
                        )}
                    </button>
                </div>

                {/* Selection info */}
                {selectedRange && (
                    <div className="mt-2 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                        <span className="px-1.5 py-0.5 rounded bg-muted font-mono">
                            {selectedRange.start === selectedRange.end
                                ? selectedRange.start
                                : `${selectedRange.start}:${selectedRange.end}`}
                        </span>
                        selected
                    </div>
                )}
            </div>

            {/* Result */}
            {(result || error) && (
                <div className="flex-1 overflow-auto p-3 border-t border-border">
                    {error ? (
                        <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 text-xs text-destructive">
                            {error}
                        </div>
                    ) : result ? (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Result</span>
                                <button
                                    onClick={handleCopy}
                                    className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                                >
                                    {copied ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
                                    {copied ? "Copied" : "Copy"}
                                </button>
                            </div>
                            <div className="rounded-lg bg-muted/50 p-3 text-xs text-foreground whitespace-pre-wrap leading-relaxed">
                                {result}
                            </div>
                        </div>
                    ) : null}
                </div>
            )}
        </div>
    );
}
