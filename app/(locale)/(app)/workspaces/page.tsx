"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import { Layers, Plus, Loader2, ArrowRight, Trash2 } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

export default function WorkspacesPage() {
  const workspaces = useQuery(api.workspaces.listMyWorkspaces, {});
  const createWorkspace = useMutation(api.workspaces.createWorkspace);
  const deleteWorkspace = useMutation(api.workspaces.deleteWorkspace);

  const [showCreate, setShowCreate] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setCreateError("Name is required.");
      return;
    }
    setIsCreating(true);
    try {
      await createWorkspace({
        name: trimmed,
        description: description.trim() || undefined,
        memoryScope: "PROJECT_ONLY",
      });
      setName("");
      setDescription("");
      setShowCreate(false);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Failed to create workspace.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleDelete = async (id: Id<"workspaces">) => {
    setDeletingId(id);
    try {
      await deleteWorkspace({ workspaceId: id });
    } catch (err) {
      console.error("Delete failed:", err);
    } finally {
      setDeletingId(null);
    }
  };

  const isLoading = workspaces === undefined;

  return (
    <div className="flex flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto w-full max-w-screen-xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-foreground sm:text-2xl flex items-center gap-2">
              <Layers className="h-6 w-6" />
              Workspaces
            </h1>
            <p className="mt-1 text-sm text-muted-foreground sm:text-base">
              Academic containers for assignments, projects, and dissertations.
            </p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            <Plus className="h-4 w-4" />
            New workspace
          </button>
        </div>

        {showCreate && (
          <div className="mt-6 rounded-2xl border border-border/40 bg-card p-4 sm:p-5">
            <h2 className="text-base font-semibold text-foreground sm:text-lg">
              Create workspace
            </h2>
            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div className="space-y-1">
                <label className="text-sm font-medium text-foreground" htmlFor="ws-name">
                  Name
                </label>
                <input
                  id="ws-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Dissertation Research"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none ring-offset-background transition focus-visible:ring-2 focus-visible:ring-ring"
                  maxLength={100}
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium text-foreground" htmlFor="ws-desc">
                  Description (optional)
                </label>
                <input
                  id="ws-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What this workspace is for"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none ring-offset-background transition focus-visible:ring-2 focus-visible:ring-ring"
                  maxLength={200}
                />
              </div>
              {createError && (
                <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {createError}
                </p>
              )}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => { setShowCreate(false); setCreateError(null); }}
                  className="rounded-lg px-3 py-2 text-sm text-muted-foreground hover:text-foreground transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
                >
                  {isCreating && <Loader2 className="h-4 w-4 animate-spin" />}
                  Create
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="mt-6">
          {isLoading ? (
            <div className="flex min-h-[300px] items-center justify-center rounded-2xl border border-border/40 bg-muted/20">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : workspaces.length === 0 ? (
            <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-border/40 bg-muted/20 p-6 text-center">
              <div className="rounded-full bg-primary/10 p-3">
                <Layers className="h-8 w-8 text-primary" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-foreground">
                No workspaces yet
              </h2>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                Create a workspace to organise your academic work.
              </p>
              <button
                onClick={() => setShowCreate(true)}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                <Plus className="h-4 w-4" />
                Create your first workspace
              </button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {workspaces.map((ws) => (
                <div
                  key={ws._id}
                  className="group relative flex flex-col rounded-lg border border-border bg-card p-5 hover:border-border/80 hover:shadow-sm transition-all"
                >
                  <Link href={`/workspaces/${ws._id}`} className="absolute inset-0 z-10" />
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{ws.icon || "📚"}</span>
                      <h3 className="font-medium text-foreground truncate">{ws.name}</h3>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                  {ws.description && (
                    <p className="mt-2 text-sm text-muted-foreground line-clamp-2">{ws.description}</p>
                  )}
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">
                      {ws.userRole === "owner" ? "Owner" : "Member"} · {new Date(ws.createdAt).toLocaleDateString("en-GB")}
                    </span>
                    {ws.userRole === "owner" && (
                      <button
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleDelete(ws._id); }}
                        disabled={deletingId === ws._id}
                        className="relative z-20 rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition disabled:opacity-50"
                        title="Delete workspace"
                      >
                        {deletingId === ws._id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
