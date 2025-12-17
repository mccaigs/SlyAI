"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Loader2 } from "lucide-react";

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

interface PlanFormProps {
    plan: Plan;
}

export function PlanForm({ plan }: PlanFormProps) {
    const router = useRouter();
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const limits = plan.limits as Record<string, number | boolean> | null;

    const [formData, setFormData] = useState({
        name: plan.name,
        monthlyPriceGbp: plan.monthlyPriceGbp,
        isActive: plan.isActive,
        isHighlighted: plan.isHighlighted,
        displayOrder: plan.displayOrder,
        deepSearches: (typeof limits?.deepSearches === 'number' ? limits.deepSearches : 0) as number,
        fileUploads: (typeof limits?.fileUploads === 'number' ? limits.fileUploads : 0) as number,
        contextLength: (typeof limits?.contextLength === 'number' ? limits.contextLength : 16000) as number,
        agentAccess: (typeof limits?.agentAccess === 'boolean' ? limits.agentAccess : false) as boolean,
    });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError(null);

        try {
            const response = await fetch(`/api/admin/plans/${plan.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: formData.name,
                    monthlyPriceGbp: formData.monthlyPriceGbp,
                    isActive: formData.isActive,
                    isHighlighted: formData.isHighlighted,
                    displayOrder: formData.displayOrder,
                    limits: {
                        deepSearches: formData.deepSearches,
                        fileUploads: formData.fileUploads,
                        contextLength: formData.contextLength,
                        agentAccess: formData.agentAccess,
                    },
                }),
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || "Failed to update plan");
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
        <form onSubmit={handleSubmit} className="max-w-2xl space-y-6">
            {error && (
                <div className="rounded-lg bg-red-500/10 p-4 text-sm text-red-500">
                    {error}
                </div>
            )}

            <div className="rounded-xl border border-border bg-card p-6">
                <h2 className="mb-4 text-lg font-semibold">Basic Info</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label className="mb-1 block text-sm font-medium">Slug</label>
                        <input
                            type="text"
                            value={plan.slug}
                            disabled
                            className="w-full rounded-lg border border-border bg-muted px-3 py-2 text-sm text-muted-foreground"
                        />
                    </div>
                    <div>
                        <label className="mb-1 block text-sm font-medium">Name</label>
                        <input
                            type="text"
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                    <div>
                        <label className="mb-1 block text-sm font-medium">Price (pence)</label>
                        <input
                            type="number"
                            value={formData.monthlyPriceGbp}
                            onChange={(e) => setFormData({ ...formData, monthlyPriceGbp: parseInt(e.target.value) })}
                            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                        <p className="mt-1 text-xs text-muted-foreground">
                            = £{(formData.monthlyPriceGbp / 100).toFixed(2)}/month
                        </p>
                    </div>
                    <div>
                        <label className="mb-1 block text-sm font-medium">Display Order</label>
                        <input
                            type="number"
                            value={formData.displayOrder}
                            onChange={(e) => setFormData({ ...formData, displayOrder: parseInt(e.target.value) })}
                            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-6">
                <h2 className="mb-4 text-lg font-semibold">Limits</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label className="mb-1 block text-sm font-medium">Deep Searches</label>
                        <input
                            type="number"
                            value={formData.deepSearches}
                            onChange={(e) => setFormData({ ...formData, deepSearches: parseInt(e.target.value) })}
                            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                        <p className="mt-1 text-xs text-muted-foreground">-1 = unlimited</p>
                    </div>
                    <div>
                        <label className="mb-1 block text-sm font-medium">File Uploads</label>
                        <input
                            type="number"
                            value={formData.fileUploads}
                            onChange={(e) => setFormData({ ...formData, fileUploads: parseInt(e.target.value) })}
                            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                    <div>
                        <label className="mb-1 block text-sm font-medium">Context Length</label>
                        <input
                            type="number"
                            value={formData.contextLength}
                            onChange={(e) => setFormData({ ...formData, contextLength: parseInt(e.target.value) })}
                            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                    <div className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            id="agentAccess"
                            checked={formData.agentAccess}
                            onChange={(e) => setFormData({ ...formData, agentAccess: e.target.checked })}
                            className="h-4 w-4 rounded border-border"
                        />
                        <label htmlFor="agentAccess" className="text-sm font-medium">
                            Agent Access
                        </label>
                    </div>
                </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-6">
                <h2 className="mb-4 text-lg font-semibold">Status</h2>
                <div className="flex flex-wrap gap-6">
                    <div className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            id="isActive"
                            checked={formData.isActive}
                            onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                            className="h-4 w-4 rounded border-border"
                        />
                        <label htmlFor="isActive" className="text-sm font-medium">
                            Active (visible on pricing page)
                        </label>
                    </div>
                    <div className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            id="isHighlighted"
                            checked={formData.isHighlighted}
                            onChange={(e) => setFormData({ ...formData, isHighlighted: e.target.checked })}
                            className="h-4 w-4 rounded border-border"
                        />
                        <label htmlFor="isHighlighted" className="text-sm font-medium">
                            Highlighted ("Most Popular" badge)
                        </label>
                    </div>
                </div>
            </div>

            <div className="flex justify-end gap-4">
                <button
                    type="button"
                    onClick={() => router.back()}
                    className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
                >
                    Cancel
                </button>
                <button
                    type="submit"
                    disabled={saving}
                    className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    {saving ? "Saving..." : "Save Changes"}
                </button>
            </div>
        </form>
    );
}
