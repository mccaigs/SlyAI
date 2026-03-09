"use client";

import { useParams, useRouter } from "next/navigation";
import { useQuery } from "convex/react";
import { Loader2, ArrowLeft, Sparkles, Settings } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { SimpleChatInterface } from "@/components/chat/simple-chat-interface";

export default function AgentChatPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

  const agent = useQuery(api.agents.getBySlugForUser, { slug });

  // Loading
  if (agent === undefined) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Not found — agent doesn't exist for this user
  if (agent === null) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-4">
        <div className="rounded-full bg-primary/10 p-4">
          <Sparkles className="h-10 w-10 text-primary" />
        </div>
        <h2 className="text-lg font-semibold text-foreground">Agent not found</h2>
        <p className="max-w-md text-center text-sm text-muted-foreground">
          This agent doesn&apos;t exist in your library. You can create it from the Agent Store.
        </p>
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push("/agents")}
            className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            My Agents
          </button>
          <button
            onClick={() => router.push("/agents/store")}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Agent Store
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      {/* Agent header bar */}
      <div className="shrink-0 border-b border-border bg-background px-4 py-2 sm:px-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push("/agents")}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-primary/10 p-1.5 text-primary">
                <Sparkles className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h1 className="text-sm font-semibold truncate">{agent.name}</h1>
                {agent.description && (
                  <p className="text-xs text-muted-foreground truncate max-w-[300px]">{agent.description}</p>
                )}
              </div>
            </div>
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                agent.status === "active"
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {agent.status === "active" ? "Active" : "Disabled"}
            </span>
          </div>
          <button
            onClick={() => router.push("/agents")}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition"
            title="Agent settings"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Chat interface locked to this agent */}
      <div className="flex-1 min-h-0">
        <SimpleChatInterface
          userName={null}
          projectId={null}
          sessionId={null}
          agentSlug={agent.slug}
        />
      </div>
    </div>
  );
}
