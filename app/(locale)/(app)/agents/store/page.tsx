"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "convex/react";
import { Loader2, Store, Sparkles, ArrowRight, Copy, Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { api } from "@/convex/_generated/api";
import { PREBUILT_AGENTS } from "@/lib/agents/prebuilt-agents";
import type { CreateAgentInput } from "@/lib/agents/types";

interface AgentWithSlug extends CreateAgentInput {
  slug: string;
}

export default function AgentStorePage() {
  const router = useRouter();
  const t = useTranslations("agents");
  const createFromTemplate = useMutation(api.agents.createFromTemplate);
  const [agents, setAgents] = useState<AgentWithSlug[]>([]);
  const [loading, setLoading] = useState(true);
  const [duplicatingSlug, setDuplicatingSlug] = useState<string | null>(null);
  const [duplicatedSlug, setDuplicatedSlug] = useState<string | null>(null);

  useEffect(() => {
    // Load prebuilt agents
    setAgents(PREBUILT_AGENTS);
    setLoading(false);
  }, []);

  const handleAgentClick = (slug: string) => {
    router.push(`/agents/${slug}` as any);
  };

  const handleUseTemplate = async (agent: AgentWithSlug, e: React.MouseEvent) => {
    e.stopPropagation();
    if (duplicatingSlug) return;

    setDuplicatingSlug(agent.slug);
    setDuplicatedSlug(null);
    try {
      const created = await createFromTemplate({
        slug: agent.slug,
        name: agent.name,
        description: agent.description,
        systemPrompt: agent.systemPrompt,
        allowedTools: agent.allowedTools,
      });
      if (created) {
        router.push(`/agents/${created.slug}` as any);
        return;
      }
      setDuplicatedSlug(agent.slug);
      setTimeout(() => setDuplicatedSlug(null), 2000);
    } catch {
      // Fail silently — user can retry
    } finally {
      setDuplicatingSlug(null);
    }
  };

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      writing: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300",
      research: "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300",
      planning: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
      revision: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300",
      citations: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
      general: "bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-300",
    };
    return colors[category] || colors.general;
  };

  return (
    <div className="flex flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto w-full max-w-screen-xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-foreground sm:text-2xl flex items-center gap-2">
              <Store className="h-6 w-6" />
              {t("store.title")}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground sm:text-base">
              {t("store.description")}
            </p>
          </div>
        </div>

        <div className="mt-6 sm:mt-8">
          {loading ? (
            <div className="flex min-h-[300px] items-center justify-center rounded-2xl border border-border/40 bg-muted/20">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {agents.map((agent) => (
                <button
                  key={agent.slug}
                  onClick={() => handleAgentClick(agent.slug)}
                  className="group relative flex flex-col rounded-lg border border-border bg-card p-5 text-left hover:border-border/80 hover:shadow-sm transition-all"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{agent.icon}</span>
                      <div>
                        <h3 className="font-medium text-foreground">
                          {agent.name}
                        </h3>
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${getCategoryColor(
                            agent.category || "general"
                          )}`}
                        >
                          {agent.category}
                        </span>
                      </div>
                    </div>
                    <ArrowRight className="h-5 w-5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>

                  <p className="mt-3 text-sm text-muted-foreground line-clamp-2">
                    {agent.description}
                  </p>

                  <div className="mt-4 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{t("store.preBuiltAgent")}</span>
                    </div>
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => handleUseTemplate(agent, e)}
                      onKeyDown={(e) => { if (e.key === "Enter") handleUseTemplate(agent, e as unknown as React.MouseEvent); }}
                      className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-1 text-xs font-medium text-primary hover:bg-primary/20 transition-colors z-10"
                    >
                      {duplicatingSlug === agent.slug ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : duplicatedSlug === agent.slug ? (
                        <><Check className="h-3 w-3" /> Added</>
                      ) : (
                        <><Copy className="h-3 w-3" /> Use Template</>
                      )}
                    </span>
                  </div>

                  {agent.tags && agent.tags.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1">
                      {agent.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
