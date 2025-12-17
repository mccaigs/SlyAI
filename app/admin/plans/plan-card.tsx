"use client";

import { Edit, ToggleLeft, ToggleRight, Star } from "lucide-react";
import { cn } from "@/lib/utils";

interface Plan {
    id: string;
    slug: string;
    name: string;
    brand: string;
    stripePriceId: string | null;
    monthlyPriceGbp: number;
    limits: unknown;
    features: unknown;
    isActive: boolean;
    isHighlighted: boolean;
    displayOrder: number;
}

interface PlanCardProps {
    plan: Plan;
}

export function PlanCard({ plan }: PlanCardProps) {
    const limits = plan.limits as Record<string, number | boolean>;

    return (
        <div
            className={cn(
                "rounded-xl border bg-card p-6",
                plan.isHighlighted ? "border-orange-500 ring-1 ring-orange-500/30" : "border-border",
                !plan.isActive && "opacity-60"
            )}
        >
            <div className="mb-4 flex items-start justify-between">
                <div>
                    <div className="flex items-center gap-2">
                        <h3 className="text-lg font-semibold">{plan.name}</h3>
                        {plan.isHighlighted && <Star className="h-4 w-4 fill-orange-500 text-orange-500" />}
                    </div>
                    <p className="text-sm text-muted-foreground">{plan.slug}</p>
                </div>
                <div className="flex items-center gap-1">
                    {plan.isActive ? (
                        <ToggleRight className="h-5 w-5 text-green-500" />
                    ) : (
                        <ToggleLeft className="h-5 w-5 text-muted-foreground" />
                    )}
                </div>
            </div>

            <div className="mb-4">
                <span className="text-3xl font-bold">£{(plan.monthlyPriceGbp / 100).toFixed(2)}</span>
                <span className="text-muted-foreground">/month</span>
            </div>

            <div className="mb-4 space-y-2 text-sm">
                <div className="flex justify-between">
                    <span className="text-muted-foreground">Deep Searches</span>
                    <span>{limits?.deepSearches ?? "∞"}</span>
                </div>
                <div className="flex justify-between">
                    <span className="text-muted-foreground">File Uploads</span>
                    <span>{limits?.fileUploads ?? "∞"}</span>
                </div>
                <div className="flex justify-between">
                    <span className="text-muted-foreground">Context Length</span>
                    <span>{limits?.contextLength ? `${(limits.contextLength as number / 1000).toFixed(0)}k` : "∞"}</span>
                </div>
            </div>

            <div className="flex items-center justify-between border-t border-border pt-4">
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs capitalize">{plan.brand}</span>
                <a
                    href={`/admin/plans/${plan.id}`}
                    className="flex items-center gap-1 text-sm text-primary hover:underline"
                >
                    <Edit className="h-3 w-3" />
                    Edit
                </a>
            </div>
        </div>
    );
}
