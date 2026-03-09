"use client";

import { useParams } from "next/navigation";
import { useQuery } from "convex/react";
import { Loader2 } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { WorkspaceDetailView } from "./workspace-detail-view";

export default function WorkspacePage() {
  const params = useParams();
  const workspaceId = params.id as Id<"workspaces">;

  const workspace = useQuery(api.workspaces.getWorkspace, { workspaceId });

  if (workspace === undefined) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (workspace === null) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-4">
        <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-4 text-center text-destructive">
          Workspace not found or you do not have access.
        </div>
        <a
          href="/workspaces"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← Back to workspaces
        </a>
      </div>
    );
  }

  return <WorkspaceDetailView workspace={workspace} />;
}
