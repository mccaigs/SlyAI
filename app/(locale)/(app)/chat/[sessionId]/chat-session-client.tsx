"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowUp, Loader2, Sparkles, PenLine } from "lucide-react";
import { useChatStore, generateMessageId, type ChatMessage } from "@/stores/chat-store";
import { cn } from "@/lib/utils";
import { ChatMessageContent } from "@/components/chat/chat-message-content";
import { ModelSelector } from "@/components/chat/model-selector";
import { ToolsMenu } from "@/components/chat/tools-menu";
import { AttachmentMenu } from "@/components/chat/attachment-menu";

interface ChatSessionClientProps {
  sessionId: string;
  initialMessages: Array<{
    id: string;
    role: "user" | "assistant";
    content: string;
  }>;
  autoSendFirst?: boolean;
}

export function ChatSessionClient({
  sessionId,
  initialMessages,
  autoSendFirst = false,
}: ChatSessionClientProps) {
  const [input, setInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const hasAutoSent = useRef(false);

  const {
    messages,
    status,
    error,
    mode,
    selectedModelId,
    selectedTool,
    setMessages,
    addMessage,
    updateMessage,
    appendToMessage,
    setStatus,
    setError,
  } = useChatStore();
  
  const isLoading = status !== 'idle';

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

  // Send message to API
  const sendToAPI = useCallback(
    async (messagesToSend: Array<{ role: string; content: string }>) => {
      const assistantMessageId = generateMessageId();
      const assistantMessage: ChatMessage = {
        id: assistantMessageId,
        role: "assistant",
        content: "",
        createdAt: new Date(),
        isStreaming: true,
      };
      addMessage(assistantMessage);

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: messagesToSend,
            sessionId,
            modelId: selectedModelId,
            tool: selectedTool || "chat",
            mode,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.error || `HTTP ${response.status}`);
        }

        if (!response.body) {
          throw new Error("No response body");
        }

        // Stream the response
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let fullContent = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });

          // Parse SSE data format from Vercel AI SDK
          const lines = chunk.split("\n");
          for (const line of lines) {
            if (line.startsWith("0:")) {
              try {
                const jsonStr = line.slice(2);
                const text = JSON.parse(jsonStr);
                if (typeof text === "string") {
                  fullContent += text;
                  appendToMessage(assistantMessageId, text);
                }
              } catch {
                // Not valid JSON, might be partial
              }
            }
          }
        }

        // Mark message as complete
        updateMessage(assistantMessageId, {
          content: fullContent,
          isStreaming: false,
        });

        // Save assistant message to database
        await fetch("/api/chat/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId,
            role: "assistant",
            content: fullContent,
          }),
        }).catch(console.error);
      } catch (err) {
        const error = err instanceof Error ? err : new Error("Unknown error");
        setError(error.message);
        updateMessage(assistantMessageId, {
          content: "Sorry, something went wrong. Please try again.",
          isStreaming: false,
        });
      } finally {
        setStatus('idle');
      }
    },
    [sessionId, selectedModelId, selectedTool, mode, addMessage, updateMessage, appendToMessage, setStatus, setError]
  );

  // Auto-send first message if needed
  useEffect(() => {
    if (autoSendFirst && !hasAutoSent.current && initialMessages.length === 1) {
      hasAutoSent.current = true;
      setStatus('thinking');
      
      const messagesToSend = initialMessages.map((msg) => ({
        role: msg.role,
        content: msg.content,
      }));
      
      sendToAPI(messagesToSend);
    }
  }, [autoSendFirst, initialMessages, sendToAPI, setStatus]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading) return;

    setError(null);
    setStatus('thinking');

    // Add user message
    const userMessage: ChatMessage = {
      id: generateMessageId(),
      role: "user",
      content: input.trim(),
      createdAt: new Date(),
    };
    addMessage(userMessage);
    setInput("");

    // Build messages array for API
    const apiMessages = [...messages, userMessage].map((msg) => ({
      role: msg.role,
      content: msg.content,
    }));

    await sendToAPI(apiMessages);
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
      <div className="mx-auto w-full max-w-screen-md px-4 pb-4 sm:px-6 lg:px-8 flex-none">
        <form onSubmit={handleSubmit}>
          <div className="rounded-2xl border border-border bg-card shadow-sm transition-shadow focus-within:shadow-md focus-within:ring-1 focus-within:ring-ring">
            {/* ROW 1 — Textarea */}
            <div className="px-4 pt-3 pb-1">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask me anything, write an essay, analyse data..."
                rows={1}
                className="w-full max-h-[200px] min-h-[44px] resize-none bg-transparent text-base outline-none placeholder:text-muted-foreground"
              />
            </div>

            {/* ROW 2 — Controls bar */}
            <div className="flex items-center gap-2 px-2 pb-2">
              {/* Left: Attachment + Tools */}
              <div className="flex items-center gap-1">
                <AttachmentMenu
                  disabled={isLoading}
                  onFileSelect={(files) => console.log("Files selected:", files)}
                  onGoogleDriveSelect={() => console.log("Google Drive selected")}
                />
                <ToolsMenu disabled={isLoading} />
              </div>

              {/* Spacer */}
              <div className="flex-1" />

              {/* Right: My Style + ModelSelector + Send */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    useChatStore.getState().setSelectedTool(selectedTool === "my_style" ? null : "my_style")
                  }
                  disabled={isLoading}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all",
                    "focus:outline-none focus:ring-2 focus:ring-orange-400/30",
                    isLoading && "cursor-not-allowed opacity-50",
                    selectedTool === "my_style"
                      ? "border-orange-400 bg-orange-50 text-orange-700 shadow-[0_0_8px_rgba(251,146,60,0.35)] dark:border-orange-500 dark:bg-orange-950/40 dark:text-orange-300 dark:shadow-[0_0_8px_rgba(251,146,60,0.25)]"
                      : "border-border/60 bg-background text-muted-foreground hover:bg-muted/50"
                  )}
                  title="Use your writing style and tone"
                >
                  <PenLine className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">My Style</span>
                </button>
                <ModelSelector disabled={isLoading} />
                <button
                  type="submit"
                  disabled={!input.trim() || isLoading}
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all",
                    input.trim() && !isLoading
                      ? "bg-primary text-primary-foreground hover:bg-primary/90 scale-100"
                      : "bg-muted text-muted-foreground scale-95"
                  )}
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ArrowUp className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </form>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          StudentlyAI can make mistakes. Verify important information.
        </p>
      </div>
    </div>
  );
}
