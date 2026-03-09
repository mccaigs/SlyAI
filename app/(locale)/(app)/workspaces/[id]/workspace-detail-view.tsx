"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowLeft,
  Settings,
  Trash2,
  Loader2,
  BookMarked,
  FolderOpen,
  Sparkles,
  Plus,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

type TabId = "overview" | "notes" | "files" | "agents" | "settings";

interface WorkspaceData {
  _id: Id<"workspaces">;
  name: string;
  description?: string;
  color?: string;
  icon?: string;
  userRole: "owner" | "member";
  memberCount: number;
  createdAt: number;
  updatedAt: number;
}

interface WorkspaceDetailViewProps {
  workspace: WorkspaceData;
}

export function WorkspaceDetailView({ workspace }: WorkspaceDetailViewProps) {
  const router = useRouter();
  const deleteWorkspace = useMutation(api.workspaces.deleteWorkspace);
  const updateWorkspace = useMutation(api.workspaces.updateWorkspace);
  const createNote = useMutation(api.notes.createNote);

  const workspaceNotes = useQuery(api.notes.listByWorkspace, { workspaceId: workspace._id });

  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [isDeleting, setIsDeleting] = useState(false);
  const [editName, setEditName] = useState(workspace.name);
  const [editDesc, setEditDesc] = useState(workspace.description || "");
  const [isSaving, setIsSaving] = useState(false);

  // Note creation within workspace
  const [showCreateNote, setShowCreateNote] = useState(false);
  const [noteTitle, setNoteTitle] = useState("");
  const [isCreatingNote, setIsCreatingNote] = useState(false);

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this workspace? This cannot be undone.")) {
      return;
    }
    setIsDeleting(true);
    try {
      await deleteWorkspace({ workspaceId: workspace._id });
      router.push("/workspaces");
    } catch (err) {
      console.error("Delete failed:", err);
      setIsDeleting(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await updateWorkspace({
        workspaceId: workspace._id,
        name: editName.trim() || workspace.name,
        description: editDesc.trim() || undefined,
      });
    } catch (err) {
      console.error("Save failed:", err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateNote = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = noteTitle.trim();
    if (!trimmed) return;
    setIsCreatingNote(true);
    try {
      const note = await createNote({ title: trimmed, workspaceId: workspace._id });
      setNoteTitle("");
      setShowCreateNote(false);
      if (note) {
        window.location.href = `/notes/${note._id}`;
      }
    } catch (err) {
      console.error("Create note failed:", err);
    } finally {
      setIsCreatingNote(false);
    }
  };

  const isOwner = workspace.userRole === "owner";

  const tabs: { id: TabId; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "notes", label: "Notes" },
    { id: "files", label: "Files" },
    { id: "agents", label: "Agents" },
    ...(isOwner ? [{ id: "settings" as const, label: "Settings" }] : []),
  ];

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="shrink-0 border-b border-border bg-background px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push("/workspaces")}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <span className="text-lg">{workspace.icon || "📚"}</span>
            <div className="min-w-0">
              <h1 className="font-semibold truncate">{workspace.name}</h1>
              {workspace.description && (
                <p className="text-sm text-muted-foreground truncate">{workspace.description}</p>
              )}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-4 flex gap-1 overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition whitespace-nowrap ${
                activeTab === tab.id
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        {/* Overview Tab */}
        {activeTab === "overview" && (
          <div className="max-w-2xl space-y-6">
            <div className="rounded-xl border border-border p-4 space-y-3">
              <h2 className="font-medium">Details</h2>
              <div className="grid gap-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Name</span>
                  <span className="font-medium">{workspace.name}</span>
                </div>
                {workspace.description && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Description</span>
                    <span className="font-medium">{workspace.description}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Role</span>
                  <span className="font-medium">{isOwner ? "Owner" : "Member"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Members</span>
                  <span className="font-medium">{workspace.memberCount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Created</span>
                  <span className="font-medium">{new Date(workspace.createdAt).toLocaleDateString("en-GB")}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Notes Tab */}
        {activeTab === "notes" && (
          <div className="max-w-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-medium flex items-center gap-2">
                <BookMarked className="h-4 w-4 text-muted-foreground" />
                Workspace Notes
              </h2>
              <button
                onClick={() => setShowCreateNote(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                New note
              </button>
            </div>

            {showCreateNote && (
              <form onSubmit={handleCreateNote} className="rounded-xl border border-border p-3 space-y-3">
                <input
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Note title..."
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  maxLength={200}
                  autoFocus
                />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setShowCreateNote(false)} className="text-xs text-muted-foreground hover:text-foreground">Cancel</button>
                  <button type="submit" disabled={isCreatingNote} className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-50">
                    {isCreatingNote && <Loader2 className="h-3 w-3 animate-spin" />}
                    Create
                  </button>
                </div>
              </form>
            )}

            {workspaceNotes === undefined ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : workspaceNotes.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-border/40 bg-muted/10 py-12 text-center">
                <BookMarked className="h-8 w-8 text-muted-foreground" />
                <p className="mt-3 text-sm text-muted-foreground">No notes in this workspace yet.</p>
                <button
                  onClick={() => setShowCreateNote(true)}
                  className="mt-3 text-xs text-primary hover:underline"
                >
                  Create a note
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {workspaceNotes.map((note) => (
                  <Link
                    key={note._id}
                    href={`/notes/${note._id}`}
                    className="flex items-center justify-between rounded-lg border border-border bg-card p-3 hover:bg-muted/50 transition"
                  >
                    <div className="min-w-0">
                      <h3 className="text-sm font-medium truncate">{note.title}</h3>
                      <p className="text-xs text-muted-foreground truncate">{note.content?.slice(0, 80) || "Empty note"}</p>
                    </div>
                    <span className="text-xs text-muted-foreground shrink-0 ml-3">
                      {new Date(note.updatedAt).toLocaleDateString("en-GB")}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Files Tab */}
        {activeTab === "files" && (
          <div className="max-w-2xl space-y-4">
            <h2 className="font-medium flex items-center gap-2">
              <FolderOpen className="h-4 w-4 text-muted-foreground" />
              Workspace Files
            </h2>
            <div className="flex flex-col items-center justify-center rounded-xl border border-border/40 bg-muted/10 py-12 text-center">
              <FolderOpen className="h-8 w-8 text-muted-foreground" />
              <p className="mt-3 text-sm text-muted-foreground">
                File management within workspaces is coming soon.
              </p>
              <Link href="/files" className="mt-2 text-xs text-primary hover:underline">
                Go to Files
              </Link>
            </div>
          </div>
        )}

        {/* Agents Tab */}
        {activeTab === "agents" && (
          <div className="max-w-2xl space-y-4">
            <h2 className="font-medium flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-muted-foreground" />
              Workspace Agents
            </h2>
            <div className="flex flex-col items-center justify-center rounded-xl border border-border/40 bg-muted/10 py-12 text-center">
              <Sparkles className="h-8 w-8 text-muted-foreground" />
              <p className="mt-3 text-sm text-muted-foreground">
                Agent assignment to workspaces is coming soon.
              </p>
              <Link href="/agents" className="mt-2 text-xs text-primary hover:underline">
                Go to My Agents
              </Link>
            </div>
          </div>
        )}

        {/* Settings Tab */}
        {activeTab === "settings" && isOwner && (
          <div className="max-w-2xl space-y-6">
            {/* Edit details */}
            <div className="rounded-xl border border-border p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Settings className="h-5 w-5 text-muted-foreground" />
                <h2 className="font-medium">Workspace details</h2>
              </div>
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-sm font-medium" htmlFor="edit-name">Name</label>
                  <input
                    id="edit-name"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none ring-offset-background transition focus-visible:ring-2 focus-visible:ring-ring"
                    maxLength={100}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium" htmlFor="edit-desc">Description</label>
                  <input
                    id="edit-desc"
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none ring-offset-background transition focus-visible:ring-2 focus-visible:ring-ring"
                    maxLength={200}
                  />
                </div>
                <button
                  onClick={handleSave}
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
                >
                  {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save changes
                </button>
              </div>
            </div>

            {/* Danger zone */}
            <div className="rounded-xl border border-destructive/50 p-4 space-y-3">
              <h3 className="font-medium text-destructive">Danger zone</h3>
              <p className="text-sm text-muted-foreground">
                Deleting this workspace is permanent and cannot be undone.
              </p>
              <button
                onClick={handleDelete}
                disabled={isDeleting}
                className="inline-flex items-center gap-2 rounded-lg bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 transition-colors disabled:opacity-50"
              >
                {isDeleting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                Delete workspace
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
