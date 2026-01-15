"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  FileText,
  MessageSquare,
  Users,
  Settings,
  Share2,
  Loader2,
  Copy,
  Check,
  Trash2,
  LogOut,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { WorkspaceChat } from "./workspace-chat";
import { WorkspaceFiles } from "./workspace-files";
import { WorkspaceMembers } from "./workspace-members";

interface WorkspaceViewProps {
  workspaceId: string;
}

interface WorkspaceData {
  id: string;
  name: string;
  description: string | null;
  color: string | null;
  icon: string | null;
  inviteCode: string | null;
  userRole: "owner" | "member";
  _count: {
    files: number;
    messages: number;
  };
  members: Array<{
    user: {
      id: string;
      name: string | null;
      email: string;
      image: string | null;
    };
  }>;
}

type TabType = "chat" | "files" | "members" | "settings";

export function WorkspaceView({ workspaceId }: WorkspaceViewProps) {
  const router = useRouter();
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>("chat");
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [isGeneratingInvite, setIsGeneratingInvite] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);

  const fetchWorkspace = useCallback(async () => {
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}`);
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to load workspace");
      }
      const data = await res.json();
      setWorkspace(data.workspace);
      setInviteCode(data.workspace.inviteCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load workspace");
    } finally {
      setIsLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    fetchWorkspace();
  }, [fetchWorkspace]);

  const handleGenerateInvite = async () => {
    setIsGeneratingInvite(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "generate_invite" }),
      });
      const data = await res.json();
      if (res.ok) {
        setInviteCode(data.inviteCode);
      }
    } catch (err) {
      console.error("Failed to generate invite:", err);
    } finally {
      setIsGeneratingInvite(false);
    }
  };

  const handleCopyInvite = async () => {
    if (!inviteCode) return;
    await navigator.clipboard.writeText(inviteCode);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2000);
  };

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this workspace? This cannot be undone.")) {
      return;
    }
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}`, { method: "DELETE" });
      if (res.ok) {
        router.push("/workspaces");
      }
    } catch (err) {
      console.error("Failed to delete workspace:", err);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleLeave = async () => {
    if (!confirm("Are you sure you want to leave this workspace?")) {
      return;
    }
    setIsLeaving(true);
    try {
      const res = await fetch(`/api/workspaces/join?workspaceId=${workspaceId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        router.push("/workspaces");
      }
    } catch (err) {
      console.error("Failed to leave workspace:", err);
    } finally {
      setIsLeaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !workspace) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-4">
        <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-4 text-center text-destructive">
          {error || "Workspace not found"}
        </div>
        <button
          onClick={() => router.push("/workspaces")}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to workspaces
        </button>
      </div>
    );
  }

  const tabs = [
    { id: "chat" as const, label: "Chat", icon: MessageSquare, count: workspace._count.messages },
    { id: "files" as const, label: "Files", icon: FileText, count: workspace._count.files },
    { id: "members" as const, label: "Members", icon: Users, count: workspace.members.length + 1 },
    ...(workspace.userRole === "owner" ? [{ id: "settings" as const, label: "Settings", icon: Settings }] : []),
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
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-lg"
            style={{ backgroundColor: workspace.color ? `${workspace.color}20` : undefined }}
          >
            {workspace.icon || "📚"}
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="font-semibold truncate">{workspace.name}</h1>
            {workspace.description && (
              <p className="text-sm text-muted-foreground truncate">{workspace.description}</p>
            )}
          </div>
          {workspace.userRole === "member" && (
            <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
              Shared
            </span>
          )}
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
              <tab.icon className="h-4 w-4" />
              {tab.label}
              {"count" in tab && tab.count !== undefined && (
                <span className={`rounded-full px-1.5 py-0.5 text-xs ${
                  activeTab === tab.id ? "bg-primary-foreground/20" : "bg-muted"
                }`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        {activeTab === "chat" && (
          <WorkspaceChat workspaceId={workspaceId} workspaceName={workspace.name} />
        )}
        {activeTab === "files" && (
          <WorkspaceFiles workspaceId={workspaceId} isOwner={workspace.userRole === "owner"} />
        )}
        {activeTab === "members" && (
          <WorkspaceMembers
            workspaceId={workspaceId}
            isOwner={workspace.userRole === "owner"}
            inviteCode={inviteCode}
            onGenerateInvite={handleGenerateInvite}
            isGeneratingInvite={isGeneratingInvite}
          />
        )}
        {activeTab === "settings" && workspace.userRole === "owner" && (
          <div className="p-4 sm:p-6 space-y-6 max-w-2xl">
            <div>
              <h2 className="text-lg font-semibold mb-4">Workspace Settings</h2>
              
              {/* Invite Code Section */}
              <div className="rounded-xl border border-border p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Share2 className="h-5 w-5 text-muted-foreground" />
                  <h3 className="font-medium">Invite Link</h3>
                </div>
                <p className="text-sm text-muted-foreground">
                  Share this code with teammates to let them join your workspace.
                </p>
                {inviteCode ? (
                  <div className="flex items-center gap-2">
                    <code className="flex-1 rounded-lg bg-muted px-3 py-2 text-sm font-mono">
                      {inviteCode}
                    </code>
                    <button
                      onClick={handleCopyInvite}
                      className="rounded-lg border border-border p-2 hover:bg-muted transition"
                    >
                      {copiedInvite ? (
                        <Check className="h-4 w-4 text-green-500" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={handleGenerateInvite}
                    disabled={isGeneratingInvite}
                    className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition disabled:opacity-50"
                  >
                    {isGeneratingInvite && <Loader2 className="h-4 w-4 animate-spin" />}
                    Generate Invite Code
                  </button>
                )}
              </div>
            </div>

            {/* Danger Zone */}
            <div className="rounded-xl border border-destructive/50 p-4 space-y-3">
              <h3 className="font-medium text-destructive">Danger Zone</h3>
              <p className="text-sm text-muted-foreground">
                Deleting this workspace will permanently remove all files, notes, and chat history.
              </p>
              <button
                onClick={handleDelete}
                disabled={isDeleting}
                className="flex items-center gap-2 rounded-lg bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 transition disabled:opacity-50"
              >
                {isDeleting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                Delete Workspace
              </button>
            </div>
          </div>
        )}

        {/* Leave option for members */}
        {activeTab === "members" && workspace.userRole === "member" && (
          <div className="border-t border-border p-4">
            <button
              onClick={handleLeave}
              disabled={isLeaving}
              className="flex items-center gap-2 rounded-lg border border-destructive/50 px-4 py-2 text-sm font-medium text-destructive hover:bg-destructive/10 transition disabled:opacity-50"
            >
              {isLeaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogOut className="h-4 w-4" />
              )}
              Leave Workspace
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
