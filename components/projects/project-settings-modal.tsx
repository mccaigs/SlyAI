"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { X, Trash2, Lock, Upload, File, X as XIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface Project {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  systemPrompt: string | null;
  instructions: string | null;
  memoryScope: "PROJECT_ONLY" | "GLOBAL";
  isDefault: boolean;
}

interface ProjectSettingsModalProps {
  project: Project;
  onClose: () => void;
  onSaved: () => void;
  onDeleted: () => void;
}

const EMOJI_OPTIONS = ["📚", "💡", "🎯", "📝", "🔬", "🎨", "💻", "📊", "🌟", "🚀", "✈️", "💪", "📖", "✏️", "🧪", "🎓", "💰", "🏠", "🎮", "🎵"];

const COLOR_OPTIONS = [
  { value: "#6366f1", label: "Indigo" },
  { value: "#8b5cf6", label: "Violet" },
  { value: "#ec4899", label: "Pink" },
  { value: "#ef4444", label: "Red" },
  { value: "#f97316", label: "Orange" },
  { value: "#eab308", label: "Yellow" },
  { value: "#22c55e", label: "Green" },
  { value: "#06b6d4", label: "Cyan" },
  { value: "#3b82f6", label: "Blue" },
];

export function ProjectSettingsModal({
  project,
  onClose,
  onSaved,
  onDeleted,
}: ProjectSettingsModalProps) {
  const [name, setName] = useState(project.name);
  const [icon, setIcon] = useState(project.icon || "📚");
  const [color, setColor] = useState(project.color || "#6366f1");
  const [instructions, setInstructions] = useState(project.instructions || "");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isValid = name.trim().length > 0;
  const hasChanges =
    name !== project.name ||
    icon !== (project.icon || "📚") ||
    color !== (project.color || "#6366f1") ||
    instructions !== (project.instructions || "");

  const handleSave = async () => {
    if (!isValid || isSaving) return;

    setIsSaving(true);
    setError(null);

    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          icon,
          color,
          instructions: instructions.trim() || null,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save project");
      }

      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save project");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (isDeleting) return;

    setIsDeleting(true);
    setError(null);

    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to delete project");
      }

      onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete project");
      setIsDeleting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-background shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="text-2xl">{icon}</span>
            <h2 className="text-lg font-semibold">Project Settings</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Project Name */}
          <div>
            <label className="text-sm font-medium">Project Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          {/* Icon & Colour Row */}
          <div className="grid grid-cols-2 gap-6">
            {/* Icon */}
            <div>
              <label className="text-sm font-medium">Icon</label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {EMOJI_OPTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setIcon(emoji)}
                    className={cn(
                      "flex h-9 w-9 items-center justify-center rounded-lg text-lg transition-all",
                      icon === emoji
                        ? "bg-primary/20 ring-2 ring-primary"
                        : "bg-muted hover:bg-muted/80"
                    )}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            {/* Colour */}
            <div>
              <label className="text-sm font-medium">Colour</label>
              <div className="mt-2 flex flex-wrap gap-2">
                {COLOR_OPTIONS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setColor(c.value)}
                    className={cn(
                      "h-8 w-8 rounded-full transition-all",
                      color === c.value
                        ? "ring-2 ring-offset-2 ring-primary"
                        : "hover:scale-110"
                    )}
                    style={{ backgroundColor: c.value }}
                    title={c.label}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Memory Scope - READ ONLY */}
          <div className="rounded-lg border border-border p-4 bg-muted/30">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-muted-foreground" />
              <label className="text-sm font-medium">Memory Mode</label>
              <span className="text-xs text-muted-foreground">(locked)</span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-muted px-3 py-1 text-sm font-medium">
                {project.memoryScope === "GLOBAL" ? "🌐 Global" : "📁 Project-only"}
              </span>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {project.memoryScope === "GLOBAL"
                ? "AI can recall and learn from all your conversations across projects."
                : "AI memory is isolated to this project only."}
            </p>
          </div>

          {/* Custom Instructions */}
          <div>
            <label className="text-sm font-medium">Custom Instructions</label>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Tell the AI how to behave in this project. These instructions will be included in every conversation.
            </p>
            <textarea
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="e.g., Always explain concepts step by step. Use metric units. Focus on practical examples..."
              rows={4}
              className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary resize-none"
            />
          </div>

          {/* Knowledge Base (placeholder for future) */}
          <div>
            <label className="text-sm font-medium">Knowledge Base</label>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Upload files for the AI to reference in this project.
            </p>
            <div className="mt-2 rounded-lg border-2 border-dashed border-border p-6 text-center">
              <Upload className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="mt-2 text-sm text-muted-foreground">
                Drag and drop files here, or click to browse
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Coming soon - PDF, DOCX, TXT supported
              </p>
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="rounded-lg bg-destructive/10 border border-destructive/30 px-4 py-3 text-sm text-destructive">
              {error}
            </div>
          )}

          {/* Delete Section */}
          {!project.isDefault && (
            <div className="border-t border-border pt-6">
              <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4">
                <h4 className="font-medium text-destructive">Danger Zone</h4>
                <p className="mt-1 text-sm text-muted-foreground">
                  Deleting this project will move all its chats to the General project. This action cannot be undone.
                </p>
                {!showDeleteConfirm ? (
                  <button
                    onClick={() => setShowDeleteConfirm(true)}
                    className="mt-3 flex items-center gap-2 rounded-lg border border-destructive/50 px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete Project
                  </button>
                ) : (
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      onClick={handleDelete}
                      disabled={isDeleting}
                      className="rounded-lg bg-destructive px-3 py-2 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
                    >
                      {isDeleting ? "Deleting..." : "Confirm Delete"}
                    </button>
                    <button
                      onClick={() => setShowDeleteConfirm(false)}
                      className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 border-t border-border px-6 py-4">
          <button
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-muted"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!isValid || !hasChanges || isSaving}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
