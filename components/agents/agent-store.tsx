"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Store, Star, TrendingUp, Sparkles, Copy, ArrowRight } from "lucide-react";
import type { Agent } from "@/lib/agents/types";
import { cn } from "@/lib/utils";

export function AgentStore() {
  const router = useRouter();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [cloningId, setCloningId] = useState<string | null>(null);

  useEffect(() => {
    fetchAgents();
  }, []);

  const fetchAgents = async () => {
    try {
      const res = await fetch("/api/agents?filter=prebuilt");
      if (res.ok) {
        const data = await res.json();
        setAgents(data.agents || []);
      }
    } catch (error) {
      console.error("Failed to fetch agents:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClone = async (agent: Agent) => {
    setCloningId(agent.id);
    try {
      const res = await fetch(`/api/agents/${agent.id}/clone`, {
        method: "POST",
      });
      if (res.ok) {
        const cloned = await res.json();
        router.push(`/agents/${cloned.slug}` as any);
      }
    } catch (error) {
      console.error("Failed to clone agent:", error);
    } finally {
      setCloningId(null);
    }
  };

  const handleOpen = (agent: Agent) => {
    router.push(`/agents/${agent.slug}` as any);
  };

  const featuredAgents = agents.filter((a) => a.isFeatured);
  const categories = [...new Set(agents.map((a) => a.category))];

  if (isLoading) {
    return (
      <div className="space-y-8">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-muted/30" />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-2xl bg-muted/20" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-400/20 to-orange-600/20">
            <Store className="h-6 w-6 text-orange-500" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Agent Store</h1>
            <p className="text-muted-foreground">
              Discover official AI agents built for academic workflows
            </p>
          </div>
        </div>
      </div>

      {/* Featured Section */}
      {featuredAgents.length > 0 && (
        <section>
          <div className="mb-4 flex items-center gap-2">
            <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
            <h2 className="text-lg font-semibold text-foreground">Featured Agents</h2>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featuredAgents.map((agent, index) => (
              <motion.div
                key={agent.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className="group relative overflow-hidden rounded-2xl border border-border/50 bg-gradient-to-br from-card/80 to-card/40 p-6 backdrop-blur-sm transition-all hover:border-border hover:shadow-xl"
              >
                {/* Accent gradient */}
                <div
                  className="absolute inset-0 opacity-10 transition-opacity group-hover:opacity-20"
                  style={{
                    background: `linear-gradient(135deg, ${agent.color || "#f97316"}40 0%, transparent 60%)`,
                  }}
                />

                <div className="relative">
                  {/* Header */}
                  <div className="flex items-start justify-between">
                    <div
                      className="flex h-14 w-14 items-center justify-center rounded-2xl text-2xl"
                      style={{ backgroundColor: `${agent.color || "#f97316"}20` }}
                    >
                      {agent.icon || "🤖"}
                    </div>
                    <span className="flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-500">
                      <Star className="h-3 w-3 fill-current" />
                      Featured
                    </span>
                  </div>

                  {/* Content */}
                  <h3 className="mt-4 text-lg font-semibold text-foreground">{agent.name}</h3>
                  <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
                    {agent.description}
                  </p>

                  {/* Meta */}
                  <div className="mt-4 flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="capitalize">{agent.category}</span>
                    <span>•</span>
                    <span className="capitalize">{agent.tone} tone</span>
                  </div>

                  {/* Actions */}
                  <div className="mt-5 flex gap-2">
                    <button
                      onClick={() => handleOpen(agent)}
                      className="flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium transition"
                      style={{ backgroundColor: agent.color || "#f97316", color: "white" }}
                    >
                      Try Now
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleClone(agent)}
                      disabled={cloningId === agent.id}
                      className="flex items-center justify-center rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </section>
      )}

      {/* Browse by Category */}
      {categories.map((category) => {
        const categoryAgents = agents.filter((a) => a.category === category && !a.isFeatured);
        if (categoryAgents.length === 0) return null;

        return (
          <section key={category}>
            <h2 className="mb-4 text-lg font-semibold capitalize text-foreground">{category}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categoryAgents.map((agent) => (
                <div
                  key={agent.id}
                  className="group flex items-center gap-4 rounded-xl border border-border/50 bg-card/60 p-4 transition-all hover:border-border hover:bg-card"
                >
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-xl"
                    style={{ backgroundColor: `${agent.color || "#f97316"}20` }}
                  >
                    {agent.icon || "🤖"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-medium text-foreground">{agent.name}</h3>
                    <p className="truncate text-sm text-muted-foreground">{agent.description}</p>
                  </div>
                  <button
                    onClick={() => handleOpen(agent)}
                    className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium text-primary transition hover:bg-primary/10"
                  >
                    Open
                  </button>
                </div>
              ))}
            </div>
          </section>
        );
      })}

      {/* Empty State */}
      {agents.length === 0 && (
        <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-border/40 bg-muted/10 text-center">
          <Sparkles className="h-12 w-12 text-muted-foreground/50" />
          <h3 className="mt-4 text-lg font-semibold text-foreground">No agents available</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Check back soon for new official agents!
          </p>
        </div>
      )}
    </div>
  );
}
