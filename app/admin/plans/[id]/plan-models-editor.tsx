"use client";

import { useState, useEffect } from "react";
import {
    Plus,
    Trash2,
    Loader2,
    GripVertical,
    Wrench,
    Brain,
    FileJson,
    Eye,
    AlertCircle,
    Check,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface AiModel {
    id: string;
    modelId: string;
    name: string;
    enabled: boolean;
    contextLength: number;
    inputPricePerM: number;
    outputPricePerM: number;
    supportsTools: boolean;
    supportsReasoning: boolean;
    supportsJson: boolean;
    supportsVision: boolean;
    provider: {
        id: string;
        name: string;
        slug: string;
    };
}

interface PlanModel {
    id: string;
    planId: string;
    aiModelId: string;
    priority: number;
    maxTokens: number | null;
    monthlyCapUsd: number | null;
    currentMonthUsd: number;
    aiModel: AiModel;
}

interface Plan {
    id: string;
    name: string;
    slug: string;
}

interface PlanModelsEditorProps {
    plan: Plan;
}

export function PlanModelsEditor({ plan }: PlanModelsEditorProps) {
    const [planModels, setPlanModels] = useState<PlanModel[]>([]);
    const [availableModels, setAvailableModels] = useState<AiModel[]>([]);
    const [loading, setLoading] = useState(true);
    const [adding, setAdding] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    const [selectedModelId, setSelectedModelId] = useState<string>("");
    const [showAddForm, setShowAddForm] = useState(false);
    const [addFormData, setAddFormData] = useState({
        maxTokens: "",
        monthlyCapUsd: "",
        monthlyTokenLimit: "",
        dailyTokenLimit: "",
    });

    // Fetch plan models and available models
    useEffect(() => {
        async function fetchData() {
            try {
                const [planModelsRes, modelsRes] = await Promise.all([
                    fetch(`/api/admin/plans/${plan.id}/models`),
                    fetch(`/api/admin/models?enabled=true`),
                ]);

                if (planModelsRes.ok) {
                    const data = await planModelsRes.json();
                    setPlanModels(data.planModels || []);
                }

                if (modelsRes.ok) {
                    const data = await modelsRes.json();
                    setAvailableModels(data.models || []);
                }
            } catch (err) {
                setError("Failed to load data");
            } finally {
                setLoading(false);
            }
        }

        fetchData();
    }, [plan.id]);

    // Filter out already-assigned models
    const unassignedModels = availableModels.filter(
        m => !planModels.some(pm => pm.aiModelId === m.id)
    );

    const handleAddModel = async () => {
        if (!selectedModelId) return;

        setAdding(true);
        setError(null);

        try {
            const response = await fetch(`/api/admin/plans/${plan.id}/models`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    aiModelId: selectedModelId,
                    maxTokens: addFormData.maxTokens ? parseInt(addFormData.maxTokens) : null,
                    monthlyCapUsd: addFormData.monthlyCapUsd ? parseFloat(addFormData.monthlyCapUsd) : null,
                    monthlyTokenLimit: addFormData.monthlyTokenLimit ? parseInt(addFormData.monthlyTokenLimit) : null,
                    dailyTokenLimit: addFormData.dailyTokenLimit ? parseInt(addFormData.dailyTokenLimit) : null,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Failed to add model");
            }

            // Refresh the list
            const refreshRes = await fetch(`/api/admin/plans/${plan.id}/models`);
            if (refreshRes.ok) {
                const refreshData = await refreshRes.json();
                setPlanModels(refreshData.planModels || []);
            }

            setSelectedModelId("");
            setAddFormData({ maxTokens: "", monthlyCapUsd: "", monthlyTokenLimit: "", dailyTokenLimit: "" });
            setShowAddForm(false);
            setSuccess("Model added successfully");
            setTimeout(() => setSuccess(null), 3000);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to add model");
        } finally {
            setAdding(false);
        }
    };

    const handleRemoveModel = async (planModelId: string) => {
        if (!confirm("Remove this model from the plan?")) return;

        try {
            const response = await fetch(`/api/admin/plans/${plan.id}/models`, {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ planModelId }),
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || "Failed to remove model");
            }

            setPlanModels(planModels.filter(pm => pm.id !== planModelId));
            setSuccess("Model removed successfully");
            setTimeout(() => setSuccess(null), 3000);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to remove model");
        }
    };

    const handleUpdatePriority = async (planModelId: string, newPriority: number) => {
        try {
            const response = await fetch(`/api/admin/plans/${plan.id}/models`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ planModelId, priority: newPriority }),
            });

            if (response.ok) {
                setPlanModels(planModels.map(pm =>
                    pm.id === planModelId ? { ...pm, priority: newPriority } : pm
                ).sort((a, b) => a.priority - b.priority));
            }
        } catch (err) {
            console.error("Priority update failed:", err);
        }
    };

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
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-lg font-semibold">Model Assignments</h2>
                    <p className="text-sm text-muted-foreground">
                        Configure which AI models are available for this plan
                    </p>
                </div>
                {!showAddForm && unassignedModels.length > 0 && (
                    <button
                        onClick={() => setShowAddForm(true)}
                        className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                    >
                        <Plus className="h-4 w-4" />
                        Add Model
                    </button>
                )}
            </div>

            {/* Alerts */}
            {error && (
                <div className="flex items-center gap-2 rounded-lg bg-red-500/10 p-4 text-sm text-red-500">
                    <AlertCircle className="h-4 w-4" />
                    {error}
                </div>
            )}
            {success && (
                <div className="flex items-center gap-2 rounded-lg bg-green-500/10 p-4 text-sm text-green-500">
                    <Check className="h-4 w-4" />
                    {success}
                </div>
            )}

            {/* Add Model Form */}
            {showAddForm && (
                <div className="rounded-xl border border-primary/50 bg-primary/5 p-4 space-y-4">
                    <h3 className="font-medium">Add Model to Plan</h3>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                            <label className="mb-1 block text-sm font-medium">Select Model</label>
                            <select
                                value={selectedModelId}
                                onChange={(e) => setSelectedModelId(e.target.value)}
                                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            >
                                <option value="">Choose a model...</option>
                                {unassignedModels.map(m => (
                                    <option key={m.id} value={m.id}>
                                        {m.name} ({m.provider.name}) - ${m.inputPricePerM.toFixed(2)}/$M in
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="mb-1 block text-sm font-medium">Max Tokens (Optional)</label>
                            <input
                                type="number"
                                value={addFormData.maxTokens}
                                onChange={(e) => setAddFormData({ ...addFormData, maxTokens: e.target.value })}
                                placeholder="e.g., 4096"
                                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            />
                            <p className="mt-1 text-xs text-muted-foreground">Leave empty for no limit</p>
                        </div>

                        <div>
                            <label className="mb-1 block text-sm font-medium">Monthly Cap USD (Optional)</label>
                            <input
                                type="number"
                                step="0.01"
                                value={addFormData.monthlyCapUsd}
                                onChange={(e) => setAddFormData({ ...addFormData, monthlyCapUsd: e.target.value })}
                                placeholder="e.g., 10.00"
                                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            />
                            <p className="mt-1 text-xs text-muted-foreground">Leave empty for no cap</p>
                        </div>

                        <div>
                            <label className="mb-1 block text-sm font-medium">Monthly Token Limit (Optional)</label>
                            <input
                                type="number"
                                value={addFormData.monthlyTokenLimit}
                                onChange={(e) => setAddFormData({ ...addFormData, monthlyTokenLimit: e.target.value })}
                                placeholder="e.g., 100000"
                                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            />
                            <p className="mt-1 text-xs text-muted-foreground">For per-model allocation mode</p>
                        </div>

                        <div>
                            <label className="mb-1 block text-sm font-medium">Daily Token Limit (Optional)</label>
                            <input
                                type="number"
                                value={addFormData.dailyTokenLimit}
                                onChange={(e) => setAddFormData({ ...addFormData, dailyTokenLimit: e.target.value })}
                                placeholder="e.g., 5000"
                                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            />
                            <p className="mt-1 text-xs text-muted-foreground">Daily cap for this model</p>
                        </div>
                    </div>

                    <div className="flex justify-end gap-2">
                        <button
                            onClick={() => {
                                setShowAddForm(false);
                                setSelectedModelId("");
                                setAddFormData({ maxTokens: "", monthlyCapUsd: "", monthlyTokenLimit: "", dailyTokenLimit: "" });
                            }}
                            className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleAddModel}
                            disabled={!selectedModelId || adding}
                            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                        >
                            {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                            {adding ? "Adding..." : "Add Model"}
                        </button>
                    </div>
                </div>
            )}

            {/* Model List */}
            {planModels.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-muted/30 p-8 text-center">
                    <p className="text-muted-foreground">No models assigned to this plan yet.</p>
                    <p className="text-sm text-muted-foreground mt-1">
                        Add models to enable AI features for subscribers.
                    </p>
                </div>
            ) : (
                <div className="rounded-xl border border-border overflow-hidden">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-border bg-muted/50">
                                <th className="px-4 py-3 text-left font-semibold">Priority</th>
                                <th className="px-4 py-3 text-left font-semibold">Model</th>
                                <th className="px-4 py-3 text-left font-semibold">Provider</th>
                                <th className="px-4 py-3 text-left font-semibold">Capabilities</th>
                                <th className="px-4 py-3 text-right font-semibold">Pricing</th>
                                <th className="px-4 py-3 text-right font-semibold">Limits</th>
                                <th className="px-4 py-3 text-right font-semibold">Usage</th>
                                <th className="px-4 py-3"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {planModels.map((pm, index) => (
                                <tr key={pm.id} className="hover:bg-muted/30">
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-2">
                                            <GripVertical className="h-4 w-4 text-muted-foreground cursor-move" />
                                            <select
                                                value={pm.priority}
                                                onChange={(e) => handleUpdatePriority(pm.id, parseInt(e.target.value))}
                                                className="w-16 rounded border border-border bg-background px-2 py-1 text-sm"
                                            >
                                                {[...Array(10)].map((_, i) => (
                                                    <option key={i + 1} value={i + 1}>{i + 1}</option>
                                                ))}
                                            </select>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="font-medium">{pm.aiModel.name}</div>
                                        <div className="text-xs text-muted-foreground font-mono truncate max-w-[150px]">
                                            {pm.aiModel.modelId}
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
                                            {pm.aiModel.provider.name}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex gap-1">
                                            {pm.aiModel.supportsTools && (
                                                <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-blue-500/10 text-blue-500" title="Tools">
                                                    <Wrench className="h-3 w-3" />
                                                </span>
                                            )}
                                            {pm.aiModel.supportsReasoning && (
                                                <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-purple-500/10 text-purple-500" title="Reasoning">
                                                    <Brain className="h-3 w-3" />
                                                </span>
                                            )}
                                            {pm.aiModel.supportsJson && (
                                                <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-amber-500/10 text-amber-500" title="JSON">
                                                    <FileJson className="h-3 w-3" />
                                                </span>
                                            )}
                                            {pm.aiModel.supportsVision && (
                                                <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-emerald-500/10 text-emerald-500" title="Vision">
                                                    <Eye className="h-3 w-3" />
                                                </span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-4 py-3 text-right text-xs">
                                        <div>${pm.aiModel.inputPricePerM.toFixed(2)}/M in</div>
                                        <div>${pm.aiModel.outputPricePerM.toFixed(2)}/M out</div>
                                    </td>
                                    <td className="px-4 py-3 text-right text-xs">
                                        {pm.maxTokens && <div>{pm.maxTokens.toLocaleString()} tokens</div>}
                                        {pm.monthlyCapUsd && <div>${pm.monthlyCapUsd.toFixed(2)}/mo cap</div>}
                                        {!pm.maxTokens && !pm.monthlyCapUsd && (
                                            <span className="text-muted-foreground">No limits</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        {pm.monthlyCapUsd ? (
                                            <div className="text-xs">
                                                ${pm.currentMonthUsd.toFixed(2)} / ${pm.monthlyCapUsd.toFixed(2)}
                                            </div>
                                        ) : (
                                            <div className="text-xs text-muted-foreground">
                                                ${pm.currentMonthUsd.toFixed(2)} used
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        <button
                                            onClick={() => handleRemoveModel(pm.id)}
                                            className="p-1 text-muted-foreground hover:text-red-500"
                                            title="Remove from plan"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Help text */}
            <div className="text-xs text-muted-foreground space-y-1">
                <p>• <strong>Priority 1</strong> = Primary model (used first when routing)</p>
                <p>• Models are tried in priority order; if one exceeds limits, the next is used</p>
                <p>• Only enabled models can be assigned. Disabled models are skipped during routing.</p>
            </div>
        </div>
    );
}
