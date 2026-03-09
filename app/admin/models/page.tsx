"use client";

import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Loader2, CheckCircle, XCircle, Server, DollarSign, Hash, Power, Settings, Sprout } from "lucide-react";

interface AdminModel {
  modelId: string;
  provider: string;
  enabled: boolean;
  plans: {
    planSlug: string;
    planName: string;
    priority: number;
    enabled: boolean;
    maxTokens?: number;
    monthlyCapUsd?: number;
  }[];
  usage: {
    monthUsd: number;
    totalTokens: number;
  };
}

export default function AdminModelsPage() {
  const [showDisabled, setShowDisabled] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const models = useQuery(api.adminModels.getAdminModels, { includeDisabled: showDisabled }) as AdminModel[] | undefined;
  const seedModels = useMutation(api.adminMutations.seedCuratedModels.seedCuratedModels);

  if (models === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background px-6 py-10">
      <header className="mb-8 space-y-2">
        <h1 className="text-3xl font-bold text-foreground">AI Models</h1>
        <p className="text-muted-foreground">
          Manage AI models and their plan associations.
        </p>
      </header>

      <div className="mb-6 flex items-center gap-4">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={showDisabled}
            onChange={(e) => setShowDisabled(e.target.checked)}
            className="rounded border-border"
          />
          Show disabled models
        </label>
        <button
          onClick={async () => {
            setIsSeeding(true);
            try {
              const result = await seedModels({});
              alert(
                `Seed complete!\n\nPlan models: ${result.planModels.inserted} inserted, ${result.planModels.updated} updated, ${result.planModels.deleted} deleted\nGovernance: ${result.governance.inserted} inserted, ${result.governance.updated} updated, ${result.governance.deleted} deleted`
              );
              window.location.reload();
            } catch (error) {
              alert(error instanceof Error ? error.message : "Seed failed");
            } finally {
              setIsSeeding(false);
            }
          }}
          disabled={isSeeding}
          className="ml-auto flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
        >
          {isSeeding ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sprout className="h-4 w-4" />
          )}
          {isSeeding ? "Seeding..." : "Seed Curated Models"}
        </button>
      </div>

      <div className="grid gap-6">
        {models.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-8 text-center">
            <p className="text-muted-foreground">No AI models found.</p>
          </div>
        ) : (
          models.map((model) => (
            <ModelCard key={model.modelId} model={model} />
          ))
        )}
      </div>
    </div>
  );
}

function ModelCard({ model }: { model: AdminModel }) {
  return (
    <div className={`rounded-xl border bg-card p-6 ${model.enabled ? "border-border" : "border-border/50 opacity-60"}`}>
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-semibold text-foreground">{model.modelId}</h2>
            <StatusBadge enabled={model.enabled} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">Provider: {model.provider}</p>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Server className="h-4 w-4" />
          {model.provider}
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex items-center gap-2 text-sm">
          <DollarSign className="h-4 w-4 text-muted-foreground" />
          <span className="text-muted-foreground">Month Usage:</span>
          <span className="font-medium">${model.usage.monthUsd.toFixed(2)}</span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Hash className="h-4 w-4 text-muted-foreground" />
          <span className="text-muted-foreground">Total Tokens:</span>
          <span className="font-medium">{model.usage.totalTokens.toLocaleString()}</span>
        </div>
      </div>

      {model.plans.length > 0 && (
        <div className="mt-6 border-t border-border pt-4">
          <h3 className="mb-3 text-sm font-medium text-foreground">Plan Associations</h3>
          <div className="flex flex-wrap gap-2">
            {model.plans.map((plan) => (
              <PlanBadge key={plan.planSlug} plan={plan} modelId={model.modelId} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ enabled }: { enabled: boolean }) {
  if (enabled) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700 dark:bg-green-900/30 dark:text-green-300">
        <CheckCircle className="h-3 w-3" />
        Enabled
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-400">
      <XCircle className="h-3 w-3" />
      Disabled
    </span>
  );
}

function PlanBadge({ plan, modelId }: { plan: AdminModel["plans"][0]; modelId: string }) {
  const [showConfirm, setShowConfirm] = useState(false);
  const [showEditLimits, setShowEditLimits] = useState(false);
  const [isToggling, setIsToggling] = useState(false);
  const toggleModel = useMutation(api.adminMutations.modelManagement.togglePlanModelEnabled);

  const handleToggle = async () => {
    setIsToggling(true);
    try {
      const result = await toggleModel({
        planId: plan.planSlug,
        aiModelId: modelId,
        enabled: !plan.enabled,
      });
      
      if (result.success) {
        alert(result.message);
        setShowConfirm(false);
        window.location.reload();
      }
    } catch (error) {
      alert(error instanceof Error ? error.message : "Failed to toggle model");
    } finally {
      setIsToggling(false);
    }
  };

  return (
    <>
      <div
        className={`rounded-lg border px-3 py-2 text-xs ${
          plan.enabled
            ? "border-border bg-muted"
            : "border-border/50 bg-muted/50 opacity-60"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-medium">{plan.planName}</span>
            <span className="text-muted-foreground">(P{plan.priority})</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setShowEditLimits(true)}
              disabled={isToggling}
              className="rounded p-1 transition-colors hover:bg-background disabled:opacity-50"
              title="Edit limits and budget cap"
            >
              <Settings className="h-3 w-3 text-blue-600 dark:text-blue-400" />
            </button>
            <button
              onClick={() => setShowConfirm(true)}
              disabled={isToggling}
              className="rounded p-1 transition-colors hover:bg-background disabled:opacity-50"
              title={plan.enabled ? "Disable model for this plan" : "Enable model for this plan"}
            >
              <Power className={`h-3 w-3 ${
                plan.enabled 
                  ? "text-green-600 dark:text-green-400" 
                  : "text-gray-400"
              }`} />
            </button>
          </div>
        </div>
        {plan.monthlyCapUsd !== undefined && (
          <div className="mt-1 text-muted-foreground">
            Cap: ${plan.monthlyCapUsd.toFixed(2)}
          </div>
        )}
        {plan.maxTokens && (
          <div className="mt-1 text-muted-foreground">
            Max: {plan.maxTokens}t/req
          </div>
        )}
      </div>

      {showEditLimits && (
        <EditLimitsModal
          plan={plan}
          modelId={modelId}
          onClose={() => setShowEditLimits(false)}
        />
      )}

      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="rounded-xl border border-border bg-card p-6 shadow-lg" style={{ maxWidth: "400px" }}>
            <h3 className="text-lg font-semibold text-foreground">
              {plan.enabled ? "Disable" : "Enable"} Model?
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              {plan.enabled ? "Disable" : "Enable"} <strong>{modelId}</strong> for plan <strong>{plan.planName}</strong>?
            </p>
            {!plan.enabled && (
              <p className="mt-2 text-xs text-muted-foreground">
                This will make the model available for this plan.
              </p>
            )}
            {plan.enabled && (
              <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">
                Warning: This will prevent users on this plan from using this model.
              </p>
            )}
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => setShowConfirm(false)}
                disabled={isToggling}
                className="flex-1 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleToggle}
                disabled={isToggling}
                className={`flex-1 rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors disabled:opacity-50 ${
                  plan.enabled
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-green-600 hover:bg-green-700"
                }`}
              >
                {isToggling ? "Saving..." : plan.enabled ? "Disable" : "Enable"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function EditLimitsModal({
  plan,
  modelId,
  onClose,
}: {
  plan: AdminModel["plans"][0];
  modelId: string;
  onClose: () => void;
}) {
  const [isSaving, setIsSaving] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);
  
  // Token limits state
  const [maxTokens, setMaxTokens] = useState<string>(
    plan.maxTokens !== undefined ? plan.maxTokens.toString() : ""
  );
  const [dailyTokenLimit, setDailyTokenLimit] = useState<string>("");
  const [monthlyTokenLimit, setMonthlyTokenLimit] = useState<string>("");
  
  // Budget cap state (stored as cents, displayed as dollars)
  const [monthlyCapUsd, setMonthlyCapUsd] = useState<string>(
    plan.monthlyCapUsd !== undefined ? (plan.monthlyCapUsd / 100).toFixed(2) : ""
  );

  const updateTokenLimits = useMutation(api.adminMutations.planLimits.updatePlanModelTokenLimits);
  const updateBudgetCap = useMutation(api.adminMutations.planLimits.updatePlanModelBudgetCap);

  const handleSave = async () => {
    setIsSaving(true);
    setWarnings([]);
    const allWarnings: string[] = [];

    try {
      // Update token limits if any changed
      const hasTokenChanges =
        maxTokens !== (plan.maxTokens !== undefined ? plan.maxTokens.toString() : "") ||
        dailyTokenLimit !== "" ||
        monthlyTokenLimit !== "";

      if (hasTokenChanges) {
        const result = await updateTokenLimits({
          planId: plan.planSlug,
          aiModelId: modelId,
          maxTokens: maxTokens === "" ? null : parseInt(maxTokens),
          dailyTokenLimit: dailyTokenLimit === "" ? null : parseInt(dailyTokenLimit),
          monthlyTokenLimit: monthlyTokenLimit === "" ? null : parseInt(monthlyTokenLimit),
        });

        if (result.warnings && result.warnings.length > 0) {
          allWarnings.push(...result.warnings);
        }
      }

      // Update budget cap if changed
      const currentCapDollars = plan.monthlyCapUsd !== undefined ? (plan.monthlyCapUsd / 100).toFixed(2) : "";
      if (monthlyCapUsd !== currentCapDollars) {
        const capCents = monthlyCapUsd === "" ? null : Math.round(parseFloat(monthlyCapUsd) * 100);
        
        const result = await updateBudgetCap({
          planId: plan.planSlug,
          aiModelId: modelId,
          monthlyCapUsd: capCents,
        });

        if (result.warnings && result.warnings.length > 0) {
          allWarnings.push(...result.warnings);
        }
      }

      if (allWarnings.length > 0) {
        setWarnings(allWarnings);
        setTimeout(() => {
          alert("Limits updated with warnings:\n\n" + allWarnings.join("\n"));
          window.location.reload();
        }, 100);
      } else {
        alert("Limits updated successfully");
        window.location.reload();
      }
    } catch (error) {
      alert(error instanceof Error ? error.message : "Failed to update limits");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-lg">
        <h3 className="text-lg font-semibold text-foreground">Edit Limits</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          <strong>{modelId}</strong> on plan <strong>{plan.planName}</strong>
        </p>

        <div className="mt-4 space-y-4">
          {/* Token Limits Section */}
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-foreground">Token Limits</h4>
            
            <div>
              <label className="block text-xs text-muted-foreground">
                Max Tokens per Request
              </label>
              <input
                type="number"
                value={maxTokens}
                onChange={(e) => setMaxTokens(e.target.value)}
                placeholder="Unlimited"
                min="0"
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>

            <div>
              <label className="block text-xs text-muted-foreground">
                Daily Token Limit
              </label>
              <input
                type="number"
                value={dailyTokenLimit}
                onChange={(e) => setDailyTokenLimit(e.target.value)}
                placeholder="Unlimited"
                min="0"
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>

            <div>
              <label className="block text-xs text-muted-foreground">
                Monthly Token Limit
              </label>
              <input
                type="number"
                value={monthlyTokenLimit}
                onChange={(e) => setMonthlyTokenLimit(e.target.value)}
                placeholder="Unlimited"
                min="0"
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>
          </div>

          {/* Budget Cap Section */}
          <div className="space-y-3 border-t border-border pt-4">
            <h4 className="text-sm font-medium text-foreground">Budget Cap</h4>
            
            <div>
              <label className="block text-xs text-muted-foreground">
                Monthly Budget Cap (USD)
              </label>
              <input
                type="number"
                value={monthlyCapUsd}
                onChange={(e) => setMonthlyCapUsd(e.target.value)}
                placeholder="Unlimited"
                min="0"
                step="0.01"
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Leave empty for unlimited. Enter as dollars (e.g., 50.00 for $50).
              </p>
            </div>
          </div>

          {/* Warnings Display */}
          {warnings.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/30">
              <p className="text-xs font-medium text-amber-800 dark:text-amber-200">
                Warnings:
              </p>
              <ul className="mt-1 space-y-1 text-xs text-amber-700 dark:text-amber-300">
                {warnings.map((warning, i) => (
                  <li key={i}>• {warning}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Info Box */}
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-900 dark:bg-blue-950/30">
            <p className="text-xs text-blue-800 dark:text-blue-200">
              <strong>Note:</strong> Empty fields will remove limits (unlimited). Negative values are not allowed.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-6 flex gap-2">
          <button
            onClick={onClose}
            disabled={isSaving}
            className="flex-1 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
          >
            {isSaving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}
