"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation } from "convex/react";
import { Loader2, Save } from "lucide-react";

import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EditableCell, type ModelCellValue } from "./EditableCell";

type MatrixPlan = {
  slug: string;
  name: string;
  monthlyPrice: number | null;
  monthlyCredits: number | null;
  isHighlighted: boolean;
  isPublic: boolean;
};

type MatrixModelRow = {
  modelId: string;
  plans: {
    planSlug: string;
    enabled: boolean;
    multiplier: number;
    maxTokensPerRequest: number | null;
  }[];
};

type MatrixFeatureRow = {
  featureSlug: string;
  plans: {
    planSlug: string;
    enabled: boolean;
  }[];
};

type MatrixLimitRow = {
  key: string;
  label: string;
  type: "number" | "toggle";
  plans: {
    planSlug: string;
    value: number | boolean | null;
  }[];
};

export type PlanComparisonMatrixData = {
  currency: string;
  internalUnitUsd: number;
  plans: MatrixPlan[];
  models: MatrixModelRow[];
  features: MatrixFeatureRow[];
  limits: MatrixLimitRow[];
};

type PricingDraft = {
  monthlyPrice: number | null;
  monthlyCredits: number | null;
  isHighlighted: boolean;
  isPublic: boolean;
};

type LimitDraft = {
  chatResponsesPerMonth: number | null;
  agentInvocationsPerMonth: number | null;
  fileUploadsPerMonth: number | null;
  storageLimitMb: number | null;
  deepSearchEnabled: boolean;
};

type DraftState = {
  pricingByPlan: Record<string, PricingDraft>;
  modelByCell: Record<string, ModelCellValue>;
  featureByCell: Record<string, boolean>;
  limitsByPlan: Record<string, LimitDraft>;
};

const LIMIT_KEYS = [
  "chatResponsesPerMonth",
  "agentInvocationsPerMonth",
  "fileUploadsPerMonth",
  "storageLimitMb",
  "deepSearchEnabled",
] as const;
const GBP_SYMBOL = "\u00A3";

type LimitKey = (typeof LIMIT_KEYS)[number];

function isLimitKey(key: string): key is LimitKey {
  return (LIMIT_KEYS as readonly string[]).includes(key);
}

function cellKey(...parts: string[]): string {
  return parts.join("::");
}

function createDefaultLimitDraft(): LimitDraft {
  return {
    chatResponsesPerMonth: null,
    agentInvocationsPerMonth: null,
    fileUploadsPerMonth: null,
    storageLimitMb: null,
    deepSearchEnabled: false,
  };
}

function buildDraftState(data: PlanComparisonMatrixData): DraftState {
  const pricingByPlan: DraftState["pricingByPlan"] = {};
  const modelByCell: DraftState["modelByCell"] = {};
  const featureByCell: DraftState["featureByCell"] = {};
  const limitsByPlan: DraftState["limitsByPlan"] = {};

  for (const plan of data.plans) {
    pricingByPlan[plan.slug] = {
      monthlyPrice: plan.monthlyPrice,
      monthlyCredits: plan.monthlyCredits,
      isHighlighted: plan.isHighlighted,
      isPublic: plan.isPublic,
    };
    limitsByPlan[plan.slug] = createDefaultLimitDraft();
  }

  for (const model of data.models) {
    for (const cell of model.plans) {
      modelByCell[cellKey(cell.planSlug, model.modelId)] = {
        enabled: cell.enabled,
        multiplier: cell.multiplier,
        maxTokensPerRequest: cell.maxTokensPerRequest,
      };
    }
  }

  for (const feature of data.features) {
    for (const cell of feature.plans) {
      featureByCell[cellKey(cell.planSlug, feature.featureSlug)] = cell.enabled;
    }
  }

  for (const limit of data.limits) {
    if (!isLimitKey(limit.key)) {
      continue;
    }
    for (const cell of limit.plans) {
      const target = limitsByPlan[cell.planSlug] ?? createDefaultLimitDraft();
      if (limit.key === "deepSearchEnabled") {
        target.deepSearchEnabled = cell.value === true;
      } else {
        target[limit.key] = typeof cell.value === "number" ? cell.value : null;
      }
      limitsByPlan[cell.planSlug] = target;
    }
  }

  return {
    pricingByPlan,
    modelByCell,
    featureByCell,
    limitsByPlan,
  };
}

function cloneDraftState(state: DraftState): DraftState {
  return {
    pricingByPlan: Object.fromEntries(
      Object.entries(state.pricingByPlan).map(([planSlug, value]) => [
        planSlug,
        { ...value },
      ]),
    ),
    modelByCell: Object.fromEntries(
      Object.entries(state.modelByCell).map(([keyPart, value]) => [
        keyPart,
        { ...value },
      ]),
    ),
    featureByCell: { ...state.featureByCell },
    limitsByPlan: Object.fromEntries(
      Object.entries(state.limitsByPlan).map(([planSlug, value]) => [
        planSlug,
        { ...value },
      ]),
    ),
  };
}

function arePricingEqual(a: PricingDraft, b: PricingDraft): boolean {
  return (
    a.monthlyPrice === b.monthlyPrice &&
    a.monthlyCredits === b.monthlyCredits &&
    a.isHighlighted === b.isHighlighted &&
    a.isPublic === b.isPublic
  );
}

function areModelsEqual(a: ModelCellValue, b: ModelCellValue): boolean {
  return (
    a.enabled === b.enabled &&
    a.multiplier === b.multiplier &&
    a.maxTokensPerRequest === b.maxTokensPerRequest
  );
}

function areLimitsEqual(a: LimitDraft, b: LimitDraft): boolean {
  return (
    a.chatResponsesPerMonth === b.chatResponsesPerMonth &&
    a.agentInvocationsPerMonth === b.agentInvocationsPerMonth &&
    a.fileUploadsPerMonth === b.fileUploadsPerMonth &&
    a.storageLimitMb === b.storageLimitMb &&
    a.deepSearchEnabled === b.deepSearchEnabled
  );
}

function formatMoney(value: number, symbol: string): string {
  return `${symbol}${value.toFixed(2)}`;
}

function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

export function ComparisonMatrix({ data }: { data: PlanComparisonMatrixData }) {
  const saveMatrix = useMutation(api.adminMutations.planMatrix.savePlanComparisonMatrix);

  const [draft, setDraft] = useState<DraftState>(() => buildDraftState(data));
  const [baseline, setBaseline] = useState<DraftState>(() => buildDraftState(data));
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const next = buildDraftState(data);
    setDraft(next);
    setBaseline(next);
    setStatusMessage(null);
    setErrorMessage(null);
  }, [data]);

  const changePayload = useMemo(() => {
    const pricing: Array<{
      planSlug: string;
      monthlyPrice?: number | null;
      monthlyCredits?: number | null;
      isHighlighted?: boolean;
      isPublic?: boolean;
    }> = [];

    const modelAccess: Array<{
      planSlug: string;
      modelId: string;
      enabled?: boolean;
      multiplier?: number | null;
      maxTokensPerRequest?: number | null;
    }> = [];

    const featureToggles: Array<{
      planSlug: string;
      featureSlug: string;
      enabled: boolean;
    }> = [];

    const limits: Array<{
      planSlug: string;
      chatResponsesPerMonth?: number | null;
      agentInvocationsPerMonth?: number | null;
      fileUploadsPerMonth?: number | null;
      storageLimitMb?: number | null;
      deepSearchEnabled?: boolean;
    }> = [];

    for (const plan of data.plans) {
      const current = draft.pricingByPlan[plan.slug];
      const original = baseline.pricingByPlan[plan.slug];
      if (!current || !original || arePricingEqual(current, original)) {
        continue;
      }

      const patch: {
        planSlug: string;
        monthlyPrice?: number | null;
        monthlyCredits?: number | null;
        isHighlighted?: boolean;
        isPublic?: boolean;
      } = { planSlug: plan.slug };

      if (current.monthlyPrice !== original.monthlyPrice) {
        patch.monthlyPrice = current.monthlyPrice;
      }
      if (current.monthlyCredits !== original.monthlyCredits) {
        patch.monthlyCredits = current.monthlyCredits;
      }
      if (current.isHighlighted !== original.isHighlighted) {
        patch.isHighlighted = current.isHighlighted;
      }
      if (current.isPublic !== original.isPublic) {
        patch.isPublic = current.isPublic;
      }
      pricing.push(patch);
    }

    for (const model of data.models) {
      for (const planCell of model.plans) {
        const keyPart = cellKey(planCell.planSlug, model.modelId);
        const current = draft.modelByCell[keyPart];
        const original = baseline.modelByCell[keyPart];
        if (!current || !original || areModelsEqual(current, original)) {
          continue;
        }

        const patch: {
          planSlug: string;
          modelId: string;
          enabled?: boolean;
          multiplier?: number | null;
          maxTokensPerRequest?: number | null;
        } = {
          planSlug: planCell.planSlug,
          modelId: model.modelId,
        };

        if (current.enabled !== original.enabled) {
          patch.enabled = current.enabled;
        }
        if (current.multiplier !== original.multiplier) {
          patch.multiplier = current.multiplier;
        }
        if (current.maxTokensPerRequest !== original.maxTokensPerRequest) {
          patch.maxTokensPerRequest = current.maxTokensPerRequest;
        }

        modelAccess.push(patch);
      }
    }

    for (const feature of data.features) {
      for (const planCell of feature.plans) {
        const keyPart = cellKey(planCell.planSlug, feature.featureSlug);
        const current = draft.featureByCell[keyPart];
        const original = baseline.featureByCell[keyPart];
        if (typeof current !== "boolean" || current === original) {
          continue;
        }
        featureToggles.push({
          planSlug: planCell.planSlug,
          featureSlug: feature.featureSlug,
          enabled: current,
        });
      }
    }

    for (const plan of data.plans) {
      const current = draft.limitsByPlan[plan.slug];
      const original = baseline.limitsByPlan[plan.slug];
      if (!current || !original || areLimitsEqual(current, original)) {
        continue;
      }

      const patch: {
        planSlug: string;
        chatResponsesPerMonth?: number | null;
        agentInvocationsPerMonth?: number | null;
        fileUploadsPerMonth?: number | null;
        storageLimitMb?: number | null;
        deepSearchEnabled?: boolean;
      } = { planSlug: plan.slug };

      if (current.chatResponsesPerMonth !== original.chatResponsesPerMonth) {
        patch.chatResponsesPerMonth = current.chatResponsesPerMonth;
      }
      if (current.agentInvocationsPerMonth !== original.agentInvocationsPerMonth) {
        patch.agentInvocationsPerMonth = current.agentInvocationsPerMonth;
      }
      if (current.fileUploadsPerMonth !== original.fileUploadsPerMonth) {
        patch.fileUploadsPerMonth = current.fileUploadsPerMonth;
      }
      if (current.storageLimitMb !== original.storageLimitMb) {
        patch.storageLimitMb = current.storageLimitMb;
      }
      if (current.deepSearchEnabled !== original.deepSearchEnabled) {
        patch.deepSearchEnabled = current.deepSearchEnabled;
      }

      limits.push(patch);
    }

    return {
      pricing,
      modelAccess,
      featureToggles,
      limits,
    };
  }, [baseline, data.features, data.limits, data.models, data.plans, draft]);

  const hasUnsavedChanges =
    changePayload.pricing.length > 0 ||
    changePayload.modelAccess.length > 0 ||
    changePayload.featureToggles.length > 0 ||
    changePayload.limits.length > 0;

  const updatePricingCell = (
    planSlug: string,
    patch: Partial<PricingDraft>,
  ) => {
    setDraft((current) => ({
      ...current,
      pricingByPlan: {
        ...current.pricingByPlan,
        [planSlug]: {
          ...current.pricingByPlan[planSlug],
          ...patch,
        },
      },
    }));
  };

  const updateModelCell = (
    planSlug: string,
    modelId: string,
    nextValue: ModelCellValue,
  ) => {
    const keyPart = cellKey(planSlug, modelId);
    setDraft((current) => ({
      ...current,
      modelByCell: {
        ...current.modelByCell,
        [keyPart]: nextValue,
      },
    }));
  };

  const updateFeatureCell = (
    planSlug: string,
    featureSlug: string,
    nextValue: boolean,
  ) => {
    const keyPart = cellKey(planSlug, featureSlug);
    setDraft((current) => ({
      ...current,
      featureByCell: {
        ...current.featureByCell,
        [keyPart]: nextValue,
      },
    }));
  };

  const updateLimitCell = (
    planSlug: string,
    keyPart: LimitKey,
    nextValue: number | boolean | null,
  ) => {
    setDraft((current) => {
      const currentPlan = current.limitsByPlan[planSlug] ?? createDefaultLimitDraft();
      const nextPlan = { ...currentPlan };

      if (keyPart === "deepSearchEnabled") {
        nextPlan.deepSearchEnabled = nextValue === true;
      } else {
        nextPlan[keyPart] = typeof nextValue === "number" ? nextValue : null;
      }

      return {
        ...current,
        limitsByPlan: {
          ...current.limitsByPlan,
          [planSlug]: nextPlan,
        },
      };
    });
  };

  const handleSave = async () => {
    if (!hasUnsavedChanges || isSaving) {
      return;
    }

    setIsSaving(true);
    setStatusMessage(null);
    setErrorMessage(null);

    try {
      const result = await saveMatrix({
        currency: data.currency,
        pricing: changePayload.pricing,
        modelAccess: changePayload.modelAccess,
        featureToggles: changePayload.featureToggles,
        limits: changePayload.limits,
      });

      setBaseline(cloneDraftState(draft));
      setStatusMessage(
        `Saved ${result.changes.plans + result.changes.prices + result.changes.models + result.changes.features + result.changes.limits} changes.`,
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Failed to save plan matrix changes.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const firstColumnClass =
    "sticky left-0 z-20 min-w-[250px] bg-card font-medium text-foreground shadow-[4px_0_6px_-2px_rgba(0,0,0,0.3)]";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-muted-foreground">
          {hasUnsavedChanges
            ? "Unsaved changes highlighted in orange."
            : "No unsaved changes."}
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={!hasUnsavedChanges || isSaving}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
            hasUnsavedChanges
              ? "bg-primary text-primary-foreground hover:bg-primary/90"
              : "bg-muted text-muted-foreground",
            (isSaving || !hasUnsavedChanges) && "cursor-not-allowed opacity-70",
          )}
        >
          {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save All Changes
        </button>
      </div>

      {errorMessage && (
        <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          {errorMessage}
        </div>
      )}
      {statusMessage && (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
          {statusMessage}
        </div>
      )}

      <div className="relative rounded-xl border border-border bg-card overflow-x-auto">
        <Table className="min-w-[1100px]">
          <TableHeader className="sticky top-0 z-40">
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="sticky left-0 z-50 min-w-[250px] bg-muted/40 shadow-[4px_0_6px_-2px_rgba(0,0,0,0.3)]">
                Feature
              </TableHead>
              {data.plans.map((plan) => (
                <TableHead key={plan.slug} className="min-w-[260px] text-center">
                  <div className="font-semibold text-foreground">{plan.name}</div>
                  <div className="text-xs text-muted-foreground">{plan.slug}</div>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>

          <TableBody>
            <TableRow className="bg-muted/20 hover:bg-muted/20">
              <TableCell colSpan={data.plans.length + 1} className="py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Pricing
              </TableCell>
            </TableRow>

            <TableRow>
              <TableCell className={firstColumnClass}>
                Monthly Price ({GBP_SYMBOL})
              </TableCell>
              {data.plans.map((plan) => {
                const current = draft.pricingByPlan[plan.slug];
                const original = baseline.pricingByPlan[plan.slug];
                const changed = current.monthlyPrice !== original.monthlyPrice;
                return (
                  <TableCell key={`${plan.slug}-monthlyPrice`} className="align-top">
                    <EditableCell
                      kind="number"
                      min={0}
                      step={0.01}
                      value={current.monthlyPrice}
                      changed={changed}
                      onChange={(value) => updatePricingCell(plan.slug, { monthlyPrice: value })}
                    />
                  </TableCell>
                );
              })}
            </TableRow>

            <TableRow>
              <TableCell className={firstColumnClass}>Monthly Credits</TableCell>
              {data.plans.map((plan) => {
                const current = draft.pricingByPlan[plan.slug];
                const original = baseline.pricingByPlan[plan.slug];
                const changed = current.monthlyCredits !== original.monthlyCredits;
                return (
                  <TableCell key={`${plan.slug}-monthlyCredits`} className="align-top">
                    <EditableCell
                      kind="number"
                      min={0}
                      step={1}
                      value={current.monthlyCredits}
                      changed={changed}
                      onChange={(value) => updatePricingCell(plan.slug, { monthlyCredits: value })}
                    />
                  </TableCell>
                );
              })}
            </TableRow>

            <TableRow>
              <TableCell className={firstColumnClass}>Highlighted</TableCell>
              {data.plans.map((plan) => {
                const current = draft.pricingByPlan[plan.slug];
                const original = baseline.pricingByPlan[plan.slug];
                const changed = current.isHighlighted !== original.isHighlighted;
                return (
                  <TableCell key={`${plan.slug}-highlighted`} className="align-top">
                    <EditableCell
                      kind="toggle"
                      value={current.isHighlighted}
                      changed={changed}
                      onChange={(value) => updatePricingCell(plan.slug, { isHighlighted: value })}
                    />
                  </TableCell>
                );
              })}
            </TableRow>

            <TableRow>
              <TableCell className={firstColumnClass}>Public</TableCell>
              {data.plans.map((plan) => {
                const current = draft.pricingByPlan[plan.slug];
                const original = baseline.pricingByPlan[plan.slug];
                const changed = current.isPublic !== original.isPublic;
                return (
                  <TableCell key={`${plan.slug}-public`} className="align-top">
                    <EditableCell
                      kind="toggle"
                      value={current.isPublic}
                      changed={changed}
                      onChange={(value) => updatePricingCell(plan.slug, { isPublic: value })}
                    />
                  </TableCell>
                );
              })}
            </TableRow>

            <TableRow className="bg-muted/20 hover:bg-muted/20">
              <TableCell colSpan={data.plans.length + 1} className="py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Margin Calculator (Admin)
              </TableCell>
            </TableRow>

            <TableRow>
              <TableCell className={firstColumnClass}>Estimated Internal Cost</TableCell>
              {data.plans.map((plan) => {
                const pricing = draft.pricingByPlan[plan.slug];
                const internalCost =
                  (pricing.monthlyCredits ?? 0) * data.internalUnitUsd;
                return (
                  <TableCell key={`${plan.slug}-internalCost`} className="text-center text-sm font-medium text-muted-foreground">
                    {formatMoney(internalCost, "$")}
                  </TableCell>
                );
              })}
            </TableRow>

            <TableRow>
              <TableCell className={firstColumnClass}>Estimated Margin</TableCell>
              {data.plans.map((plan) => {
                const pricing = draft.pricingByPlan[plan.slug];
                const price = pricing.monthlyPrice ?? 0;
                const internalCost =
                  (pricing.monthlyCredits ?? 0) * data.internalUnitUsd;
                const margin = price - internalCost;
                return (
                  <TableCell
                    key={`${plan.slug}-margin`}
                    className={cn(
                      "text-center text-sm font-semibold",
                      margin >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400",
                    )}
                  >
                    {formatMoney(margin, GBP_SYMBOL)}
                  </TableCell>
                );
              })}
            </TableRow>

            <TableRow>
              <TableCell className={firstColumnClass}>Margin %</TableCell>
              {data.plans.map((plan) => {
                const pricing = draft.pricingByPlan[plan.slug];
                const price = pricing.monthlyPrice ?? 0;
                const internalCost =
                  (pricing.monthlyCredits ?? 0) * data.internalUnitUsd;
                const margin = price - internalCost;
                const marginPct = price > 0 ? (margin / price) * 100 : null;
                return (
                  <TableCell
                    key={`${plan.slug}-marginPct`}
                    className={cn(
                      "text-center text-sm font-semibold",
                      (marginPct ?? 0) >= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-red-600 dark:text-red-400",
                    )}
                  >
                    {marginPct === null ? "n/a" : formatPercent(marginPct)}
                  </TableCell>
                );
              })}
            </TableRow>

            <TableRow className="bg-muted/20 hover:bg-muted/20">
              <TableCell colSpan={data.plans.length + 1} className="py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                AI Model Access
              </TableCell>
            </TableRow>

            {data.models.length === 0 ? (
              <TableRow>
                <TableCell className={firstColumnClass}>Models</TableCell>
                <TableCell colSpan={data.plans.length} className="text-sm text-muted-foreground">
                  No enabled AI models found.
                </TableCell>
              </TableRow>
            ) : (
              data.models.map((model) => (
                <TableRow key={model.modelId}>
                  <TableCell className={firstColumnClass}>{model.modelId}</TableCell>
                  {data.plans.map((plan) => {
                    const keyPart = cellKey(plan.slug, model.modelId);
                    const current = draft.modelByCell[keyPart];
                    const original = baseline.modelByCell[keyPart];
                    const changed = !current || !original ? false : !areModelsEqual(current, original);
                    return (
                      <TableCell key={keyPart} className="align-top">
                        <EditableCell
                          kind="model"
                          value={
                            current ?? {
                              enabled: false,
                              multiplier: 1,
                              maxTokensPerRequest: null,
                            }
                          }
                          changed={changed}
                          onChange={(value) => updateModelCell(plan.slug, model.modelId, value)}
                        />
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))
            )}

            <TableRow className="bg-muted/20 hover:bg-muted/20">
              <TableCell colSpan={data.plans.length + 1} className="py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Feature Toggles
              </TableCell>
            </TableRow>

            {data.features.length === 0 ? (
              <TableRow>
                <TableCell className={firstColumnClass}>Features</TableCell>
                <TableCell colSpan={data.plans.length} className="text-sm text-muted-foreground">
                  No plan features found.
                </TableCell>
              </TableRow>
            ) : (
              data.features.map((feature) => (
                <TableRow key={feature.featureSlug}>
                  <TableCell className={firstColumnClass}>{feature.featureSlug}</TableCell>
                  {data.plans.map((plan) => {
                    const keyPart = cellKey(plan.slug, feature.featureSlug);
                    const current = draft.featureByCell[keyPart] ?? false;
                    const original = baseline.featureByCell[keyPart] ?? false;
                    const changed = current !== original;
                    return (
                      <TableCell key={keyPart} className="align-top">
                        <EditableCell
                          kind="toggle"
                          value={current}
                          changed={changed}
                          onChange={(value) =>
                            updateFeatureCell(plan.slug, feature.featureSlug, value)
                          }
                        />
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))
            )}

            <TableRow className="bg-muted/20 hover:bg-muted/20">
              <TableCell colSpan={data.plans.length + 1} className="py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Limits & Usage
              </TableCell>
            </TableRow>

            {data.limits.map((limit) => (
              <TableRow key={limit.key}>
                <TableCell className={firstColumnClass}>{limit.label}</TableCell>
                {data.plans.map((plan) => {
                  const planLimit = draft.limitsByPlan[plan.slug] ?? createDefaultLimitDraft();
                  const originalLimit = baseline.limitsByPlan[plan.slug] ?? createDefaultLimitDraft();
                  const limitKey = isLimitKey(limit.key) ? limit.key : null;

                  if (!limitKey) {
                    return (
                      <TableCell key={`${plan.slug}-${limit.key}`} className="text-center text-xs text-muted-foreground">
                        n/a
                      </TableCell>
                    );
                  }

                  const changed = planLimit[limitKey] !== originalLimit[limitKey];

                  if (limitKey === "deepSearchEnabled") {
                    return (
                      <TableCell key={`${plan.slug}-${limit.key}`} className="align-top">
                        <EditableCell
                          kind="toggle"
                          value={planLimit.deepSearchEnabled}
                          changed={changed}
                          onChange={(value) => updateLimitCell(plan.slug, limitKey, value)}
                        />
                      </TableCell>
                    );
                  }

                  return (
                    <TableCell key={`${plan.slug}-${limit.key}`} className="align-top">
                      <EditableCell
                        kind="number"
                        min={0}
                        step={1}
                        value={planLimit[limitKey]}
                        changed={changed}
                        onChange={(value) => updateLimitCell(plan.slug, limitKey, value)}
                      />
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
