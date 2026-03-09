"use client";

import { useState, useEffect, useMemo } from "react";
import { OpenRouterBalanceCard } from "@/components/admin/OpenRouterBalanceCard";
import { Server, Search, AlertCircle, ChevronLeft, ChevronRight } from "lucide-react";

interface OpenRouterModel {
  id: string;
  name: string;
  context_length?: number;
  pricing?: {
    prompt?: string;
    completion?: string;
  };
}

interface OpenRouterData {
  balance: {
    creditBalanceUsd: number;
    usedUsd: number;
    totalUsd: number;
  };
  models: OpenRouterModel[];
  totalModels: number;
}

const ROWS_PER_PAGE = 50;

function formatPrice(priceString: string | undefined): string {
  if (!priceString) return "—";
  const parsed = parseFloat(priceString);
  if (isNaN(parsed)) return "—";
  const per1M = parsed * 1_000_000;
  return `$${per1M.toFixed(2)}`;
}

export default function AdminProvidersPage() {
  const [data, setData] = useState<OpenRouterData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    async function fetchData() {
      try {
        const response = await fetch("/api/admin/openrouter");
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const result = await response.json();
        setData(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load data");
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const filteredModels = useMemo(() => {
    if (!data?.models) return [];
    const query = searchQuery.toLowerCase();
    return data.models.filter((model) =>
      model.id.toLowerCase().includes(query) ||
      model.name.toLowerCase().includes(query)
    );
  }, [data?.models, searchQuery]);

  // Reset to page 1 when search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const totalPages = Math.ceil(filteredModels.length / ROWS_PER_PAGE);
  const startIndex = (currentPage - 1) * ROWS_PER_PAGE;
  const displayModels = filteredModels.slice(startIndex, startIndex + ROWS_PER_PAGE);

  return (
    <div className="min-h-screen bg-background px-6 py-10">
      <header className="mb-8 space-y-2">
        <div className="flex items-center gap-3">
          <Server className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold text-foreground">Providers</h1>
        </div>
        <p className="text-muted-foreground">
          View AI provider configurations and balances.
        </p>
      </header>

      <div className="mb-8">
        <OpenRouterBalanceCard />
      </div>


      <div className="rounded-xl border border-border bg-card p-6">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-semibold">OpenRouter Models</h2>
          {data && (
            <span className="text-sm text-muted-foreground">
              {data.totalModels} models available
            </span>
          )}
        </div>

        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search models by name or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-10 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
        </div>

        {loading && (
          <div className="py-12 text-center">
            <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
            <p className="mt-4 text-sm text-muted-foreground">Loading models...</p>
          </div>
        )}

        {error && (
          <div className="flex flex-col items-center justify-center py-12">
            <AlertCircle className="mb-3 h-10 w-10 text-red-500" />
            <p className="text-sm font-medium text-foreground">Failed to load models</p>
            <p className="text-xs text-muted-foreground">{error}</p>
          </div>
        )}

        {!loading && !error && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    <th className="pb-3 text-left text-xs font-medium text-muted-foreground">
                      Model Name
                    </th>
                    <th className="pb-3 text-left text-xs font-medium text-muted-foreground">
                      Model ID
                    </th>
                    <th className="pb-3 text-right text-xs font-medium text-muted-foreground">
                      Context Length
                    </th>
                    <th className="pb-3 text-right text-xs font-medium text-muted-foreground">
                      Prompt Price (per 1M tokens)
                    </th>
                    <th className="pb-3 text-right text-xs font-medium text-muted-foreground">
                      Completion Price (per 1M tokens)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {displayModels.map((model) => (
                    <tr
                      key={model.id}
                      className="border-b border-border/50 last:border-0"
                    >
                      <td className="py-3 text-sm font-medium text-foreground">
                        {model.name}
                      </td>
                      <td className="py-3 text-sm text-muted-foreground">
                        {model.id}
                      </td>
                      <td className="py-3 text-right text-sm text-muted-foreground">
                        {model.context_length?.toLocaleString() ?? "—"}
                      </td>
                      <td className="py-3 text-right text-sm font-mono text-foreground">
                        {formatPrice(model.pricing?.prompt)}
                      </td>
                      <td className="py-3 text-right text-sm font-mono text-foreground">
                        {formatPrice(model.pricing?.completion)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {displayModels.length === 0 && (
              <div className="py-12 text-center">
                <p className="text-sm text-muted-foreground">
                  No models found matching &quot;{searchQuery}&quot;
                </p>
              </div>
            )}

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
                <p className="text-sm text-muted-foreground">
                  Showing {startIndex + 1}–{Math.min(startIndex + ROWS_PER_PAGE, filteredModels.length)} of {filteredModels.length} models
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </button>
                  <span className="text-sm text-muted-foreground">
                    Page {currentPage} of {totalPages}
                  </span>
                  <button
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
