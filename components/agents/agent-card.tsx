"use client";

import { motion } from "framer-motion";
import { MoreHorizontal, Play, Copy, Pencil, Trash2, Star, Users } from "lucide-react";
import { useState } from "react";
import type { Agent } from "@/lib/agents/types";
import { cn } from "@/lib/utils";

interface AgentCardProps {
  agent: Agent;
  onOpen: (agent: Agent) => void;
  onClone?: (agent: Agent) => void;
  onEdit?: (agent: Agent) => void;
  onDelete?: (agent: Agent) => void;
}

export function AgentCard({ agent, onOpen, onClone, onEdit, onDelete }: AgentCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const categoryColors: Record<string, string> = {
    writing: "bg-orange-500/10 text-orange-400 border-orange-500/20",
    research: "bg-purple-500/10 text-purple-400 border-purple-500/20",
    revision: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
    planning: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    citations: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    general: "bg-slate-500/10 text-slate-400 border-slate-500/20",
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="group relative flex flex-col rounded-2xl border border-border/50 bg-card/60 p-5 backdrop-blur-sm transition-all hover:border-border hover:bg-card/80 hover:shadow-lg"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="flex h-11 w-11 items-center justify-center rounded-xl text-xl"
            style={{ backgroundColor: `${agent.color || '#f97316'}20`, color: agent.color || '#f97316' }}
          >
            {agent.icon || "🤖"}
          </div>
          <div className="min-w-0">
            <h3 className="truncate font-semibold text-foreground">{agent.name}</h3>
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium capitalize",
                  categoryColors[agent.category] || categoryColors.general
                )}
              >
                {agent.category}
              </span>
              {agent.isPrebuilt && (
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  Official
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Menu */}
        <div className="relative">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen(!menuOpen);
            }}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground opacity-0 transition hover:bg-muted hover:text-foreground group-hover:opacity-100"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setMenuOpen(false)}
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="absolute right-0 top-full z-50 mt-1 w-40 rounded-xl border border-border bg-card p-1 shadow-xl"
              >
                {onClone && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuOpen(false);
                      onClone(agent);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-foreground transition hover:bg-muted"
                  >
                    <Copy className="h-4 w-4 text-muted-foreground" />
                    Clone
                  </button>
                )}
                {!agent.isPrebuilt && agent.isOwner && onEdit && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuOpen(false);
                      onEdit(agent);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-foreground transition hover:bg-muted"
                  >
                    <Pencil className="h-4 w-4 text-muted-foreground" />
                    Edit
                  </button>
                )}
                {!agent.isPrebuilt && agent.isOwner && onDelete && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuOpen(false);
                      onDelete(agent);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-destructive transition hover:bg-destructive/10"
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete
                  </button>
                )}
              </motion.div>
            </>
          )}
        </div>
      </div>

      {/* Description */}
      <p className="mt-3 line-clamp-2 flex-1 text-sm text-muted-foreground">
        {agent.description || "No description provided."}
      </p>

      {/* Footer */}
      <div className="mt-4 flex items-center justify-between">
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="capitalize">{agent.tone}</span>
          <span>•</span>
          <span className="capitalize">{agent.academicLevel}</span>
        </div>
        <button
          onClick={() => onOpen(agent)}
          className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
        >
          <Play className="h-3.5 w-3.5" />
          Open
        </button>
      </div>

      {/* Status badge for drafts */}
      {agent.status === "draft" && (
        <div className="absolute -right-1 -top-1 rounded-full bg-amber-500 px-2 py-0.5 text-xs font-medium text-white">
          Draft
        </div>
      )}
    </motion.div>
  );
}
