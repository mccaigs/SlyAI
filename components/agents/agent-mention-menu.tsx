"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Star } from "lucide-react";
import { cn } from "@/lib/utils";

interface AgentMention {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  color: string | null;
  description: string | null;
  category: string;
  isPrebuilt: boolean;
}

interface AgentMentionMenuProps {
  isOpen: boolean;
  query: string;
  onSelect: (agent: AgentMention) => void;
  onClose: () => void;
  position?: { top: number; left: number };
}

export function AgentMentionMenu({
  isOpen,
  query,
  onSelect,
  onClose,
  position,
}: AgentMentionMenuProps) {
  const [agents, setAgents] = useState<AgentMention[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const fetchAgents = useCallback(async (searchQuery: string) => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery) params.set("q", searchQuery);
      
      const res = await fetch(`/api/agents/mentions?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setAgents(data.agents || []);
        setSelectedIndex(0);
      }
    } catch (error) {
      console.error("Failed to fetch agents:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchAgents(query);
    }
  }, [isOpen, query, fetchAgents]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          setSelectedIndex((prev) => (prev + 1) % agents.length);
          break;
        case "ArrowUp":
          e.preventDefault();
          setSelectedIndex((prev) => (prev - 1 + agents.length) % agents.length);
          break;
        case "Enter":
          e.preventDefault();
          if (agents[selectedIndex]) {
            onSelect(agents[selectedIndex]);
          }
          break;
        case "Escape":
          e.preventDefault();
          onClose();
          break;
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, agents, selectedIndex, onSelect, onClose]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 8 }}
        className="absolute z-50 w-72 overflow-hidden rounded-xl border border-border bg-card shadow-xl"
        style={position ? { top: position.top, left: position.left } : { bottom: "100%", left: 0, marginBottom: 8 }}
      >
        <div className="border-b border-border px-3 py-2">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Sparkles className="h-3 w-3" />
            <span>Mention an agent</span>
          </div>
        </div>

        <div className="max-h-64 overflow-y-auto p-1 themable-scroll">
          {isLoading ? (
            <div className="flex items-center justify-center py-4">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            </div>
          ) : agents.length === 0 ? (
            <div className="py-4 text-center text-sm text-muted-foreground">
              No agents found
            </div>
          ) : (
            agents.map((agent, index) => (
              <button
                key={agent.id}
                onClick={() => onSelect(agent)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition",
                  index === selectedIndex
                    ? "bg-muted"
                    : "hover:bg-muted/50"
                )}
              >
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm"
                  style={{ backgroundColor: `${agent.color || "#f97316"}20` }}
                >
                  {agent.icon || "🤖"}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-foreground">
                      {agent.name}
                    </span>
                    {agent.isPrebuilt && (
                      <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />
                    )}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {agent.description || `@${agent.slug}`}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>

        <div className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
          <kbd className="rounded bg-muted px-1.5 py-0.5">↑↓</kbd> to navigate
          <span className="mx-2">•</span>
          <kbd className="rounded bg-muted px-1.5 py-0.5">Enter</kbd> to select
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
