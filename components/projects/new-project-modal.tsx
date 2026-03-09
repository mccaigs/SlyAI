"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { X, Info } from "lucide-react";
import { cn } from "@/lib/utils";

interface NewProjectModalProps {
  onClose: () => void;
  onCreated: (project: { id: string; name: string; icon: string; color: string }) => void;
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

const PRESET_CHIPS = [
  { label: "Investing", icon: "💰", color: "#22c55e" },
  { label: "Homework", icon: "📚", color: "#3b82f6" },
  { label: "Writing", icon: "✏️", color: "#8b5cf6" },
  { label: "Travel", icon: "✈️", color: "#f97316" },
  { label: "Fitness", icon: "💪", color: "#ef4444" },
  { label: "Coding", icon: "💻", color: "#6366f1" },
];

type MemoryScope = "PROJECT_ONLY" | "GLOBAL";

export function NewProjectModal({ onClose, onCreated }: NewProjectModalProps) {
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("📚");
  const [color, setColor] = useState("#6366f1");
  const [memoryScope, setMemoryScope] = useState<MemoryScope>("PROJECT_ONLY");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isValid = name.trim().length > 0;

  const handlePresetClick = (preset: typeof PRESET_CHIPS[0]) => {
    setIcon(preset.icon);
    setColor(preset.color);
    if (!name) {
      setName(preset.label);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          icon,
          color,
          memoryScope,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error?.message || data.error || "Failed to create project");
      }

      const project = await res.json();
      onCreated(project);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create project");
    } finally {
      setIsSubmitting(false);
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
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl bg-background shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="text-lg font-semibold">Create New Project</h2>
          <button
            onClick={onClose}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Preset Chips */}
          <div>
            <label className="text-sm font-medium text-muted-foreground">Quick Start</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {PRESET_CHIPS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handlePresetClick(preset)}
                  className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm hover:bg-muted transition-colors"
                >
                  <span>{preset.icon}</span>
                  <span>{preset.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Project Name */}
          <div>
            <label className="text-sm font-medium">
              Project Name <span className="text-destructive">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Physics Homework"
              className="mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              autoFocus
            />
          </div>

          {/* Icon Selector */}
          <div>
            <label className="text-sm font-medium">Icon</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {EMOJI_OPTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setIcon(emoji)}
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-lg text-xl transition-all",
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

          {/* Color Picker */}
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

          {/* Memory Scope - IMMUTABLE */}
          <div className="rounded-lg border border-border p-4 bg-muted/30">
            <div className="flex items-start gap-2">
              <Info className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
              <div className="flex-1">
                <label className="text-sm font-medium">
                  Memory Mode <span className="text-destructive">*</span>
                </label>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  This setting cannot be changed after creation.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="radio"
                  name="memoryScope"
                  value="PROJECT_ONLY"
                  checked={memoryScope === "PROJECT_ONLY"}
                  onChange={() => setMemoryScope("PROJECT_ONLY")}
                  className="mt-1"
                />
                <div>
                  <span className="text-sm font-medium">Project-only</span>
                  <p className="text-xs text-muted-foreground">
                    AI memory is isolated to this project. Conversations here won&apos;t affect or recall memories from other projects.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="radio"
                  name="memoryScope"
                  value="GLOBAL"
                  checked={memoryScope === "GLOBAL"}
                  onChange={() => setMemoryScope("GLOBAL")}
                  className="mt-1"
                />
                <div>
                  <span className="text-sm font-medium">Global</span>
                  <p className="text-xs text-muted-foreground">
                    AI can recall and learn from all your conversations across projects. Best for personal assistants.
                  </p>
                </div>
              </label>
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="rounded-lg bg-destructive/10 border border-destructive/30 px-4 py-3 text-sm text-destructive">
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isValid || isSubmitting}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? "Creating..." : "Create Project"}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
