"use client";

import { FileText, MessageSquare, Users } from "lucide-react";
import type { Workspace } from "./workspace-types";

interface WorkspaceCardProps {
  workspace: Workspace;
  onClick: () => void;
}

export function WorkspaceCard({ workspace, onClick }: WorkspaceCardProps) {
  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays} days ago`;
    return date.toLocaleDateString("en-GB");
  };

  return (
    <button
      onClick={onClick}
      className="w-full text-left rounded-xl border border-border bg-card p-4 hover:border-primary/50 hover:shadow-md transition group"
    >
      <div className="flex items-start gap-3">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xl"
          style={{ backgroundColor: workspace.color ? `${workspace.color}20` : undefined }}
        >
          {workspace.icon || "📚"}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-medium truncate group-hover:text-primary transition">
              {workspace.name}
            </h3>
            {workspace.role === "member" && (
              <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                Shared
              </span>
            )}
          </div>
          {workspace.description && (
            <p className="mt-0.5 text-sm text-muted-foreground truncate">
              {workspace.description}
            </p>
          )}
          <div className="mt-2 flex items-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <FileText className="h-3.5 w-3.5" />
              {workspace._count.files}
            </span>
            <span className="flex items-center gap-1">
              <MessageSquare className="h-3.5 w-3.5" />
              {workspace._count.messages}
            </span>
            {workspace._count.members > 0 && (
              <span className="flex items-center gap-1">
                <Users className="h-3.5 w-3.5" />
                {workspace._count.members + 1}
              </span>
            )}
            <span className="ml-auto">{formatDate(workspace.updatedAt)}</span>
          </div>
        </div>
      </div>
    </button>
  );
}
