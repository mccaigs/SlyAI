"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { Save, Loader2, Plus } from "lucide-react";

interface FormData {
    slug: string;
    name: string;
    baseUrl: string;
    apiKey: string;
    isEnabled: boolean;
    monthlyBudgetCents: number | null;
    isKilled: boolean;
}

export function ProviderForm() {
    const router = useRouter();
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [formData, setFormData] = useState<FormData>({
        slug: "",
        name: "",
        baseUrl: "",
        apiKey: "",
        isEnabled: true,
        monthlyBudgetCents: null,
        isKilled: false,
    });

    const [hasBudget, setHasBudget] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError(null);

        // Validation
        if (!formData.slug.trim()) {
            setError("Slug is required");
            setSaving(false);
            return;
        }

        if (!formData.name.trim()) {
            setError("Name is required");
            setSaving(false);
            return;
        }

        // Validate slug format (lowercase, alphanumeric, hyphens only)
        if (!/^[a-z0-9-]+$/.test(formData.slug)) {
            setError("Slug must be lowercase and contain only letters, numbers, and hyphens");
            setSaving(false);
            return;
        }

        try {
            const response = await fetch("/api/admin/providers", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    slug: formData.slug.trim(),
                    name: formData.name.trim(),
                    baseUrl: formData.baseUrl.trim() || null,
                    apiKey: formData.apiKey.trim() || null,
                    isEnabled: formData.isEnabled,
                    monthlyBudgetCents: hasBudget ? formData.monthlyBudgetCents : null,
                    isKilled: formData.isKilled,
                }),
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || "Failed to create provider");
            }

            router.push("/admin/providers");
            router.refresh();
        } catch (err) {
            setError(err instanceof Error ? err.message : "An error occurred");
        } finally {
            setSaving(false);
        }
    };

    const providerPresets = [
        { slug: "openai", name: "OpenAI", baseUrl: "https://api.openai.com/v1" },
        { slug: "openrouter", name: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1" },
        { slug: "anthropic", name: "Anthropic", baseUrl: "https://api.anthropic.com" },
        { slug: "google", name: "Google AI", baseUrl: "https://generativelanguage.googleapis.com" },
        { slug: "azure-openai", name: "Azure OpenAI", baseUrl: "" },
    ];

    const applyPreset = (preset: typeof providerPresets[0]) => {
        setFormData({
            ...formData,
            slug: preset.slug,
            name: preset.name,
            baseUrl: preset.baseUrl,
        });
    };

    return (
        <form onSubmit={handleSubmit} className="max-w-2xl space-y-6">
            {error && (
                <div className="rounded-lg bg-red-500/10 p-4 text-sm text-red-500">
                    {error}
                </div>
            )}

            {/* Quick Presets */}
            <div className="rounded-xl border border-border bg-card p-6">
                <h2 className="mb-4 text-lg font-semibold">Quick Presets</h2>
                <p className="mb-4 text-sm text-muted-foreground">
                    Click a preset to auto-fill provider details, or fill out the form manually.
                </p>
                <div className="flex flex-wrap gap-2">
                    {providerPresets.map((preset) => (
                        <button
                            key={preset.slug}
                            type="button"
                            onClick={() => applyPreset(preset)}
                            className="rounded-lg border border-border bg-background px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted hover:border-primary/50"
                        >
                            {preset.name}
                        </button>
                    ))}
                </div>
            </div>

            {/* Basic Info */}
            <div className="rounded-xl border border-border bg-card p-6">
                <h2 className="mb-4 text-lg font-semibold">Provider Details</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label className="mb-1 block text-sm font-medium">
                            Slug <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={formData.slug}
                            onChange={(e) => setFormData({ ...formData, slug: e.target.value.toLowerCase() })}
                            placeholder="e.g., openai"
                            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                        <p className="mt-1 text-xs text-muted-foreground">
                            Unique identifier (lowercase, no spaces)
                        </p>
                    </div>
                    <div>
                        <label className="mb-1 block text-sm font-medium">
                            Display Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            placeholder="e.g., OpenAI"
                            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                    <div className="sm:col-span-2">
                        <label className="mb-1 block text-sm font-medium">Base URL</label>
                        <input
                            type="url"
                            value={formData.baseUrl}
                            onChange={(e) => setFormData({ ...formData, baseUrl: e.target.value })}
                            placeholder="https://api.openai.com/v1"
                            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                        <p className="mt-1 text-xs text-muted-foreground">
                            The API endpoint base URL for this provider
                        </p>
                    </div>
                    <div className="sm:col-span-2">
                        <label className="mb-1 block text-sm font-medium">
                            API Key
                        </label>
                        <input
                            type="password"
                            value={formData.apiKey}
                            onChange={(e) => setFormData({ ...formData, apiKey: e.target.value })}
                            placeholder="sk-... or your provider's API key"
                            autoComplete="off"
                            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                        <p className="mt-1 text-xs text-muted-foreground">
                            🔒 Stored securely and never exposed to clients. Leave empty to configure later.
                        </p>
                    </div>
                </div>
            </div>

            {/* Budget Controls */}
            <div className="rounded-xl border border-border bg-card p-6">
                <h2 className="mb-4 text-lg font-semibold">Cost Controls</h2>
                <div className="space-y-4">
                    <div className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            id="hasBudget"
                            checked={hasBudget}
                            onChange={(e) => {
                                setHasBudget(e.target.checked);
                                if (!e.target.checked) {
                                    setFormData({ ...formData, monthlyBudgetCents: null });
                                }
                            }}
                            className="h-4 w-4 rounded border-border"
                        />
                        <label htmlFor="hasBudget" className="text-sm font-medium">
                            Set monthly budget limit
                        </label>
                    </div>
                    {hasBudget && (
                        <div>
                            <label className="mb-1 block text-sm font-medium">Monthly Budget (USD cents)</label>
                            <input
                                type="number"
                                value={formData.monthlyBudgetCents ?? ""}
                                onChange={(e) => setFormData({ ...formData, monthlyBudgetCents: e.target.value ? parseInt(e.target.value) : null })}
                                placeholder="e.g., 10000 ($100)"
                                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            />
                            <p className="mt-1 text-xs text-muted-foreground">
                                {formData.monthlyBudgetCents
                                    ? `= $${(formData.monthlyBudgetCents / 100).toFixed(2)}/month`
                                    : "Enter amount in cents (e.g., 10000 = $100)"}
                            </p>
                        </div>
                    )}
                </div>
            </div>

            {/* Status */}
            <div className="rounded-xl border border-border bg-card p-6">
                <h2 className="mb-4 text-lg font-semibold">Status</h2>
                <div className="flex flex-wrap gap-6">
                    <div className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            id="isEnabled"
                            checked={formData.isEnabled}
                            onChange={(e) => setFormData({ ...formData, isEnabled: e.target.checked })}
                            className="h-4 w-4 rounded border-border"
                        />
                        <label htmlFor="isEnabled" className="text-sm font-medium">
                            Enabled (available for use)
                        </label>
                    </div>
                    <div className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            id="isKilled"
                            checked={formData.isKilled}
                            onChange={(e) => setFormData({ ...formData, isKilled: e.target.checked })}
                            className="h-4 w-4 rounded border-border accent-red-500"
                        />
                        <label htmlFor="isKilled" className="text-sm font-medium text-red-500">
                            Kill Switch (emergency disable)
                        </label>
                    </div>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                    The kill switch immediately disables this provider for all requests, regardless of enabled status.
                </p>
            </div>

            {/* Actions */}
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
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                    {saving ? "Creating..." : "Create Provider"}
                </button>
            </div>
        </form>
    );
}
