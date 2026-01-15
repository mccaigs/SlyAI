"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowUp, ArrowLeft, Loader2, Sparkles, Settings, Info, X } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface AgentWorkspaceProps {
  agent: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    icon: string | null;
    color: string | null;
    systemPrompt: string;
    welcomeMessage: string | null;
    category: string;
    tags: string[];
    tone: string;
    academicLevel: string;
    allowedTools: string[];
    status: string;
    isPrebuilt: boolean;
    isOwner: boolean;
  };
  userId: string;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: Date;
  isStreaming?: boolean;
}

export function AgentWorkspace({ agent, userId }: AgentWorkspaceProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showInfoPanel, setShowInfoPanel] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Show welcome message on mount
  useEffect(() => {
    if (agent.welcomeMessage && messages.length === 0) {
      setMessages([
        {
          id: "welcome",
          role: "assistant",
          content: agent.welcomeMessage,
          createdAt: new Date(),
        },
      ]);
    }
  }, [agent.welcomeMessage, messages.length]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "auto";
      textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`;
    }
  }, [input]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: "user",
      content: input.trim(),
      createdAt: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    // Add streaming placeholder
    const assistantId = `assistant-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: assistantId,
        role: "assistant",
        content: "",
        createdAt: new Date(),
        isStreaming: true,
      },
    ]);

    try {
      const response = await fetch("/api/agents/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentId: agent.id,
          message: userMessage.content,
          systemPrompt: agent.systemPrompt,
          messages: messages.filter((m) => m.id !== "welcome").map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      if (!response.ok) throw new Error("Failed to send message");

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let fullContent = "";

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          fullContent += chunk;

          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, content: fullContent }
                : m
            )
          );
        }
      }

      // Finalize message
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? { ...m, isStreaming: false }
            : m
        )
      );
    } catch (error) {
      console.error("Chat error:", error);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? { ...m, content: "Sorry, I encountered an error. Please try again.", isStreaming: false }
            : m
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const accentColor = agent.color || "#f97316";

  return (
    <div className="flex h-full">
      {/* Main chat area */}
      <div className="flex flex-1 flex-col">
        {/* Header */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
          <div className="flex items-center gap-3">
            <Link
              href="/agents"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl text-lg"
              style={{ backgroundColor: `${accentColor}20`, color: accentColor }}
            >
              {agent.icon || "🤖"}
            </div>
            <div>
              <h1 className="text-sm font-semibold text-foreground">{agent.name}</h1>
              <p className="text-xs text-muted-foreground capitalize">{agent.category}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowInfoPanel(!showInfoPanel)}
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-lg transition",
                showInfoPanel
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Info className="h-4 w-4" />
            </button>
            {agent.isOwner && (
              <Link
                href={`/agents?edit=${agent.id}`}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <Settings className="h-4 w-4" />
              </Link>
            )}
          </div>
        </header>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-6 themable-scroll">
          <div className="mx-auto max-w-3xl space-y-6">
            <AnimatePresence initial={false}>
              {messages.map((message) => (
                <motion.div
                  key={message.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className={cn(
                    "flex gap-3",
                    message.role === "user" ? "justify-end" : "justify-start"
                  )}
                >
                  {message.role === "assistant" && (
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm"
                      style={{ backgroundColor: accentColor }}
                    >
                      {agent.icon || <Sparkles className="h-4 w-4 text-white" />}
                    </div>
                  )}
                  <div
                    className={cn(
                      "max-w-[80%] rounded-2xl px-4 py-3",
                      message.role === "user"
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted"
                    )}
                  >
                    <div className="whitespace-pre-wrap text-sm leading-relaxed">
                      {message.content}
                      {message.isStreaming && (
                        <span className="ml-1 inline-block h-4 w-1 animate-pulse bg-current" />
                      )}
                    </div>
                  </div>
                  {message.role === "user" && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <span className="text-xs font-medium">You</span>
                    </div>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Input */}
        <div className="border-t border-border bg-background/80 px-4 py-4 backdrop-blur-sm">
          <form onSubmit={handleSubmit} className="mx-auto max-w-3xl">
            <div className="relative flex items-end gap-2 rounded-2xl border border-border bg-background p-2 shadow-sm transition-shadow focus-within:shadow-md">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={`Message ${agent.name}...`}
                rows={1}
                disabled={isLoading}
                className="max-h-[200px] min-h-[44px] flex-1 resize-none bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!input.trim() || isLoading}
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors",
                  input.trim() && !isLoading
                    ? "text-primary-foreground hover:opacity-90"
                    : "bg-muted text-muted-foreground"
                )}
                style={{
                  backgroundColor: input.trim() && !isLoading ? accentColor : undefined,
                }}
              >
                {isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <ArrowUp className="h-5 w-5" />
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Info Panel */}
      <AnimatePresence>
        {showInfoPanel && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 320, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="shrink-0 overflow-hidden border-l border-border bg-card/50"
          >
            <div className="flex h-full w-80 flex-col">
              <div className="flex h-14 items-center justify-between border-b border-border px-4">
                <h2 className="font-semibold text-foreground">Agent Info</h2>
                <button
                  onClick={() => setShowInfoPanel(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 themable-scroll">
                <div className="space-y-4">
                  {/* Description */}
                  {agent.description && (
                    <div>
                      <h3 className="mb-1 text-xs font-medium uppercase text-muted-foreground">Description</h3>
                      <p className="text-sm text-foreground">{agent.description}</p>
                    </div>
                  )}

                  {/* Category */}
                  <div>
                    <h3 className="mb-1 text-xs font-medium uppercase text-muted-foreground">Category</h3>
                    <span
                      className="inline-flex items-center rounded-full px-3 py-1 text-xs font-medium capitalize"
                      style={{ backgroundColor: `${accentColor}20`, color: accentColor }}
                    >
                      {agent.category}
                    </span>
                  </div>

                  {/* Tone & Level */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <h3 className="mb-1 text-xs font-medium uppercase text-muted-foreground">Tone</h3>
                      <p className="text-sm capitalize text-foreground">{agent.tone}</p>
                    </div>
                    <div>
                      <h3 className="mb-1 text-xs font-medium uppercase text-muted-foreground">Level</h3>
                      <p className="text-sm capitalize text-foreground">{agent.academicLevel}</p>
                    </div>
                  </div>

                  {/* Tools */}
                  <div>
                    <h3 className="mb-2 text-xs font-medium uppercase text-muted-foreground">Available Tools</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {agent.allowedTools.map((tool) => (
                        <span
                          key={tool}
                          className="rounded-full border border-border bg-muted/50 px-2.5 py-1 text-xs text-muted-foreground"
                        >
                          {tool}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Tags */}
                  {agent.tags.length > 0 && (
                    <div>
                      <h3 className="mb-2 text-xs font-medium uppercase text-muted-foreground">Tags</h3>
                      <div className="flex flex-wrap gap-1.5">
                        {agent.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full border border-border bg-muted/50 px-2.5 py-1 text-xs text-muted-foreground"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Badges */}
                  <div className="flex flex-wrap gap-2">
                    {agent.isPrebuilt && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-500">
                        ⭐ Official Agent
                      </span>
                    )}
                    {agent.isOwner && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                        👤 Your Agent
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}
