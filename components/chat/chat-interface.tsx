"use client";

import { useState, useRef, useEffect } from "react";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { motion, AnimatePresence } from "framer-motion";
import { ArrowUp, Loader2, Sparkles } from "lucide-react";
import { useChat } from "@/hooks/use-chat";
import { useChatStore } from "@/stores/chat-store";
import { cn } from "@/lib/utils";
import { ChatMessageContent } from "@/components/chat/chat-message-content";
import { ThinkingIndicator } from "@/components/chat/thinking-indicator";
import { ToolSelector } from "@/components/chat/tool-selector";

interface ChatInterfaceProps {
  sessionId?: string;
  initialMessages?: Array<{
    id: string;
    role: "user" | "assistant";
    content: string;
  }>;
  agentSlug?: string | null;
}

export function ChatInterface({ sessionId, initialMessages = [], agentSlug }: ChatInterfaceProps) {
  const [input, setInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { setMessages } = useChatStore();

  // Agent selection sync (opt-in: null = no agent = default chat)
  const setAgentSlug = useChatStore(s => s.setAgentSlug);
  useEffect(() => {
    setAgentSlug(agentSlug || null);
    return () => { setAgentSlug(null); };
  }, [agentSlug, setAgentSlug]);

  const { messages, status, isLoading, error, sendMessage } = useChat({
    sessionId,
    onError: (err) => console.error("Chat error:", err),
  });

  // Initialize messages from props
  useEffect(() => {
    if (initialMessages.length > 0) {
      setMessages(
        initialMessages.map((msg) => ({
          ...msg,
          createdAt: new Date(),
        }))
      );
    }
  }, [initialMessages, setMessages]);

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

    const message = input;
    setInput("");
    await sendMessage(message);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="flex h-full flex-col">
      {/* Messages area */}
      <div className="flex-1 overflow-y-auto px-4 py-6">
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
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-orange-400 to-orange-600">
                    <Sparkles className="h-4 w-4 text-white" />
                  </div>
                )}
                <div className="flex-1">
                  <ChatMessageContent
                    content={message.content}
                    role={message.role as "user" | "assistant"}
                    isStreaming={message.isStreaming}
                  />
                </div>
                {message.role === "user" && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground border border-border">
                    <span className="text-xs font-medium">You</span>
                  </div>
                )}
              </motion.div>
            ))}
          </AnimatePresence>

          {/* Thinking bubble - shown while waiting for first chunk */}
          <AnimatePresence>
            {status === 'thinking' && (
              <motion.div
                key="thinking-bubble"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="flex gap-3 justify-start"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-orange-400 to-orange-600">
                  <Sparkles className="h-4 w-4 text-white" />
                </div>
                <div className="flex-1">
                  <div className="mx-auto max-w-[65ch] flex-none rounded-2xl bg-muted px-4 py-3 shadow-sm">
                    <ThinkingIndicator />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Error message */}
          {error && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              {error}
            </motion.div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input area */}
      <div className="border-t border-border bg-background/80 px-4 py-4 backdrop-blur-sm">
        <form onSubmit={handleSubmit} className="mx-auto max-w-3xl">
          <div className="relative flex flex-col gap-2 rounded-2xl border border-border bg-background p-2 shadow-sm transition-shadow focus-within:shadow-md">
            <div className="flex items-end gap-2">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Message StudentlyAI..."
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
                    ? "bg-primary text-primary-foreground hover:bg-primary/90"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <ArrowUp className="h-5 w-5" />
                )}
              </button>
            </div>
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <ToolSelector disabled={isLoading} />
              </div>
              <span className="text-[10px] text-muted-foreground">
                Press Enter to send
              </span>
            </div>
          </div>
          <p className="mt-2 text-center text-xs text-muted-foreground">
            StudentlyAI can make mistakes. Verify important information.
          </p>
        </form>
      </div>
    </div>
  );
}
