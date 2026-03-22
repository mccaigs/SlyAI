"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import {
  Presentation,
  Plus,
  Loader2,
  Trash2,
  Clock,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

function formatDate(ts: number) {
  const d = new Date(ts);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export default function PresentationsPage() {
  const router = useRouter();
  const presentations = useQuery(api.presentations.listMyPresentations, {});
  const createPresentation = useMutation(api.presentations.createPresentation);
  const deletePresentation = useMutation(api.presentations.deletePresentation);

  const [isCreating, setIsCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleCreate = async () => {
    setIsCreating(true);
    try {
      const docId = await createPresentation({ title: "Untitled Presentation" });
      router.push(`/presentations/${docId}`);
    } catch (err) {
      console.error("Failed to create presentation:", err);
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteClick = (e: React.MouseEvent, docId: Id<"presentations">) => {
    e.stopPropagation();
    setConfirmDeleteId(docId);
  };

  const handleDeleteConfirm = async (e: React.MouseEvent, docId: Id<"presentations">) => {
    e.stopPropagation();
    setConfirmDeleteId(null);
    setDeletingId(docId);
    try {
      await deletePresentation({ presentationId: docId });
    } catch (err) {
      console.error("Failed to delete presentation:", err);
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteCancel = (e: React.MouseEvent) => {
    e.stopPropagation();
    setConfirmDeleteId(null);
  };

  const isLoading = presentations === undefined;

  return (
    <div className="flex flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto w-full max-w-screen-xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-foreground sm:text-2xl flex items-center gap-2">
              <Presentation className="h-6 w-6" />
              Presentations
            </h1>
            <p className="mt-1 text-sm text-muted-foreground sm:text-base">
              Create and present slide decks with text, shapes, and images.
            </p>
          </div>
          <button
            onClick={handleCreate}
            disabled={isCreating}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {isCreating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            {isCreating ? "Creating…" : "New presentation"}
          </button>
        </div>

        <div className="mt-6">
          {isLoading ? (
            <div className="flex min-h-[300px] items-center justify-center rounded-2xl border border-border/40 bg-muted/20">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : presentations.length === 0 ? (
            <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-border/40 bg-muted/20 p-6 text-center">
              <div className="rounded-full bg-primary/10 p-3">
                <Presentation className="h-8 w-8 text-primary" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-foreground">
                No presentations yet
              </h2>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                Create your first presentation with slides, text, shapes, and images. Present directly from the browser.
              </p>
              <button
                onClick={handleCreate}
                disabled={isCreating}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                Create your first presentation
              </button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {presentations.map((doc) => (
                <button
                  key={doc._id}
                  onClick={() => router.push(`/presentations/${doc._id}`)}
                  className="group relative flex flex-col rounded-xl border border-border bg-card p-4 text-left hover:bg-muted/30 hover:border-primary/30 transition"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                      <Presentation className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate text-foreground">
                        {doc.title}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {(() => {
                          try {
                            const slideCount = JSON.parse(doc.data).slides?.length ?? 0;
                            return `${slideCount} slide${slideCount === 1 ? "" : "s"} · ${doc.theme === "light" ? "Light" : "Dark"}`;
                          } catch {
                            return doc.theme === "light" ? "Light theme" : "Dark theme";
                          }
                        })()}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatDate(doc.updatedAt)}
                    </span>
                  </div>

                  {confirmDeleteId === doc._id ? (
                    <div className="absolute top-2 right-2 flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={(e) => handleDeleteCancel(e)}
                        className="rounded px-2 py-1 text-xs text-muted-foreground hover:bg-muted transition"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={(e) => handleDeleteConfirm(e, doc._id)}
                        className="rounded px-2 py-1 text-xs font-medium text-destructive hover:bg-destructive/10 transition"
                      >
                        Delete
                      </button>
                    </div>
                  ) : (
                    <div
                      onClick={(e) => handleDeleteClick(e, doc._id)}
                      className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition"
                      title="Delete presentation"
                    >
                      {deletingId === doc._id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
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
