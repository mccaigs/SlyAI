"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Plus, Layers, Loader2 } from "lucide-react";
import { AnimatePresence } from "framer-motion";
import { WorkspaceCard } from "./workspace-card";
import { CreateWorkspaceModal } from "./create-workspace-modal";
import { JoinWorkspaceModal } from "./join-workspace-modal";
import type { Workspace } from "./workspace-types";

export function WorkspaceList() {
  const router = useRouter();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);

  const fetchWorkspaces = useCallback(async () => {
    try {
      const res = await fetch("/api/workspaces");
      if (!res.ok) throw new Error("Failed to fetch workspaces");
      const data = await res.json();
      setWorkspaces(data.workspaces);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load workspaces");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWorkspaces();
  }, [fetchWorkspaces]);

  const handleWorkspaceClick = (workspace: Workspace) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    router.push(`/workspaces/${workspace.id}` as any);
  };

  const handleWorkspaceCreated = (workspace: { id: string; name: string }) => {
    setShowCreateModal(false);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    router.push(`/workspaces/${workspace.id}` as any);
  };

  const handleWorkspaceJoined = () => {
    setShowJoinModal(false);
    fetchWorkspaces();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-4 text-center text-destructive">
        {error}
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        {/* Actions */}
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition"
          >
            <Plus className="h-4 w-4" />
            New Workspace
          </button>
          <button
            onClick={() => setShowJoinModal(true)}
            className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted transition"
          >
            Join with Code
          </button>
        </div>

        {/* Workspace Grid */}
        {workspaces.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-16 px-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted mb-4">
              <Layers className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-medium mb-1">No workspaces yet</h3>
            <p className="text-sm text-muted-foreground text-center max-w-sm mb-4">
              Create a workspace for an assignment, project, or dissertation. Everything for that goal lives in one place.
            </p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition"
            >
              <Plus className="h-4 w-4" />
              Create your first workspace
            </button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {workspaces.map((workspace) => (
              <WorkspaceCard
                key={workspace.id}
                workspace={workspace}
                onClick={() => handleWorkspaceClick(workspace)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Modals */}
      <AnimatePresence>
        {showCreateModal && (
          <CreateWorkspaceModal
            onClose={() => setShowCreateModal(false)}
            onCreated={handleWorkspaceCreated}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showJoinModal && (
          <JoinWorkspaceModal
            onClose={() => setShowJoinModal(false)}
            onJoined={handleWorkspaceJoined}
          />
        )}
      </AnimatePresence>
    </>
  );
}
