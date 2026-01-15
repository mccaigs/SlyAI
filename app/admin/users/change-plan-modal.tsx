"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { X, Check, Loader2, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface Plan {
    id: string;
    slug: string;
    name: string;
    description: string | null;
    isHighlighted: boolean;
    isFairUse: boolean;
    prices: { currency: string; amount: number }[];
    limits: {
        chatResponsesPerMonth: number;
        fileUploadsPerMonth: number;
        maxFiles: number;
    } | null;
}

interface ChangePlanModalProps {
    isOpen: boolean;
    onClose: () => void;
    userId: string;
    userEmail: string;
    userName: string | null;
    currentPlan: string;
    onSuccess?: () => void;
}

export function ChangePlanModal({
    isOpen,
    onClose,
    userId,
    userEmail,
    userName,
    currentPlan,
    onSuccess,
}: ChangePlanModalProps) {
    const [plans, setPlans] = useState<Plan[]>([]);
    const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (isOpen) {
            fetchPlans();
        }
    }, [isOpen, userId]);

    const fetchPlans = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch(`/api/admin/users/${userId}/change-plan`);
            if (!res.ok) {
                throw new Error("Failed to fetch plans");
            }
            const data = await res.json();
            setPlans(data.plans);
        } catch (err) {
            setError("Failed to load plans");
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async () => {
        if (!selectedPlanId) return;

        const selectedPlan = plans.find((p) => p.id === selectedPlanId);
        if (!selectedPlan) return;

        // Prevent no-op
        if (selectedPlan.slug === currentPlan) {
            setError("User is already on this plan");
            return;
        }

        setSubmitting(true);
        setError(null);

        try {
            const res = await fetch(`/api/admin/users/${userId}/change-plan`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ planId: selectedPlanId }),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "Failed to change plan");
            }

            onSuccess?.();
            onClose();
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to change plan");
        } finally {
            setSubmitting(false);
        }
    };

    const formatPrice = (prices: { currency: string; amount: number }[]) => {
        const gbpPrice = prices.find((p) => p.currency === "GBP");
        const usdPrice = prices.find((p) => p.currency === "USD");
        const price = gbpPrice || usdPrice || prices[0];

        if (!price || price.amount === 0) return "Free";

        const symbol = price.currency === "GBP" ? "£" : price.currency === "USD" ? "$" : price.currency;
        return `${symbol}${(price.amount / 100).toFixed(2)}/mo`;
    };

    const selectedPlan = plans.find((p) => p.id === selectedPlanId);

    if (!isOpen) return null;

    return createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/50"
                onClick={onClose}
            />

            {/* Modal */}
            <div className="relative z-10 w-full max-w-lg rounded-xl border border-border bg-background p-6 shadow-xl">
                {/* Header */}
                <div className="mb-6 flex items-start justify-between">
                    <div>
                        <h2 className="text-lg font-semibold">Change Plan</h2>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {userName || userEmail}
                        </p>
                        <p className="text-xs text-muted-foreground">
                            Current plan: <span className="font-medium capitalize">{currentPlan}</span>
                        </p>
                    </div>
                    <button
                        onClick={onClose}
                        className="rounded-lg p-1 hover:bg-muted"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {/* Content */}
                {loading ? (
                    <div className="flex items-center justify-center py-12">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                ) : error && plans.length === 0 ? (
                    <div className="py-8 text-center text-sm text-red-500">{error}</div>
                ) : (
                    <>
                        {/* Plan List */}
                        <div className="max-h-80 space-y-2 overflow-y-auto">
                            {plans.map((plan) => {
                                const isCurrent = plan.slug === currentPlan;
                                const isSelected = plan.id === selectedPlanId;

                                return (
                                    <button
                                        key={plan.id}
                                        onClick={() => !isCurrent && setSelectedPlanId(plan.id)}
                                        disabled={isCurrent}
                                        className={cn(
                                            "w-full rounded-lg border p-4 text-left transition-colors",
                                            isCurrent && "cursor-not-allowed border-border bg-muted/30 opacity-60",
                                            !isCurrent && isSelected && "border-primary bg-primary/5",
                                            !isCurrent && !isSelected && "border-border hover:border-primary/50 hover:bg-muted/30"
                                        )}
                                    >
                                        <div className="flex items-start justify-between">
                                            <div className="flex-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-medium">{plan.name}</span>
                                                    {isCurrent && (
                                                        <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                                                            Current
                                                        </span>
                                                    )}
                                                    {plan.isHighlighted && !isCurrent && (
                                                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
                                                            Popular
                                                        </span>
                                                    )}
                                                </div>
                                                {plan.description && (
                                                    <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
                                                        {plan.description}
                                                    </p>
                                                )}
                                                {plan.limits && (
                                                    <p className="mt-2 text-xs text-muted-foreground">
                                                        {plan.limits.chatResponsesPerMonth > 0
                                                            ? `${plan.limits.chatResponsesPerMonth} chats/mo`
                                                            : "Unlimited chats"}
                                                        {plan.limits.fileUploadsPerMonth > 0 &&
                                                            ` • ${plan.limits.fileUploadsPerMonth} uploads/mo`}
                                                    </p>
                                                )}
                                            </div>
                                            <div className="ml-4 flex items-center gap-3">
                                                <span className="text-sm font-medium">
                                                    {formatPrice(plan.prices)}
                                                </span>
                                                {isSelected && !isCurrent && (
                                                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary">
                                                        <Check className="h-3 w-3 text-primary-foreground" />
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Error */}
                        {error && (
                            <p className="mt-4 text-sm text-red-500">{error}</p>
                        )}

                        {/* Confirmation */}
                        {selectedPlan && selectedPlan.slug !== currentPlan && (
                            <div className="mt-4 rounded-lg bg-muted/50 p-3">
                                <p className="text-sm">
                                    <span className="text-muted-foreground">Change from </span>
                                    <span className="font-medium capitalize">{currentPlan}</span>
                                    <ArrowRight className="mx-2 inline h-3 w-3 text-muted-foreground" />
                                    <span className="font-medium">{selectedPlan.name}</span>
                                </p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    This will take effect immediately. Usage limits will reset.
                                </p>
                            </div>
                        )}

                        {/* Actions */}
                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                onClick={onClose}
                                className="rounded-lg px-4 py-2 text-sm hover:bg-muted"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSubmit}
                                disabled={!selectedPlanId || submitting || selectedPlan?.slug === currentPlan}
                                className={cn(
                                    "flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium",
                                    "bg-primary text-primary-foreground",
                                    "disabled:cursor-not-allowed disabled:opacity-50",
                                    "hover:bg-primary/90"
                                )}
                            >
                                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                                Confirm Change
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>,
        document.body
    );
}
