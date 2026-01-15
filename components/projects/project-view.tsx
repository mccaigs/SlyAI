"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  MessageSquarePlus,
  MessageSquare,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  MoreHorizontal,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  Pencil,
  Trash2,
  Settings2,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";

interface ChatSession {
  id: string;
  title: string;
  updatedAt: string;
}

interface Project {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  systemPrompt: string | null;
  instructions: string | null;
  isDefault: boolean;
  ChatSession: ChatSession[];
}

interface ProjectViewProps {
  projectId: string;
  onSettingsClick?: () => void;
}

export function ProjectView({ projectId, onSettingsClick }: ProjectViewProps) {
  const router = useRouter();
  const [project, setProject] = useState<Project | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hoveredChat, setHoveredChat] = useState<string | null>(null);
  const [deletingChat, setDeletingChat] = useState<string | null>(null);

  useEffect(() => {
    async function fetchProject() {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/projects/${projectId}`);
        if (!res.ok) {
          throw new Error("Failed to fetch project");
        }
        const data = await res.json();
        setProject(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load project");
      } finally {
        setIsLoading(false);
      }
    }
    fetchProject();
  }, [projectId]);

  const handleNewChat = () => {
    // Navigate to chat with project but no session - will create new session on first message
    router.push(`/chat?projectId=${projectId}&new=true`);
  };

  const handleOpenChat = (sessionId: string) => {
    router.push(`/chat?projectId=${projectId}&sessionId=${sessionId}`);
  };

  const handleDeleteChat = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Delete this chat? This cannot be undone.")) return;
    
    setDeletingChat(sessionId);
    try {
      const res = await fetch(`/api/chat/sessions/${sessionId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setProject((prev) =>
          prev
            ? {
                ...prev,
                ChatSession: prev.ChatSession.filter((c) => c.id !== sessionId),
              }
            : null
        );
      }
    } catch (err) {
      console.error("Failed to delete chat:", err);
    } finally {
      setDeletingChat(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">Loading project...</p>
        </div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center">
          <p className="text-muted-foreground">{error || "Project not found"}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      {/* Project Header */}
      <div className="border-b border-border px-6 py-8">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <div
                className="flex h-14 w-14 items-center justify-center rounded-2xl text-3xl"
                style={{
                  backgroundColor: project.color
                    ? `${project.color}20`
                    : "hsl(var(--muted))",
                }}
              >
                {project.icon || "📁"}
              </div>
              <div>
                <h1 className="text-2xl font-semibold">{project.name}</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {project.ChatSession.length} chat{project.ChatSession.length !== 1 ? "s" : ""}
                  {project.instructions && " · Custom instructions"}
                </p>
              </div>
            </div>
            {!project.isDefault && onSettingsClick && (
              <button
                onClick={onSettingsClick}
                className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground transition"
                title="Project settings"
              >
                <Settings2 className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 py-8">
        <div className="mx-auto max-w-3xl">
          {/* New Chat Button */}
          <motion.button
            onClick={handleNewChat}
            className="group flex w-full items-center gap-4 rounded-2xl border-2 border-dashed border-border bg-background p-5 transition hover:border-primary hover:bg-primary/5"
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary transition group-hover:bg-primary group-hover:text-primary-foreground">
              <MessageSquarePlus className="h-6 w-6" />
            </div>
            <div className="text-left">
              <p className="font-medium">New chat in {project.name}</p>
              <p className="text-sm text-muted-foreground">
                Start a fresh conversation with project context
              </p>
            </div>
          </motion.button>

          {/* Chat List */}
          {project.ChatSession.length > 0 && (
            <div className="mt-8">
              <h2 className="mb-4 text-sm font-medium text-muted-foreground uppercase tracking-wider">
                Recent Chats
              </h2>
              <div className="space-y-2">
                <AnimatePresence>
                  {project.ChatSession.map((chat) => (
                    <motion.div
                      key={chat.id}
                      onMouseEnter={() => setHoveredChat(chat.id)}
                      onMouseLeave={() => setHoveredChat(null)}
                      className={cn(
                        "group relative flex w-full items-center gap-4 rounded-xl border border-border bg-card p-4 text-left transition hover:border-primary/50 hover:bg-muted/50 cursor-pointer",
                        deletingChat === chat.id && "opacity-50 pointer-events-none"
                      )}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      layout
                      onClick={() => handleOpenChat(chat.id)}
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                        <MessageSquare className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{chat.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(chat.updatedAt), { addSuffix: true })}
                        </p>
                      </div>
                      {hoveredChat === chat.id && (
                        <motion.button
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          onClick={(e) => handleDeleteChat(chat.id, e)}
                          className="shrink-0 rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition"
                          title="Delete chat"
                        >
                          <Trash2 className="h-4 w-4" />
                        </motion.button>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>
          )}

          {/* Empty State */}
          {project.ChatSession.length === 0 && (
            <div className="mt-16 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-muted">
                <Sparkles className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="mt-4 font-medium">No chats yet</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Start your first conversation in this project
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
