"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Loader2, Plus, Trash2, Settings } from "lucide-react";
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

interface PlanFormProps {
    plan?: Plan;
    mode?: "edit" | "create";
}

const SUPPORTED_CURRENCIES = ["GBP", "USD", "EUR"];
const CURRENCY_SYMBOLS: Record<string, string> = {
    GBP: "£",
    USD: "$",
    EUR: "€",
};

export function PlanForm({ plan, mode = "edit" }: PlanFormProps) {
    const router = useRouter();
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [formData, setFormData] = useState({
        slug: plan?.slug || "",
        name: plan?.name || "",
        description: plan?.description || "",
        isActive: plan?.isActive ?? true,
        isPublic: plan?.isPublic ?? true,
        isHighlighted: plan?.isHighlighted ?? false,
        isFairUse: plan?.isFairUse ?? false,
        displayOrder: plan?.displayOrder ?? 0,
        prices: plan?.planPrices ? [...plan.planPrices] : [],
    });

    const updatePrice = (index: number, field: keyof PlanPrice, value: string | number | null) => {
        const newPrices = [...formData.prices];
        newPrices[index] = { ...newPrices[index], [field]: value };
        setFormData({ ...formData, prices: newPrices });
    };

    const addPrice = () => {
        const existingCurrencies = formData.prices.map((p) => p.currency);
        const availableCurrency = SUPPORTED_CURRENCIES.find((c) => !existingCurrencies.includes(c));

        if (!availableCurrency) {
            setError("All supported currencies are already configured");
            return;
        }

        setFormData({
            ...formData,
            prices: [
                ...formData.prices,
                {
                    id: "",
                    currency: availableCurrency,
                    amount: 0,
                    stripePriceId: null,
                },
            ],
        });
    };

    const removePrice = (index: number) => {
        const newPrices = formData.prices.filter((_, i) => i !== index);
        setFormData({ ...formData, prices: newPrices });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError(null);

        // Validation
        if (mode === "create" && !formData.slug.trim()) {
            setError("Slug is required");
            setSaving(false);
            return;
        }

        if (!formData.name.trim()) {
            setError("Name is required");
            setSaving(false);
            return;
        }

        if (formData.prices.length === 0) {
            setError("At least one price is required");
            setSaving(false);
            return;
        }

        try {
            const url = mode === "create"
                ? "/api/admin/plans"
                : `/api/admin/plans/${plan?.id}`;

            const method = mode === "create" ? "POST" : "PATCH";

            const response = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...(mode === "create" ? { slug: formData.slug.trim() } : {}),
                    name: formData.name,
                    description: formData.description,
                    isActive: formData.isActive,
                    isPublic: formData.isPublic,
                    isHighlighted: formData.isHighlighted,
                    isFairUse: formData.isFairUse,
                    displayOrder: formData.displayOrder,
                    prices: formData.prices.map((p) => ({
                        id: p.id || undefined,
                        currency: p.currency,
                        amount: p.amount,
                        stripePriceId: p.stripePriceId,
                    })),
                }),
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || "Failed to save plan");
            }

            router.push("/admin/plans");
            router.refresh();
        } catch (err) {
            setError(err instanceof Error ? err.message : "An error occurred");
        } finally {
            setSaving(false);
        }
    };

    return (
        <form onSubmit={handleSubmit}>
            {/* Section Header */}
            <div className="px-6 py-5 border-b border-border/40 bg-muted/20">
                <div className="flex items-center gap-3">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted/60">
                        <Settings className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div>
                        <h2 className="text-lg font-semibold tracking-tight">Basic Information & Pricing</h2>
                        <p className="text-sm text-muted-foreground mt-0.5">
                            Plan details, multi-currency pricing, and visibility settings
                        </p>
                    </div>
                </div>
            </div>

            {/* Form Content */}
            <div className="p-6 space-y-6">
                {error && (
                    <div className="rounded-lg bg-red-500/10 border border-red-500/20 px-4 py-3 text-sm text-red-500">
                        {error}
                    </div>
                )}

                {/* Basic Info */}
                <div className="space-y-4">
                    <h3 className="text-sm font-semibold text-foreground/80 uppercase tracking-wide">
                        Plan Details
                    </h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label className="mb-1.5 block text-sm font-medium">Slug</label>
                            <input
                                type="text"
                                value={mode === "create" ? formData.slug : (plan?.slug || "")}
                                onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                                disabled={mode === "edit"}
                                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary disabled:bg-muted/50 disabled:text-muted-foreground"
                            />
                        </div>
                        <div>
                            <label className="mb-1.5 block text-sm font-medium">Name</label>
                            <input
                                type="text"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary"
                            />
                        </div>
                        <div className="sm:col-span-2">
                            <label className="mb-1.5 block text-sm font-medium">Description</label>
                            <textarea
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                rows={2}
                                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary resize-none"
                            />
                        </div>
                        <div>
                            <label className="mb-1.5 block text-sm font-medium">Display Order</label>
                            <input
                                type="number"
                                value={formData.displayOrder}
                                onChange={(e) => setFormData({ ...formData, displayOrder: parseInt(e.target.value) })}
                                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary"
                            />
                        </div>
                    </div>
                </div>

                {/* Pricing Section */}
                <div className="space-y-4 pt-2">
                    <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-foreground/80 uppercase tracking-wide">
                            Multi-Currency Pricing
                        </h3>
                        <button
                            type="button"
                            onClick={addPrice}
                            className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted/50 transition-colors"
                        >
                            <Plus className="h-4 w-4" />
                            Add Currency
                        </button>
                    </div>

                    <div className="space-y-3">
                        {formData.prices.map((price, index) => (
                            <div key={price.id || index} className="flex items-end gap-3 rounded-xl border border-border/60 bg-muted/20 p-4">
                                <div className="w-24 shrink-0">
                                    <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Currency</label>
                                    <select
                                        value={price.currency}
                                        disabled={!!price.id}
                                        onChange={(e) => updatePrice(index, "currency", e.target.value)}
                                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:bg-muted/50 disabled:text-muted-foreground"
                                    >
                                        {SUPPORTED_CURRENCIES.map((c) => (
                                            <option key={c} value={c}>{c}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="flex-1 min-w-[120px]">
                                    <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Price (cents)</label>
                                    <input
                                        type="number"
                                        value={price.amount}
                                        onChange={(e) => updatePrice(index, "amount", parseInt(e.target.value))}
                                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
                                    />
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        = {CURRENCY_SYMBOLS[price.currency] || price.currency}{(price.amount / 100).toFixed(2)}/month
                                    </p>
                                </div>
                                <div className="flex-[2] min-w-[180px]">
                                    <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Stripe Price ID</label>
                                    <input
                                        type="text"
                                        value={price.stripePriceId || ""}
                                        onChange={(e) => updatePrice(index, "stripePriceId", e.target.value || null)}
                                        placeholder="price_..."
                                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 font-mono"
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={() => removePrice(index)}
                                    className="mb-1 rounded-lg p-2 text-muted-foreground hover:bg-red-500/10 hover:text-red-500 transition-colors"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </div>
                        ))}
                        {formData.prices.length === 0 && (
                            <div className="rounded-xl border border-dashed border-border/60 bg-muted/10 p-6 text-center text-sm text-muted-foreground">
                                No currencies configured. Add at least one currency to set pricing.
                            </div>
                        )}
                    </div>
                </div>

                {/* Visibility & Status */}
                <div className="space-y-4 pt-2">
                    <h3 className="text-sm font-semibold text-foreground/80 uppercase tracking-wide">
                        Visibility & Status
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <ToggleOption
                            id="isActive"
                            checked={formData.isActive}
                            onChange={(checked) => setFormData({ ...formData, isActive: checked })}
                            label="Active"
                            description="Plan is functional and can be subscribed to"
                        />
                        <ToggleOption
                            id="isPublic"
                            checked={formData.isPublic}
                            onChange={(checked) => setFormData({ ...formData, isPublic: checked })}
                            label="Public"
                            description="Visible on the pricing page"
                        />
                        <ToggleOption
                            id="isHighlighted"
                            checked={formData.isHighlighted}
                            onChange={(checked) => setFormData({ ...formData, isHighlighted: checked })}
                            label="Highlighted"
                            description='Shows "Most Popular" badge'
                        />
                        <ToggleOption
                            id="isFairUse"
                            checked={formData.isFairUse}
                            onChange={(checked) => setFormData({ ...formData, isFairUse: checked })}
                            label="Fair Use"
                            description="Unlimited usage (no hard limits)"
                        />
                    </div>
                </div>

                {/* Action Buttons */}
                <div className="flex justify-end gap-3 pt-4 border-t border-border/40">
                    <button
                        type="button"
                        onClick={() => router.back()}
                        className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted/50 transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={saving}
                        className="flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
                    >
                        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                        {saving ? "Saving..." : "Save Changes"}
                    </button>
                </div>
            </div>
        </form>
    );
}

/**
 * Toggle Option Component for consistency
 */
interface ToggleOptionProps {
    id: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
    label: string;
    description: string;
}

function ToggleOption({ id, checked, onChange, label, description }: ToggleOptionProps) {
    return (
        <label
            htmlFor={id}
            className={cn(
                "flex items-start gap-3 rounded-lg border p-3.5 cursor-pointer transition-all",
                checked
                    ? "border-primary/40 bg-primary/[0.03]"
                    : "border-border/60 bg-card hover:bg-muted/30"
            )}
        >
            <input
                type="checkbox"
                id={id}
                checked={checked}
                onChange={(e) => onChange(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-border accent-primary"
            />
            <div className="min-w-0">
                <div className="text-sm font-medium">{label}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{description}</div>
            </div>
        </label>
    );
}
