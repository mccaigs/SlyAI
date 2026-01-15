"use client";

import { motion } from "framer-motion";
import { Sparkles, Plus } from "lucide-react";
import type { Agent } from "@/lib/agents/types";
import { AgentCard } from "./agent-card";

interface AgentGridProps {
  agents: Agent[];
  isLoading?: boolean;
  onOpenAgent: (agent: Agent) => void;
  onCloneAgent?: (agent: Agent) => void;
  onEditAgent?: (agent: Agent) => void;
  onDeleteAgent?: (agent: Agent) => void;
  onCreateAgent?: () => void;
}

export function AgentGrid({
  agents,
  isLoading,
  onOpenAgent,
  onCloneAgent,
  onEditAgent,
  onDeleteAgent,
  onCreateAgent,
}: AgentGridProps) {
  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="h-48 animate-pulse rounded-2xl border border-border/30 bg-muted/20"
          />
        ))}
      </div>
    );
  }

  if (agents.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex min-h-[400px] flex-col items-center justify-center rounded-2xl border border-border/40 bg-muted/10 px-6 py-12 text-center"
      >
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-400/20 to-orange-600/20">
          <Sparkles className="h-8 w-8 text-orange-500" />
        </div>
        <h3 className="mt-4 text-lg font-semibold text-foreground">No agents yet</h3>
        <p className="mt-2 max-w-md text-sm text-muted-foreground">
          Agents are specialized AI copilots for different academic tasks. Create your first agent
          or explore our pre-built collection to get started.
        </p>
        {onCreateAgent && (
          <button
            onClick={onCreateAgent}
            className="mt-6 flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            Create Agent
          </button>
        )}
      </motion.div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {agents.map((agent, index) => (
        <motion.div
          key={agent.id}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.05 }}
        >
          <AgentCard
            agent={agent}
            onOpen={onOpenAgent}
            onClone={onCloneAgent}
            onEdit={onEditAgent}
            onDelete={onDeleteAgent}
          />
        </motion.div>
      ))}
    </div>
  );
}
