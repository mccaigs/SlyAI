"use client";

import { useState } from "react";
import { useQuery, useMutation, useAction } from "convex/react";
import { Loader2, Database, Zap } from "lucide-react";

import { api } from "@/convex/_generated/api";
import {
  ComparisonMatrix,
  type PlanComparisonMatrixData,
} from "@/components/admin/plans/ComparisonMatrix";

export default function AdminPlansPage() {
  const [seedModelsLoading, setSeedModelsLoading] = useState(false);
  const [seedModelsResult, setSeedModelsResult] = useState<string | null>(null);
  const [seedTopupLoading, setSeedTopupLoading] = useState(false);
  const [seedTopupResult, setSeedTopupResult] = useState<string | null>(null);

  const matrixData = useQuery(api.adminPlans.getPlanComparisonMatrix, {
    currency: "GBP",
  }) as PlanComparisonMatrixData | undefined;

  const seedModels = useMutation(api.adminMutations.seedCuratedModels.seedCuratedModels);
  const seedTopup = useAction(api.adminMutations.seedCreditTopupProducts.seedCreditTopupProducts);

  async function handleSeedModels() {
    setSeedModelsLoading(true);
    setSeedModelsResult(null);
    try {
      const result = await seedModels({});
      setSeedModelsResult(
        `Models: +${result.planModels.inserted} inserted, ${result.planModels.updated} updated, ${result.planModels.deleted} deleted. Governance: +${result.governance.inserted} inserted, ${result.governance.updated} updated, ${result.governance.deleted} deleted.`
      );
    } catch (err) {
      setSeedModelsResult(`Error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSeedModelsLoading(false);
    }
  }

  async function handleSeedTopup() {
    setSeedTopupLoading(true);
    setSeedTopupResult(null);
    try {
      const result = await seedTopup({});
      const created = result.results.filter((r) => r.status === "created").length;
      const skipped = result.results.filter((r) => r.status === "skipped").length;
      setSeedTopupResult(`Top-up products: ${created} created, ${skipped} already seeded.`);
    } catch (err) {
      setSeedTopupResult(`Error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSeedTopupLoading(false);
    }
  }

  if (matrixData === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="bg-background px-6 py-10">
      <header className="mb-6 space-y-2">
        <h1 className="text-3xl font-bold text-foreground">Plans</h1>
        <p className="text-muted-foreground">
          Edit pricing, model access, features, and limits from a single comparison matrix.
        </p>
      </header>

      {/* Admin seed actions */}
      <div className="mb-6 flex flex-wrap gap-3">
        <div className="flex flex-col gap-1">
          <button
            onClick={handleSeedModels}
            disabled={seedModelsLoading}
            className="flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
          >
            {seedModelsLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Database className="h-4 w-4" />
            )}
            Seed Curated Models
          </button>
          {seedModelsResult && (
            <p className="text-xs text-muted-foreground max-w-xs">{seedModelsResult}</p>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <button
            onClick={handleSeedTopup}
            disabled={seedTopupLoading}
            className="flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
          >
            {seedTopupLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Zap className="h-4 w-4" />
            )}
            Seed Top-up Products
          </button>
          {seedTopupResult && (
            <p className="text-xs text-muted-foreground max-w-xs">{seedTopupResult}</p>
          )}
        </div>
      </div>

      <ComparisonMatrix data={matrixData} />
    </div>
  );
}
