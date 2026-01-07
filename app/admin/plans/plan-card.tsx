"use client";

import { Edit, ToggleLeft, ToggleRight, Star, Globe } from "lucide-react";
import { cn } from "@/lib/utils";

interface PlanPrice {
    id: string;
    currency: string;
    amount: number;
    stripePriceId: string | null;
}

interface Plan {
    id: string;
    slug: string;
    name: string;
    description: string | null;
    brand: string;
    isActive: boolean;
    isPublic: boolean;
    isHighlighted: boolean;
    isFairUse: boolean;
    displayOrder: number;
    planPrices: PlanPrice[];
}

interface PlanCardProps {
    plan: Plan;
}

const CURRENCY_SYMBOLS: Record<string, string> = {
    GBP: "£",
    USD: "$",
    EUR: "€",
};

export function PlanCard({ plan }: PlanCardProps) {
    const sortedPrices = plan.planPrices.sort((a, b) => a.currency.localeCompare(b.currency));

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
                        {plan.isFairUse && (
                            <span className="rounded-full bg-purple-500/10 px-2 py-0.5 text-[10px] font-semibold text-purple-500">
                                Fair Use
                            </span>
                        )}
                    </div>
                    <p className="text-sm text-muted-foreground">{plan.slug}</p>
                    {plan.description && (
                        <p className="mt-1 text-xs text-muted-foreground">{plan.description}</p>
                    )}
                </div>
                <div className="flex flex-col items-end gap-1">
                    <div className="flex items-center gap-1">
                        {plan.isPublic ? (
                            <div className="flex items-center gap-1 rounded-full bg-green-500/10 px-2 py-0.5 text-[10px] font-medium text-green-500">
                                <Globe className="h-3 w-3" />
                                Public
                            </div>
                        ) : (
                            <div className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                                Hidden
                            </div>
                        )}
                    </div>
                    {plan.isActive ? (
                        <ToggleRight className="h-5 w-5 text-green-500" />
                    ) : (
                        <ToggleLeft className="h-5 w-5 text-muted-foreground" />
                    )}
                </div>
            </div>

            <div className="mb-4 space-y-1">
                {sortedPrices.map((price) => (
                    <div key={price.id} className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">{price.currency}</span>
                        <span className="font-semibold">
                            {CURRENCY_SYMBOLS[price.currency] || price.currency}
                            {(price.amount / 100).toFixed(2)}
                        </span>
                    </div>
                ))}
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
