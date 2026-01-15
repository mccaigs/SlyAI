"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Loader2, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  AGENT_TOOLS,
  AGENT_TONES,
  AGENT_LEVELS,
  AGENT_CATEGORIES,
  type AgentTone,
  type AgentAcademicLevel,
  type AgentCategory,
  type AgentTool,
  type Agent,
} from "@/lib/agents/types";

interface CreateAgentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: AgentFormData) => Promise<void>;
  editingAgent?: Agent | null;
}

export interface AgentFormData {
  name: string;
  description: string;
  icon: string;
  color: string;
  systemPrompt: string;
  welcomeMessage: string;
  tone: AgentTone;
  academicLevel: AgentAcademicLevel;
  category: AgentCategory;
  allowedTools: AgentTool[];
  status: "active" | "draft";
}

const ICON_OPTIONS = ["🤖", "✍️", "🔬", "📚", "📋", "📝", "🧠", "💡", "🎯", "🚀", "⚡", "🎓"];
const COLOR_OPTIONS = ["#f97316", "#8b5cf6", "#10b981", "#06b6d4", "#f59e0b", "#ec4899", "#6366f1", "#14b8a6"];

export function CreateAgentModal({ isOpen, onClose, onSubmit, editingAgent }: CreateAgentModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState<"basics" | "behavior" | "tools">("basics");
  
  const [formData, setFormData] = useState<AgentFormData>(() => ({
    name: editingAgent?.name || "",
    description: editingAgent?.description || "",
    icon: editingAgent?.icon || "🤖",
    color: editingAgent?.color || "#f97316",
    systemPrompt: editingAgent?.systemPrompt || "",
    welcomeMessage: editingAgent?.welcomeMessage || "",
    tone: (editingAgent?.tone as AgentTone) || "friendly",
    academicLevel: (editingAgent?.academicLevel as AgentAcademicLevel) || "undergraduate",
    category: (editingAgent?.category as AgentCategory) || "general",
    allowedTools: (editingAgent?.allowedTools as AgentTool[]) || ["chat"],
    status: "active",
  }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.systemPrompt.trim()) return;

    setIsSubmitting(true);
    try {
      await onSubmit(formData);
      onClose();
    } catch (error) {
      console.error("Failed to create agent:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleTool = (tool: AgentTool) => {
    setFormData((prev) => ({
      ...prev,
      allowedTools: prev.allowedTools.includes(tool)
        ? prev.allowedTools.filter((t) => t !== tool)
        : [...prev.allowedTools, tool],
    }));
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          onClick={onClose}
        />

        {/* Modal */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-orange-400/20 to-orange-600/20">
                <Sparkles className="h-5 w-5 text-orange-500" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-foreground">
                  {editingAgent ? "Edit Agent" : "Create Agent"}
                </h2>
                <p className="text-sm text-muted-foreground">
                  Build a specialized AI copilot for your workflow
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Tabs */}
          <div className="flex border-b border-border px-6">
            {(["basics", "behavior", "tools"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={cn(
                  "relative px-4 py-3 text-sm font-medium transition",
                  activeTab === tab ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
                {activeTab === tab && (
                  <motion.div
                    layoutId="activeTab"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                  />
                )}
              </button>
            ))}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="flex flex-col">
            <div className="max-h-[50vh] overflow-y-auto p-6 themable-scroll">
              {/* Basics Tab */}
              {activeTab === "basics" && (
                <div className="space-y-5">
                  {/* Name & Icon */}
                  <div className="flex gap-4">
                    <div className="flex-1">
                      <label className="mb-2 block text-sm font-medium text-foreground">
                        Agent Name <span className="text-destructive">*</span>
                      </label>
                      <input
                        type="text"
                        value={formData.name}
                        onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                        placeholder="e.g., Essay Writing Coach"
                        className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                        required
                      />
                    </div>
                  </div>

                  {/* Icon & Color */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="mb-2 block text-sm font-medium text-foreground">Icon</label>
                      <div className="flex flex-wrap gap-2">
                        {ICON_OPTIONS.map((icon) => (
                          <button
                            key={icon}
                            type="button"
                            onClick={() => setFormData((prev) => ({ ...prev, icon }))}
                            className={cn(
                              "flex h-10 w-10 items-center justify-center rounded-lg border text-lg transition",
                              formData.icon === icon
                                ? "border-primary bg-primary/10"
                                : "border-border hover:border-primary/50"
                            )}
                          >
                            {icon}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-medium text-foreground">Color</label>
                      <div className="flex flex-wrap gap-2">
                        {COLOR_OPTIONS.map((color) => (
                          <button
                            key={color}
                            type="button"
                            onClick={() => setFormData((prev) => ({ ...prev, color }))}
                            className={cn(
                              "h-10 w-10 rounded-lg border-2 transition",
                              formData.color === color ? "border-foreground" : "border-transparent"
                            )}
                            style={{ backgroundColor: color }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Description */}
                  <div>
                    <label className="mb-2 block text-sm font-medium text-foreground">Description</label>
                    <textarea
                      value={formData.description}
                      onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                      placeholder="Briefly describe what this agent does..."
                      rows={2}
                      className="w-full resize-none rounded-xl border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>

                  {/* Category */}
                  <div>
                    <label className="mb-2 block text-sm font-medium text-foreground">Category</label>
                    <div className="flex flex-wrap gap-2">
                      {AGENT_CATEGORIES.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setFormData((prev) => ({ ...prev, category: cat.id }))}
                          className={cn(
                            "flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition",
                            formData.category === cat.id
                              ? "border-primary bg-primary/10 text-foreground"
                              : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
                          )}
                        >
                          <span>{cat.icon}</span>
                          {cat.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Behavior Tab */}
              {activeTab === "behavior" && (
                <div className="space-y-5">
                  {/* System Prompt */}
                  <div>
                    <label className="mb-2 block text-sm font-medium text-foreground">
                      System Prompt <span className="text-destructive">*</span>
                    </label>
                    <p className="mb-2 text-xs text-muted-foreground">
                      Define how your agent should behave, its role, and guidelines.
                    </p>
                    <textarea
                      value={formData.systemPrompt}
                      onChange={(e) => setFormData((prev) => ({ ...prev, systemPrompt: e.target.value }))}
                      placeholder="You are an expert in..."
                      rows={6}
                      className="w-full resize-none rounded-xl border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                      required
                    />
                  </div>

                  {/* Welcome Message */}
                  <div>
                    <label className="mb-2 block text-sm font-medium text-foreground">Welcome Message</label>
                    <textarea
                      value={formData.welcomeMessage}
                      onChange={(e) => setFormData((prev) => ({ ...prev, welcomeMessage: e.target.value }))}
                      placeholder="Hello! I'm here to help you with..."
                      rows={2}
                      className="w-full resize-none rounded-xl border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>

                  {/* Tone */}
                  <div>
                    <label className="mb-2 block text-sm font-medium text-foreground">Tone</label>
                    <div className="grid grid-cols-2 gap-2">
                      {AGENT_TONES.map((tone) => (
                        <button
                          key={tone.id}
                          type="button"
                          onClick={() => setFormData((prev) => ({ ...prev, tone: tone.id }))}
                          className={cn(
                            "rounded-xl border p-3 text-left transition",
                            formData.tone === tone.id
                              ? "border-primary bg-primary/10"
                              : "border-border hover:border-primary/50"
                          )}
                        >
                          <p className="font-medium text-foreground">{tone.label}</p>
                          <p className="text-xs text-muted-foreground">{tone.description}</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Academic Level */}
                  <div>
                    <label className="mb-2 block text-sm font-medium text-foreground">Academic Level</label>
                    <div className="flex gap-2">
                      {AGENT_LEVELS.map((level) => (
                        <button
                          key={level.id}
                          type="button"
                          onClick={() => setFormData((prev) => ({ ...prev, academicLevel: level.id }))}
                          className={cn(
                            "flex-1 rounded-xl border py-2.5 text-sm transition",
                            formData.academicLevel === level.id
                              ? "border-primary bg-primary/10 text-foreground"
                              : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
                          )}
                        >
                          {level.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Tools Tab */}
              {activeTab === "tools" && (
                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Select which tools this agent can access during conversations.
                  </p>
                  <div className="grid gap-3">
                    {AGENT_TOOLS.map((tool) => (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => toggleTool(tool.id)}
                        className={cn(
                          "flex items-center justify-between rounded-xl border p-4 text-left transition",
                          formData.allowedTools.includes(tool.id)
                            ? "border-primary bg-primary/10"
                            : "border-border hover:border-primary/50"
                        )}
                      >
                        <div>
                          <p className="font-medium text-foreground">{tool.label}</p>
                          <p className="text-sm text-muted-foreground">{tool.description}</p>
                        </div>
                        <div
                          className={cn(
                            "h-5 w-5 rounded-md border-2 transition",
                            formData.allowedTools.includes(tool.id)
                              ? "border-primary bg-primary"
                              : "border-border"
                          )}
                        >
                          {formData.allowedTools.includes(tool.id) && (
                            <svg viewBox="0 0 24 24" className="h-full w-full text-primary-foreground">
                              <path fill="currentColor" d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                            </svg>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-border px-6 py-4">
              <button
                type="button"
                onClick={() => setFormData((prev) => ({ ...prev, status: prev.status === "active" ? "draft" : "active" }))}
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                Save as {formData.status === "active" ? "Draft" : "Active"}
              </button>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl px-5 py-2.5 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !formData.name.trim() || !formData.systemPrompt.trim()}
                  className="flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
                >
                  {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editingAgent ? "Save Changes" : "Create Agent"}
                </button>
              </div>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
