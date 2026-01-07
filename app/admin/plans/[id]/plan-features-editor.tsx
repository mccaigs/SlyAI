"use client";

import { useState, useEffect } from "react";
import { Check, Loader2, AlertCircle, X } from "lucide-react";
import {
    DASHBOARD_FEATURES,
    getFeaturesByCategory,
    CATEGORY_LABELS,
    type DashboardFeature,
} from "@/lib/constants/dashboard-features";
import { cn } from "@/lib/utils";
import * as Icons from "lucide-react";

interface PlanFeature {
    id: string;
    planId: string;
    featureSlug: string;
    enabled: boolean;
}

interface PlanFeaturesEditorProps {
    planId: string;
}

export function PlanFeaturesEditor({ planId }: PlanFeaturesEditorProps) {
    const [planFeatures, setPlanFeatures] = useState<Record<string, boolean>>({});
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    // Load existing plan features
    useEffect(() => {
        async function fetchPlanFeatures() {
            try {
                const response = await fetch(`/api/admin/plans/${planId}/features`);
                if (!response.ok) throw new Error("Failed to load features");

                const data = await response.json();

                // Convert array to map
                const featuresMap: Record<string, boolean> = {};
                DASHBOARD_FEATURES.forEach((f) => {
                    const existing = data.features?.find((pf: PlanFeature) => pf.featureSlug === f.slug);
                    featuresMap[f.slug] = existing?.enabled ?? false;
                });

                setPlanFeatures(featuresMap);
            } catch (err) {
                setError("Failed to load plan features");
            } finally {
                setLoading(false);
            }
        }

        fetchPlanFeatures();
    }, [planId]);

    const handleToggleFeature = async (featureSlug: string, enabled: boolean) => {
        setSaving(featureSlug);
        setError(null);

        try {
            const response = await fetch(`/api/admin/plans/${planId}/features`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ featureSlug, enabled }),
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || "Failed to update feature");
            }

            setPlanFeatures((prev) => ({ ...prev, [featureSlug]: enabled }));
            setSuccess(`Feature ${enabled ? "enabled" : "disabled"}`);
            setTimeout(() => setSuccess(null), 2000);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to update feature");
            setTimeout(() => setError(null), 3000);
        } finally {
            setSaving(null);
        }
    };

    const enabledCount = Object.values(planFeatures).filter(Boolean).length;
    const groupedFeatures = getFeaturesByCategory();

    if (loading) {
        return (
            <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h2 className="text-lg font-semibold">Included Features & Tools</h2>
                <p className="text-sm text-muted-foreground">
                    Select which dashboard features are available on this plan
                </p>
            </div>

            {/* Alerts */}
            {error && (
                <div className="flex items-center gap-2 rounded-lg bg-red-500/10 p-3 text-sm text-red-500">
                    <AlertCircle className="h-4 w-4" />
                    {error}
                </div>
            )}
            {success && (
                <div className="flex items-center gap-2 rounded-lg bg-green-500/10 p-3 text-sm text-green-500">
                    <Check className="h-4 w-4" />
                    {success}
                </div>
            )}

            {/* Features Grid by Category */}
            <div className="space-y-8">
                {Object.entries(groupedFeatures).map(([category, features]) => (
                    <div key={category} className="space-y-4">
                        {/* Category Heading */}
                        <div className="flex items-center gap-3">
                            <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground whitespace-nowrap">
                                {CATEGORY_LABELS[category]}
                            </h3>
                            <div className="h-px flex-1 bg-border/60" />
                        </div>

                        {/* Grid */}
                        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                            {features.map((feature) => {
                                const Icon = (Icons as any)[feature.icon] || Icons.Circle;
                                const isEnabled = planFeatures[feature.slug] ?? false;
                                const isSaving = saving === feature.slug;

                                return (
                                    <button
                                        key={feature.slug}
                                        onClick={() => handleToggleFeature(feature.slug, !isEnabled)}
                                        disabled={isSaving}
                                        className={cn(
                                            "group relative flex flex-col gap-3 rounded-xl border p-4 text-left transition-all hover:shadow-sm",
                                            isEnabled
                                                ? "border-primary bg-primary/5 ring-1 ring-primary"
                                                : "border-border bg-card hover:bg-muted/20 opacity-80 hover:opacity-100",
                                            isSaving && "opacity-50 cursor-wait"
                                        )}
                                    >
                                        <div className="flex w-full items-start justify-between gap-3">
                                            <div className="flex items-center gap-3">
                                                {/* Icon */}
                                                <div
                                                    className={cn(
                                                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border shadow-sm transition-colors",
                                                        isEnabled
                                                            ? "bg-background border-primary/20 text-primary"
                                                            : "bg-muted/50 border-transparent text-muted-foreground group-hover:bg-background group-hover:border-border"
                                                    )}
                                                >
                                                    {isSaving ? (
                                                        <Loader2 className="h-4 w-4 animate-spin" />
                                                    ) : (
                                                        <Icon className="h-4.5 w-4.5" />
                                                    )}
                                                </div>

                                                <div className="font-semibold text-sm leading-none pt-1">
                                                    {feature.name}
                                                </div>
                                            </div>

                                            {/* Toggle Indicator */}
                                            <div className={cn(
                                                "relative h-5 w-9 rounded-full transition-colors duration-200 border",
                                                isEnabled ? "bg-primary border-primary" : "bg-muted border-transparent"
                                            )}>
                                                <span className={cn(
                                                    "absolute top-0.5 left-0.5 block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform duration-200",
                                                    isEnabled ? "translate-x-4" : "translate-x-0"
                                                )} />
                                            </div>
                                        </div>

                                        {/* Description */}
                                        <div className="text-xs text-muted-foreground leading-relaxed pl-[3.25rem]">
                                            {feature.description}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </div>

            {/* Help Text */}
            <div className="flex flex-col gap-1 rounded-lg bg-muted/20 px-4 py-3 text-xs text-muted-foreground">
                <p>• Features are enforced server-side; client-side visibility is for UX only</p>
                <p>• Changes take effect immediately</p>
            </div>
        </div>
    );
}
