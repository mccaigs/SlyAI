"use client";

import { useState, useMemo } from "react";
import {
    Search,
    Filter,
    Power,
    Wrench,
    Brain,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    FileJson,
    Eye,
    MessageSquare,
    Image as ImageIcon,
    Code,
    Loader2,
    Check,
    X,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface AiModel {
    id: string;
    modelId: string;
    canonicalSlug: string;
    name: string;
    description: string | null;
    contextLength: number;
    inputPricePerM: number;
    outputPricePerM: number;
    supportsChat: boolean;
    supportsTools: boolean;
    supportsReasoning: boolean;
    supportsJson: boolean;
    supportsVision: boolean;
    supportsImage: boolean;
    supportsCode: boolean;
    enabled: boolean;
    displayOrder: number;
    createdAt: Date;
    updatedAt: Date;
    provider: {
        id: string;
        name: string;
        slug: string;
    };
}

interface ModelTableProps {
    initialModels: AiModel[];
    providers: { id: string; name: string; slug: string }[];
}

export function ModelTable({ initialModels, providers }: ModelTableProps) {
    const [models, setModels] = useState<AiModel[]>(initialModels);
    const [search, setSearch] = useState("");
    const [providerFilter, setProviderFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("all");
    const [toggling, setToggling] = useState<string | null>(null);

    // Filtering logic
    const filteredModels = useMemo(() => {
        return models.filter((model) => {
            const matchesSearch =
                model.name.toLowerCase().includes(search.toLowerCase()) ||
                model.modelId.toLowerCase().includes(search.toLowerCase());

            const matchesProvider = providerFilter === "all" || model.provider.id === providerFilter;

            const matchesStatus =
                statusFilter === "all" ||
                (statusFilter === "enabled" && model.enabled) ||
                (statusFilter === "disabled" && !model.enabled);

            return matchesSearch && matchesProvider && matchesStatus;
        });
    }, [models, search, providerFilter, statusFilter]);

    const handleToggle = async (id: string) => {
        setToggling(id);
        try {
            const response = await fetch(`/api/admin/models/${id}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "toggle" }),
            });

            const data = await response.json();

            if (response.ok) {
                setModels(models.map(m =>
                    m.id === id ? { ...m, enabled: data.enabled } : m
                ));
            } else {
                alert(data.error || "Failed to toggle model");
            }
        } catch (error) {
            console.error("Toggle error:", error);
            alert("Network error occurred");
        } finally {
            setToggling(null);
        }
    };

    return (
        <div className="space-y-4">
            {/* Filters */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-border bg-card p-4">
                <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                        type="text"
                        placeholder="Search models..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full rounded-lg border border-border bg-background pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                </div>

                <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                        <Filter className="h-4 w-4 text-muted-foreground" />
                        <select
                            value={providerFilter}
                            onChange={(e) => setProviderFilter(e.target.value)}
                            className="rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        >
                            <option value="all">All Providers</option>
                            {providers.map(p => (
                                <option key={p.id} value={p.id}>{p.name}</option>
                            ))}
                        </select>
                    </div>

                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                        <option value="all">All Status</option>
                        <option value="enabled">Enabled</option>
                        <option value="disabled">Disabled</option>
                    </select>
                </div>
            </div>

            {/* Table */}
            <div className="rounded-xl border border-border bg-card overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead>
                            <tr className="border-b border-border bg-muted/50">
                                <th className="px-4 py-3 font-semibold">Model</th>
                                <th className="px-4 py-3 font-semibold">Provider</th>
                                <th className="px-4 py-3 font-semibold">Context</th>
                                <th className="px-4 py-3 font-semibold text-right">Pricing (1M tokens)</th>
                                <th className="px-4 py-3 font-semibold">Capabilities</th>
                                <th className="px-4 py-3 font-semibold">Status</th>
                                <th className="px-4 py-3 font-semibold text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {filteredModels.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                                        No models found matching your criteria.
                                    </td>
                                </tr>
                            ) : (
                                filteredModels.map((model) => (
                                    <tr key={model.id} className="hover:bg-muted/30 transition-colors group">
                                        <td className="px-4 py-3">
                                            <div className="font-medium">{model.name}</div>
                                            <div className="text-xs text-muted-foreground font-mono truncate max-w-[200px]" title={model.modelId}>
                                                {model.modelId}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
                                                {model.provider.name}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-muted-foreground">
                                            {(model.contextLength / 1024).toFixed(0)}k
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="text-xs">
                                                <span className="text-muted-foreground">In:</span> ${model.inputPricePerM.toFixed(2)}
                                            </div>
                                            <div className="text-xs">
                                                <span className="text-muted-foreground">Out:</span> ${model.outputPricePerM.toFixed(2)}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex flex-wrap gap-1">
                                                {model.supportsChat && (
                                                    <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-blue-500/10 text-blue-500" title="Chat">
                                                        <MessageSquare className="h-3 w-3" />
                                                    </span>
                                                )}
                                                {model.supportsReasoning && (
                                                    <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-purple-500/10 text-purple-500" title="Reasoning">
                                                        <Brain className="h-3 w-3" />
                                                    </span>
                                                )}
                                                {model.supportsTools && (
                                                    <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-amber-500/10 text-amber-500" title="Tools">
                                                        <Wrench className="h-3 w-3" />
                                                    </span>
                                                )}
                                                {model.supportsCode && (
                                                    <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-orange-500/10 text-orange-500" title="Coding">
                                                        <Code className="h-3 w-3" />
                                                    </span>
                                                )}
                                                {model.supportsVision && (
                                                    <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-emerald-500/10 text-emerald-500" title="Vision">
                                                        <Eye className="h-3 w-3" />
                                                    </span>
                                                )}
                                                {model.supportsImage && (
                                                    <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-pink-500/10 text-pink-500" title="Images">
                                                        <ImageIcon className="h-3 w-3" />
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className={cn(
                                                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
                                                model.enabled
                                                    ? "bg-green-500/10 text-green-500"
                                                    : "bg-muted text-muted-foreground"
                                            )}>
                                                {model.enabled ? (
                                                    <><Check className="h-2 w-2" /> Enabled</>
                                                ) : (
                                                    <><X className="h-2 w-2" /> Disabled</>
                                                )}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <button
                                                onClick={() => handleToggle(model.id)}
                                                disabled={toggling === model.id}
                                                className={cn(
                                                    "inline-flex items-center justify-center rounded-lg p-2 text-sm font-medium transition-colors hover:bg-muted",
                                                    model.enabled ? "text-muted-foreground hover:text-red-500" : "text-green-500 hover:text-green-600"
                                                )}
                                            >
                                                {toggling === model.id ? (
                                                    <Loader2 className="h-4 w-4 animate-spin" />
                                                ) : (
                                                    <Power className="h-4 w-4" />
                                                )}
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground">
                <p>Showing {filteredModels.length} of {models.length} models</p>
                <p>Models are synced from API Providers</p>
            </div>
        </div>
    );
}
