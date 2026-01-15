"use client";

import { useState, useEffect } from "react";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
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

// Define category order and icons for visual hierarchy
const CATEGORY_ORDER = ["ai", "academic", "productivity", "collaboration", "premium"];
const CATEGORY_ICONS: Record<string, string> = {
    ai: "Sparkles",
    academic: "GraduationCap",
    productivity: "Zap",
    collaboration: "Users",
    premium: "Crown",
};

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
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            } catch (_err) {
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
    const totalCount = DASHBOARD_FEATURES.length;
    const groupedFeatures = getFeaturesByCategory();

    if (loading) {
        return (
            <div className="flex items-center justify-center py-16">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
        );
    }

    return (
        <div>
            {/* Section Header */}
            <div className="px-6 py-5 border-b border-border/40 bg-muted/20">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                        <h2 className="text-lg font-semibold tracking-tight">Included Features & Tools</h2>
                        <p className="text-sm text-muted-foreground mt-0.5">
                            Select which dashboard features are available on this plan
                        </p>
                    </div>
                    {/* Feature count badge */}
                    <div className="flex items-center gap-2 text-sm">
                        <span className="px-2.5 py-1 rounded-full bg-primary/10 text-primary font-medium">
                            {enabledCount} / {totalCount} enabled
                        </span>
                    </div>
                </div>
            </div>

            {/* Content */}
            <div className="p-6 space-y-8">
                {/* Alerts */}
                {error && (
                    <div className="flex items-center gap-2.5 rounded-lg bg-red-500/10 px-4 py-3 text-sm text-red-500 border border-red-500/20">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>{error}</span>
                    </div>
                )}
                {success && (
                    <div className="flex items-center gap-2.5 rounded-lg bg-green-500/10 px-4 py-3 text-sm text-green-500 border border-green-500/20">
                        <Check className="h-4 w-4 shrink-0" />
                        <span>{success}</span>
                    </div>
                )}

                {/* Features Grid by Category */}
                <div className="space-y-10">
                    {CATEGORY_ORDER.map((category) => {
                        const features = groupedFeatures[category];
                        if (!features || features.length === 0) return null;

                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        const CategoryIcon = (Icons as any)[CATEGORY_ICONS[category]] || Icons.Circle;
                        const enabledInCategory = features.filter(f => planFeatures[f.slug]).length;

                        return (
                            <div key={category}>
                                {/* Category Header */}
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted/60">
                                            <CategoryIcon className="h-4 w-4 text-muted-foreground" />
                                        </div>
                                        <h3 className="text-sm font-semibold uppercase tracking-wide text-foreground/80">
                                            {CATEGORY_LABELS[category]}
                                        </h3>
                                        <span className="text-xs text-muted-foreground">
                                            ({enabledInCategory}/{features.length})
                                        </span>
                                    </div>
                                    <div className="h-px flex-1 bg-border/50" />
                                </div>

                                {/* Feature Cards Grid */}
                                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                    {features.map((feature) => (
                                        <FeatureCard
                                            key={feature.slug}
                                            feature={feature}
                                            isEnabled={planFeatures[feature.slug] ?? false}
                                            isSaving={saving === feature.slug}
                                            onToggle={(enabled) => handleToggleFeature(feature.slug, enabled)}
                                        />
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Help Text */}
                <div className="rounded-lg bg-muted/30 border border-border/40 px-4 py-3 text-xs text-muted-foreground space-y-1">
                    <p>• Features are enforced server-side; client-side visibility is for UX only</p>
                    <p>• Changes take effect immediately for all users on this plan</p>
                </div>
            </div>
        </div>
    );
}

/**
 * Individual Feature Card Component
 * Designed for consistent alignment and clear visual hierarchy
 */
interface FeatureCardProps {
    feature: DashboardFeature;
    isEnabled: boolean;
    isSaving: boolean;
    onToggle: (enabled: boolean) => void;
}

function FeatureCard({ feature, isEnabled, isSaving, onToggle }: FeatureCardProps) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const Icon = (Icons as any)[feature.icon] || Icons.Circle;

    return (
        <button
            onClick={() => onToggle(!isEnabled)}
            disabled={isSaving}
            className={cn(
                "group relative flex h-full min-h-[100px] flex-col rounded-xl border p-4 text-left transition-all duration-150",
                "hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:ring-offset-2 focus:ring-offset-background",
                isEnabled
                    ? "border-primary/40 bg-primary/[0.03]"
                    : "border-border/60 bg-card hover:bg-muted/30 hover:border-border",
                isSaving && "opacity-60 cursor-wait"
            )}
        >
            {/* Top row: Icon and Toggle */}
            <div className="flex w-full items-center justify-between gap-3 mb-2">
                {/* Icon container */}
                <div
                    className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                        isEnabled
                            ? "bg-primary/10 text-primary"
                            : "bg-muted/60 text-muted-foreground group-hover:bg-muted group-hover:text-foreground/70"
                    )}
                >
                    {isSaving ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                        <Icon className="h-4 w-4" />
                    )}
                </div>

                {/* Toggle switch - positioned consistently at top-right */}
                <div
                    className={cn(
                        "relative h-5 w-9 shrink-0 rounded-full transition-colors duration-200",
                        isEnabled ? "bg-primary" : "bg-muted-foreground/30"
                    )}
                    aria-hidden="true"
                >
                    <span
                        className={cn(
                            "absolute top-0.5 left-0.5 block h-4 w-4 rounded-full bg-white shadow transition-transform duration-200",
                            isEnabled ? "translate-x-4" : "translate-x-0"
                        )}
                    />
                </div>
            </div>

            {/* Title - on its own line */}
            <h4 className={cn(
                "font-semibold text-sm",
                isEnabled ? "text-foreground" : "text-foreground/80"
            )}>
                {feature.name}
            </h4>

            {/* Description - grows to fill remaining space */}
            <p className="mt-1 text-xs text-muted-foreground leading-relaxed line-clamp-2 flex-1">
                {feature.description}
            </p>
        </button>
    );
}

