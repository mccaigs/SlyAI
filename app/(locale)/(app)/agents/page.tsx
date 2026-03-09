"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import {
  Loader2,
  Sparkles,
  MessageSquare,
  ArrowRight,
  Plus,
  Lock,
  Copy,
  Check,
  Store,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { api } from "@/convex/_generated/api";
import { FeatureGuard } from "@/components/ui/feature-guard";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface AgentRecord {
  _id: string;
  slug: string;
  name: string;
  description?: string;
  systemPrompt: string;
  allowedTools: string[];
  status: "active" | "disabled";
}

export default function AgentsPage() {
  const router = useRouter();
  const t = useTranslations("agents");
  const agents = useQuery(api.agents.listMyAgents, {}) as
    | AgentRecord[]
    | undefined;
  const createAgent = useMutation(api.agents.createAgent);
  const duplicateAgent = useMutation(api.agents.duplicateAgent);
  const subscriptionAccess = useQuery(api.subscriptions.checkSubscriptionAccess, {});
  const featureAccess = useQuery(api.featureFlags.checkAIAccess, { feature: "agents" });
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const [duplicatedId, setDuplicatedId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    systemPrompt: "",
  });

  const handleAgentClick = (slug: string) => {
    router.push(`/agents/${slug}` as any);
  };

  const canCreateAgents = Boolean(
    subscriptionAccess?.allowed && featureAccess?.allowed
  );
  const canCreateAgentsKnown =
    subscriptionAccess !== undefined && featureAccess !== undefined;
  const createBlockedMessage = !canCreateAgentsKnown
    ? null
    : !featureAccess?.allowed
      ? featureAccess?.message ?? "Agent features are temporarily disabled."
      : !subscriptionAccess?.allowed
        ? subscriptionAccess?.message ??
          "An active subscription is required to create agents."
        : null;
  const hasAgents = Boolean(agents && agents.length > 0);

  const buildSlug = (name: string) =>
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64);

  const handleCreateAgent = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    if (!canCreateAgents) {
      setCreateError(
        createBlockedMessage ?? "Your current plan does not allow creating agents."
      );
      return;
    }

    const name = formData.name.trim();
    const systemPrompt = formData.systemPrompt.trim();
    const description = formData.description.trim();

    if (!name || !systemPrompt) {
      setCreateError("Name and system prompt are required.");
      return;
    }

    const slug = buildSlug(name);
    if (!slug) {
      setCreateError("Name must include letters or numbers.");
      return;
    }

    try {
      setIsCreating(true);
      await createAgent({
        slug,
        name,
        description: description || undefined,
        systemPrompt,
        allowedTools: ["chat"],
        status: "active",
      });
      setFormData({ name: "", description: "", systemPrompt: "" });
      setShowCreateForm(false);
    } catch (error) {
      setCreateError(
        error instanceof Error ? error.message : "Failed to create agent."
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleDuplicate = async (agentId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (duplicatingId) return;

    setDuplicatingId(agentId);
    setDuplicatedId(null);
    try {
      await duplicateAgent({ agentId: agentId as any });
      setDuplicatedId(agentId);
      setTimeout(() => setDuplicatedId(null), 2000);
    } catch {
      // Fail silently — user can retry
    } finally {
      setDuplicatingId(null);
    }
  };

  return (
    <FeatureGuard
      feature="agents_enabled"
      fallback={
        <div className="flex flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <div className="mx-auto w-full max-w-screen-xl">
            <div>
              <h1 className="text-xl font-semibold text-foreground sm:text-2xl flex items-center gap-2">
                <Sparkles className="h-6 w-6" />
                {t("title")}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground sm:text-base">
                {t("description")}
              </p>
            </div>
            <div className="mt-8 flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-border/40 bg-muted/20">
              <div className="rounded-full bg-primary/10 p-4">
                <Sparkles className="h-12 w-12 text-primary" />
              </div>
              <h2 className="mt-4 text-lg font-medium text-foreground">
                {t("unavailableTitle")}
              </h2>
              <p className="mt-2 max-w-md text-center text-sm text-muted-foreground">
                {t("unavailableDescription")}
              </p>
            </div>
          </div>
        </div>
      }
    >
      <div className="flex flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="mx-auto w-full max-w-screen-xl">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-semibold text-foreground sm:text-2xl flex items-center gap-2">
                <Sparkles className="h-6 w-6" />
                {t("title")}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground sm:text-base">
                {t("description")}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {!canCreateAgentsKnown ? (
                <Button type="button" disabled className="min-w-[170px]">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Checking access...
                </Button>
              ) : canCreateAgents ? (
                <Button
                  type="button"
                  onClick={() => setShowCreateForm(true)}
                  className="min-w-[170px]"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Create new agent
                </Button>
              ) : (
                <Link
                  href="/pricing"
                  className={cn(buttonVariants({ variant: "default" }), "min-w-[170px]")}
                >
                  <Lock className="mr-2 h-4 w-4" />
                  Upgrade to create agents
                </Link>
              )}
            </div>
          </div>

          {showCreateForm && (
            <div className="mt-6 rounded-2xl border border-border/40 bg-card p-4 sm:p-5">
              <h2 className="text-base font-semibold text-foreground sm:text-lg">
                Create new agent
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Add a custom assistant with its own instructions.
              </p>
              <form onSubmit={handleCreateAgent} className="mt-4 space-y-4">
                <div className="space-y-1">
                  <label className="text-sm font-medium text-foreground" htmlFor="agent-name">
                    Name
                  </label>
                  <input
                    id="agent-name"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, name: e.target.value }))
                    }
                    placeholder="e.g. Essay Coach"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none ring-offset-background transition focus-visible:ring-2 focus-visible:ring-ring"
                    maxLength={80}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label
                    className="text-sm font-medium text-foreground"
                    htmlFor="agent-description"
                  >
                    Description (optional)
                  </label>
                  <input
                    id="agent-description"
                    value={formData.description}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, description: e.target.value }))
                    }
                    placeholder="What this agent helps with"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none ring-offset-background transition focus-visible:ring-2 focus-visible:ring-ring"
                    maxLength={200}
                  />
                </div>
                <div className="space-y-1">
                  <label
                    className="text-sm font-medium text-foreground"
                    htmlFor="agent-system-prompt"
                  >
                    System prompt
                  </label>
                  <textarea
                    id="agent-system-prompt"
                    value={formData.systemPrompt}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, systemPrompt: e.target.value }))
                    }
                    placeholder="Define how this agent should respond..."
                    className="min-h-[120px] w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none ring-offset-background transition focus-visible:ring-2 focus-visible:ring-ring"
                    required
                  />
                </div>
                {createError && (
                  <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {createError}
                  </p>
                )}
                <div className="flex items-center justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setShowCreateForm(false);
                      setCreateError(null);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isCreating || !canCreateAgents}>
                    {isCreating ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      "Create agent"
                    )}
                  </Button>
                </div>
              </form>
            </div>
          )}

          <div className="mt-6 sm:mt-8">
            {agents === undefined ? (
              <div className="flex min-h-[300px] items-center justify-center rounded-2xl border border-border/40 bg-muted/20">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : !hasAgents ? (
              <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-border/40 bg-muted/20 p-6 text-center">
                <div className="rounded-full bg-primary/10 p-3">
                  <Sparkles className="h-8 w-8 text-primary" />
                </div>
                <h2 className="mt-4 text-lg font-semibold text-foreground">
                  You don&apos;t have any agents yet
                </h2>
                <p className="mt-2 max-w-md text-sm text-muted-foreground">
                  Agents are custom AI assistants with their own personality, instructions, and tools.
                  Create one from scratch or browse the Agent Store for ready-made templates.
                </p>
                <div className="mt-5">
                  {!canCreateAgentsKnown ? (
                    <Button type="button" disabled className="min-w-[190px]">
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Checking access...
                    </Button>
                  ) : canCreateAgents ? (
                    <Button
                      type="button"
                      size="lg"
                      onClick={() => setShowCreateForm(true)}
                      className="min-w-[190px]"
                    >
                      <Plus className="mr-2 h-4 w-4" />
                      Create new agent
                    </Button>
                  ) : (
                    <Link
                      href="/pricing"
                      className={cn(buttonVariants({ variant: "default", size: "lg" }))}
                    >
                      <Lock className="mr-2 h-4 w-4" />
                      Upgrade to create agents
                    </Link>
                  )}
                </div>
                {createBlockedMessage && (
                  <p className="mt-3 max-w-md text-sm text-muted-foreground">
                    {createBlockedMessage}
                  </p>
                )}
                <Link
                  href="/agents/store"
                  className="mt-3 inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
                >
                  <Store className="h-4 w-4" />
                  Browse the Agent Store
                </Link>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {agents.map((agent) => (
                  <button
                    key={agent._id}
                    onClick={() => handleAgentClick(agent.slug)}
                    className="group relative flex flex-col rounded-lg border border-border bg-card p-5 text-left hover:border-border/80 hover:shadow-sm transition-all"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <span className="rounded-full bg-primary/10 p-2 text-primary">
                          <Sparkles className="h-4 w-4" />
                        </span>
                        <div>
                          <h3 className="font-medium text-foreground">
                            {agent.name}
                          </h3>
                          <span
                            className={cn(
                              "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
                              agent.status === "active"
                                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                                : "bg-muted text-muted-foreground"
                            )}
                          >
                            {agent.status === "active" ? "Active" : "Disabled"}
                          </span>
                        </div>
                      </div>
                      <ArrowRight className="h-5 w-5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>

                    <p className="mt-3 text-sm text-muted-foreground line-clamp-2">
                      {agent.description?.trim() || "No description provided."}
                    </p>

                    <div className="mt-4 flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span>{t("clickToChat")} - {agent.allowedTools.length} tools</span>
                      </div>
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => handleDuplicate(agent._id, e)}
                        onKeyDown={(e) => { if (e.key === "Enter") handleDuplicate(agent._id, e as unknown as React.MouseEvent); }}
                        className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted/80 hover:text-foreground transition-colors z-10"
                      >
                        {duplicatingId === agent._id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : duplicatedId === agent._id ? (
                          <><Check className="h-3 w-3" /> Copied</>
                        ) : (
                          <><Copy className="h-3 w-3" /> Duplicate</>
                        )}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </FeatureGuard>
  );
}
