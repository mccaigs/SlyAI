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
    Cpu,
} from "lucide-react";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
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
    defaultAutoModelId?: string | null;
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
    const [defaultAutoModelId, setDefaultAutoModelId] = useState<string | null>(plan.defaultAutoModelId || null);
    const [savingDefault, setSavingDefault] = useState(false);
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
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            } catch (_err) {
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

    const handleSetDefaultAutoModel = async (modelId: string | null) => {
        setSavingDefault(true);
        setError(null);
        
        try {
            const response = await fetch(`/api/admin/plans/${plan.id}/models`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ defaultAutoModelId: modelId }),
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || "Failed to update default model");
            }

            setDefaultAutoModelId(modelId);
            setSuccess("Default Auto model updated successfully");
            setTimeout(() => setSuccess(null), 3000);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to update default model");
        } finally {
            setSavingDefault(false);
        }
    };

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
                    <div className="flex items-center gap-3">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted/60">
                            <Cpu className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <div>
                            <h2 className="text-lg font-semibold tracking-tight">AI Models</h2>
                            <p className="text-sm text-muted-foreground mt-0.5">
                                Configure which AI models are available for this plan
                            </p>
                        </div>
                    </div>
                    {!showAddForm && unassignedModels.length > 0 && (
                        <button
                            onClick={() => setShowAddForm(true)}
                            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
                        >
                            <Plus className="h-4 w-4" />
                            Add Model
                        </button>
                    )}
                </div>
            </div>

            {/* Content */}
            <div className="p-6 space-y-6">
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

                {/* Add Model Form */}
                {showAddForm && (
                    <div className="rounded-xl border border-primary/40 bg-primary/[0.03] p-5 space-y-4">
                        <h3 className="font-semibold">Add Model to Plan</h3>

                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            <div className="sm:col-span-2 lg:col-span-3">
                                <label className="mb-1.5 block text-sm font-medium">Select Model</label>
                                <select
                                    value={selectedModelId}
                                    onChange={(e) => setSelectedModelId(e.target.value)}
                                    className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary"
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
                                <label className="mb-1.5 block text-sm font-medium">Max Tokens <span className="text-muted-foreground font-normal">(Optional)</span></label>
                                <input
                                    type="number"
                                    value={addFormData.maxTokens}
                                    onChange={(e) => setAddFormData({ ...addFormData, maxTokens: e.target.value })}
                                    placeholder="e.g., 4096"
                                    className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
                                />
                                <p className="mt-1 text-xs text-muted-foreground">Leave empty for no limit</p>
                            </div>

                            <div>
                                <label className="mb-1.5 block text-sm font-medium">Monthly Cap USD <span className="text-muted-foreground font-normal">(Optional)</span></label>
                                <input
                                    type="number"
                                    step="0.01"
                                    value={addFormData.monthlyCapUsd}
                                    onChange={(e) => setAddFormData({ ...addFormData, monthlyCapUsd: e.target.value })}
                                    placeholder="e.g., 10.00"
                                    className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
                                />
                                <p className="mt-1 text-xs text-muted-foreground">Leave empty for no cap</p>
                            </div>

                            <div>
                                <label className="mb-1.5 block text-sm font-medium">Monthly Token Limit <span className="text-muted-foreground font-normal">(Optional)</span></label>
                                <input
                                    type="number"
                                    value={addFormData.monthlyTokenLimit}
                                    onChange={(e) => setAddFormData({ ...addFormData, monthlyTokenLimit: e.target.value })}
                                    placeholder="e.g., 100000"
                                    className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
                                />
                                <p className="mt-1 text-xs text-muted-foreground">For per-model allocation mode</p>
                            </div>

                            <div>
                                <label className="mb-1.5 block text-sm font-medium">Daily Token Limit <span className="text-muted-foreground font-normal">(Optional)</span></label>
                                <input
                                    type="number"
                                    value={addFormData.dailyTokenLimit}
                                    onChange={(e) => setAddFormData({ ...addFormData, dailyTokenLimit: e.target.value })}
                                    placeholder="e.g., 5000"
                                    className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
                                />
                                <p className="mt-1 text-xs text-muted-foreground">Daily cap for this model</p>
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 pt-2">
                            <button
                                onClick={() => {
                                    setShowAddForm(false);
                                    setSelectedModelId("");
                                    setAddFormData({ maxTokens: "", monthlyCapUsd: "", monthlyTokenLimit: "", dailyTokenLimit: "" });
                                }}
                                className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted/50 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleAddModel}
                                disabled={!selectedModelId || adding}
                                className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
                            >
                                {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                                {adding ? "Adding..." : "Add Model"}
                            </button>
                        </div>
                    </div>
                )}

                {/* Model List */}
                {planModels.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border/60 bg-muted/20 p-10 text-center">
                        <Cpu className="h-10 w-10 mx-auto text-muted-foreground/50 mb-3" />
                        <p className="text-muted-foreground font-medium">No models assigned to this plan yet.</p>
                        <p className="text-sm text-muted-foreground mt-1">
                            Add models to enable AI features for subscribers.
                        </p>
                    </div>
                ) : (
                    <div className="rounded-xl border border-border/60 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b border-border/60 bg-muted/30">
                                        <th className="px-4 py-3 text-left font-semibold text-xs uppercase tracking-wide text-muted-foreground">Priority</th>
                                        <th className="px-4 py-3 text-left font-semibold text-xs uppercase tracking-wide text-muted-foreground">Model</th>
                                        <th className="px-4 py-3 text-left font-semibold text-xs uppercase tracking-wide text-muted-foreground">Provider</th>
                                        <th className="px-4 py-3 text-left font-semibold text-xs uppercase tracking-wide text-muted-foreground">Capabilities</th>
                                        <th className="px-4 py-3 text-right font-semibold text-xs uppercase tracking-wide text-muted-foreground">Pricing</th>
                                        <th className="px-4 py-3 text-right font-semibold text-xs uppercase tracking-wide text-muted-foreground">Limits</th>
                                        <th className="px-4 py-3 text-right font-semibold text-xs uppercase tracking-wide text-muted-foreground">Usage</th>
                                        <th className="px-4 py-3 w-12"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/40">
                                    {/* eslint-disable-next-line @typescript-eslint/no-unused-vars */}
                                    {planModels.map((pm, _index) => (
                                        <tr key={pm.id} className="hover:bg-muted/20 transition-colors">
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-2">
                                                    <GripVertical className="h-4 w-4 text-muted-foreground/50 cursor-move" />
                                                    <select
                                                        value={pm.priority}
                                                        onChange={(e) => handleUpdatePriority(pm.id, parseInt(e.target.value))}
                                                        className="w-16 rounded border border-border bg-background px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
                                                    >
                                                        {[...Array(10)].map((_, i) => (
                                                            <option key={i + 1} value={i + 1}>{i + 1}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="font-medium">{pm.aiModel.name}</div>
                                                <div className="text-xs text-muted-foreground font-mono truncate max-w-[180px]">
                                                    {pm.aiModel.modelId}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className="inline-flex items-center rounded-full bg-muted/60 px-2.5 py-1 text-xs font-medium">
                                                    {pm.aiModel.provider.name}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex gap-1.5">
                                                    {pm.aiModel.supportsTools && (
                                                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-blue-500/10 text-blue-500" title="Tools">
                                                            <Wrench className="h-3.5 w-3.5" />
                                                        </span>
                                                    )}
                                                    {pm.aiModel.supportsReasoning && (
                                                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-purple-500/10 text-purple-500" title="Reasoning">
                                                            <Brain className="h-3.5 w-3.5" />
                                                        </span>
                                                    )}
                                                    {pm.aiModel.supportsJson && (
                                                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-amber-500/10 text-amber-500" title="JSON">
                                                            <FileJson className="h-3.5 w-3.5" />
                                                        </span>
                                                    )}
                                                    {pm.aiModel.supportsVision && (
                                                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-500" title="Vision">
                                                            <Eye className="h-3.5 w-3.5" />
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-right text-xs">
                                                <div className="text-foreground">${pm.aiModel.inputPricePerM.toFixed(2)}/M in</div>
                                                <div className="text-muted-foreground">${pm.aiModel.outputPricePerM.toFixed(2)}/M out</div>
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
                                                        <span className="text-foreground">${pm.currentMonthUsd.toFixed(2)}</span>
                                                        <span className="text-muted-foreground"> / ${pm.monthlyCapUsd.toFixed(2)}</span>
                                                    </div>
                                                ) : (
                                                    <div className="text-xs text-muted-foreground">
                                                        ${pm.currentMonthUsd.toFixed(2)} used
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3">
                                                <button
                                                    onClick={() => handleRemoveModel(pm.id)}
                                                    className="p-1.5 rounded-lg text-muted-foreground hover:bg-red-500/10 hover:text-red-500 transition-colors"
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
                    </div>
                )}

                {/* Default Auto Model Selector */}
                {planModels.length > 0 && (
                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-5 space-y-3">
                        <div className="flex items-center gap-2">
                            <Cpu className="h-4 w-4 text-amber-600" />
                            <h3 className="font-semibold text-amber-900 dark:text-amber-100">Default Auto Model</h3>
                        </div>
                        <p className="text-sm text-muted-foreground">
                            When users select &quot;Auto&quot; in the chat UI, this model will be used. It must be one of the allowed models above.
                        </p>
                        <div className="flex items-center gap-3">
                            <select
                                value={defaultAutoModelId || ""}
                                onChange={(e) => handleSetDefaultAutoModel(e.target.value || null)}
                                disabled={savingDefault}
                                className="flex-1 rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary disabled:opacity-50"
                            >
                                <option value="">Select a default model...</option>
                                {planModels.map(pm => (
                                    <option key={pm.aiModelId} value={pm.aiModelId}>
                                        {pm.aiModel.name} ({pm.aiModel.provider.name})
                                    </option>
                                ))}
                            </select>
                            {savingDefault && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                        </div>
                        {!defaultAutoModelId && (
                            <p className="text-xs text-amber-600 flex items-center gap-1.5">
                                <AlertCircle className="h-3.5 w-3.5" />
                                Warning: No default model set. Users won&apos;t be able to use &quot;Auto&quot; selection.
                            </p>
                        )}
                    </div>
                )}

                {/* Help text */}
                <div className="rounded-lg bg-muted/30 border border-border/40 p-4 text-xs text-muted-foreground space-y-1">
                    <p>• <strong>Priority 1</strong> = Primary model (used first when routing)</p>
                    <p>• Models are tried in priority order; if one exceeds limits, the next is used</p>
                    <p>• Only enabled models can be assigned. Disabled models are skipped during routing.</p>
                    <p>• <strong>Default Auto Model</strong> = The model used when users select &quot;Auto&quot; in chat</p>
                </div>
            </div>
        </div>
    );
}
