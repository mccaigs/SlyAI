"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Plus, RefreshCw } from "lucide-react";
import type { Agent, AgentCategory } from "@/lib/agents/types";
import { AgentGrid } from "./agent-grid";
import { AgentFilters } from "./agent-filters";
import { CreateAgentModal, type AgentFormData } from "./create-agent-modal";

type FilterType = "all" | "prebuilt" | "my";

export function AgentsDashboard() {
  const router = useRouter();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeFilter, setActiveFilter] = useState<FilterType>("all");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<Agent | null>(null);

  const fetchAgents = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (activeFilter !== "all") params.set("filter", activeFilter);
      if (activeCategory) params.set("category", activeCategory);

      const res = await fetch(`/api/agents?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch agents");

      const data = await res.json();
      setAgents(data.agents || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load agents");
    } finally {
      setIsLoading(false);
    }
  }, [activeFilter, activeCategory]);

  useEffect(() => {
    fetchAgents();
  }, [fetchAgents]);

  const handleOpenAgent = (agent: Agent) => {
    router.push(`/agents/${agent.slug}` as any);
  };

  const handleCreateAgent = async (data: AgentFormData) => {
    const res = await fetch("/api/agents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      const error = await res.json();
      throw new Error(error.error || "Failed to create agent");
    }

    await fetchAgents();
  };

  const handleEditAgent = async (data: AgentFormData) => {
    if (!editingAgent) return;

    const res = await fetch(`/api/agents/${editingAgent.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      const error = await res.json();
      throw new Error(error.error || "Failed to update agent");
    }

    setEditingAgent(null);
    await fetchAgents();
  };

  const handleCloneAgent = async (agent: Agent) => {
    try {
      const res = await fetch(`/api/agents/${agent.id}/clone`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Failed to clone agent");
      }

      await fetchAgents();
    } catch (err) {
      console.error("Failed to clone agent:", err);
    }
  };

  const handleDeleteAgent = async (agent: Agent) => {
    if (!confirm(`Are you sure you want to delete "${agent.name}"?`)) return;

    try {
      const res = await fetch(`/api/agents/${agent.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Failed to delete agent");
      }

      await fetchAgents();
    } catch (err) {
      console.error("Failed to delete agent:", err);
    }
  };

  const openEditModal = (agent: Agent) => {
    setEditingAgent(agent);
    setIsCreateModalOpen(true);
  };

  const closeModal = () => {
    setIsCreateModalOpen(false);
    setEditingAgent(null);
  };

  return (
    <div className="space-y-6">
      {/* Single Line Header: Title | Filters | Actions */}
      <div className="flex items-center gap-4 border-b border-border/40 pb-4">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <h1 className="shrink-0 text-xl font-bold text-foreground">Agents</h1>
          
          <div className="h-6 w-px bg-border/60" />

          {/* Filters - Scrollable area that takes remaining space */}
          <div className="min-w-0 flex-1">
            <AgentFilters
              activeFilter={activeFilter}
              onFilterChange={setActiveFilter}
              activeCategory={activeCategory}
              onCategoryChange={setActiveCategory}
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={() => fetchAgents()}
            disabled={isLoading}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50"
            aria-label="Refresh agents"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
          </button>
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden md:inline">Create Agent</span>
            <span className="md:hidden">Create</span>
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-xl border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Grid */}
      <AgentGrid
        agents={agents}
        isLoading={isLoading}
        onOpenAgent={handleOpenAgent}
        onCloneAgent={handleCloneAgent}
        onEditAgent={openEditModal}
        onDeleteAgent={handleDeleteAgent}
        onCreateAgent={() => setIsCreateModalOpen(true)}
      />

      {/* Create/Edit Modal */}
      <CreateAgentModal
        isOpen={isCreateModalOpen}
        onClose={closeModal}
        onSubmit={editingAgent ? handleEditAgent : handleCreateAgent}
        editingAgent={editingAgent}
      />
    </div>
  );
}
