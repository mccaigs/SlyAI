"use client";

import { useState, useRef, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
    ArrowUp,
    Loader2,
    Sparkles,
    PenLine,
    X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useQuery } from "convex/react";
import { ChatMessageContent } from "@/components/chat/chat-message-content";
import { ThinkingIndicator } from "@/components/chat/thinking-indicator";
import { ModelSelector } from "@/components/chat/model-selector";
import { ToolsMenu } from "@/components/chat/tools-menu";
import { AttachmentMenu } from "@/components/chat/attachment-menu";
import { CHAT_TOOLS, isChatToolId } from "@/components/chat/chat-tools";
import { useChat } from "@/hooks/use-chat";
import { useChatStore } from "@/stores/chat-store";
import { api } from "@/convex/_generated/api";

interface SimpleChatInterfaceProps {
    userName?: string | null;
    projectId?: string | null;
    sessionId?: string | null;
    agentSlug?: string | null;
    initialPrompt?: string | null;
    initialTool?: string | null;
}

export function SimpleChatInterface({
    userName,
    projectId,
    sessionId,
    agentSlug,
    initialPrompt,
    initialTool,
}: SimpleChatInterfaceProps) {
    const [input, setInput] = useState(initialPrompt || "");
    const [showStyleHelper, setShowStyleHelper] = useState(false);
    const styleHelperSessionKey = "studentlyai-style-helper-seen";
    const router = useRouter();
    const styleProfile = useQuery(api.styleProfiles.getMyStyleProfile, {});

    // Project state isolation
    const storeProjectId = useChatStore(s => s.projectId);
    const setProjectId = useChatStore(s => s.setProjectId);
    const setSessionId = useChatStore(s => s.setSessionId);
    const selectedTool = useChatStore((s) => s.selectedTool);
    const setSelectedTool = useChatStore((s) => s.setSelectedTool);
    const clearMessages = useChatStore(s => s.clearMessages);

    // Agent selection sync (opt-in: null = no agent = default chat)
    const setAgentSlug = useChatStore(s => s.setAgentSlug);
    useEffect(() => {
        setAgentSlug(agentSlug || null);
        return () => { setAgentSlug(null); };
    }, [agentSlug, setAgentSlug]);

    // Sync project state and clear messages when project changes
    useEffect(() => {
        const normalizedPropId = projectId || null;
        if (normalizedPropId !== storeProjectId) {
            setProjectId(normalizedPropId);
        }
    }, [projectId, storeProjectId, setProjectId]);

    // Clear stale messages on mount when starting a fresh chat (no sessionId).
    // This covers the case where the user clicks "New Chat" while already on /chat.
    const mountedRef = useRef(false);
    useEffect(() => {
        if (!mountedRef.current) {
            mountedRef.current = true;
            if (!sessionId) {
                setSessionId(null);
                clearMessages();
            } else {
                setSessionId(sessionId);
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Sync session ID — when navigating to "New Chat" (sessionId prop becomes null),
    // clear messages and reset model selection so the previous conversation disappears.
    // Only react to the *prop* changing, not to store changes (onSessionCreated updates
    // the store directly and we must not overwrite it).
    const prevSessionIdProp = useRef(sessionId);
    useEffect(() => {
        if (sessionId === prevSessionIdProp.current) return;
        prevSessionIdProp.current = sessionId;

        const normalizedSessionId = sessionId || null;
        setSessionId(normalizedSessionId);
        if (!normalizedSessionId) {
            clearMessages();
        }
    }, [sessionId, setSessionId, clearMessages]);

    // Optional tool preselection from query param.
    useEffect(() => {
        if (!initialTool) return;
        if (isChatToolId(initialTool)) {
            setSelectedTool(initialTool);
        }
    }, [initialTool, setSelectedTool]);

    // Use our new chat hook
    const { messages, isLoading, sendMessage } = useChat({
        sessionId: sessionId || undefined,
        onSessionCreated: (newSessionId) => {
            // Update the store so the sidebar can react to the new session
            setSessionId(newSessionId);
            // Update the URL without triggering a page navigation (the AI response
            // is still in flight, so we must not unmount this component).
            window.history.replaceState(null, "", `/chat/${newSessionId}`);
        },
    });
    
    // Load existing messages when sessionId is provided
    useEffect(() => {
        if (sessionId) {
            fetch(`/api/chat/sessions/${sessionId}`)
                .then(res => res.ok ? res.json() : null)
                .then(data => {
                    if (data?.ChatMessage) {
                        const loadedMessages = data.ChatMessage.map((m: { id: string; role: "user" | "assistant"; content: string }) => ({
                            id: m.id,
                            role: m.role,
                            content: m.content,
                        }));
                        // Use store to set messages
                        const { setMessages } = useChatStore.getState();
                        setMessages(loadedMessages);
                    }
                })
                .catch(console.error);
        }
    }, [sessionId]);
    

    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const t = useTranslations();

    // Greeting logic
    const hour = new Date().getHours();
    const greetingKey = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
    const greeting = t(`home.greeting.${greetingKey}`);
    const displayName = userName || null;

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

    // My Style helper: show at most once per browser session when profile is missing.
    useEffect(() => {
        if (selectedTool !== "my_style") {
            setShowStyleHelper(false);
            return;
        }

        if (typeof window === "undefined") return;

        const seen = sessionStorage.getItem(styleHelperSessionKey);
        if (seen) return;

        if (styleProfile === undefined) {
            // Covers transient fetch failures/timeouts without blocking chat.
            const timer = window.setTimeout(() => {
                if (!sessionStorage.getItem(styleHelperSessionKey)) {
                    sessionStorage.setItem(styleHelperSessionKey, "1");
                    setShowStyleHelper(true);
                }
            }, 1500);
            return () => window.clearTimeout(timer);
        }

        const hasProfile =
            !!styleProfile &&
            !!styleProfile.writingTone &&
            !!styleProfile.academicVoice &&
            !!styleProfile.sentenceLengthBias &&
            !!styleProfile.vocabularyComplexity;

        if (hasProfile) {
            setShowStyleHelper(false);
            return;
        }

        sessionStorage.setItem(styleHelperSessionKey, "1");
        setShowStyleHelper(true);
    }, [selectedTool, styleProfile]);

    const handleFileSelect = (files: FileList) => {
        console.log("Files selected:", files);
        // TODO: Implement file upload logic
    };

    const handleGoogleDriveSelect = () => {
        console.log("Google Drive selected");
        // TODO: Implement Google Drive picker
    };

    const onFormSubmit = async (e?: React.FormEvent<HTMLFormElement>) => {
        if (e) {
            e.preventDefault();
        }
        if (!input.trim()) return;
        
        const message = input;
        setInput(""); // Clear input immediately
        
        try {
            await sendMessage(message);
        } catch (error) {
            console.error('Chat error:', error);
        }
    };

    const hasMessages = messages.length > 0;

    return (
        <div className="flex flex-1 flex-col h-full overflow-hidden">
            <div className={cn(
                "px-4 sm:px-6 lg:px-8",
                hasMessages ? "flex-1 overflow-y-auto py-8" : "flex-none w-full max-w-screen-md mx-auto mt-[8vh]"
            )}>
                <div className={cn(
                    "mx-auto w-full max-w-screen-md min-w-0",
                    hasMessages ? "space-y-6" : "text-center"
                )}>
                    {!hasMessages ? (
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.5 }}
                        >
                            <h1 className="text-3xl font-semibold sm:text-4xl md:text-5xl">
                                <span className="hero-text-shimmer">{greeting}{displayName ? ',' : '.'}</span>
                                {displayName && <>{" "}<span className="hero-accent">{displayName}</span>.</>}
                            </h1>
                            <p className="mt-3 text-base text-muted-foreground sm:text-lg">
                                How can I help you today?
                            </p>
                        </motion.div>
                    ) : (
                        <AnimatePresence initial={false}>
                            {messages.map((m) => (
                                <motion.div
                                    key={m.id}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className={cn(
                                        "flex gap-4",
                                        m.role === "user" ? "justify-end" : "justify-start"
                                    )}
                                >
                                    {m.role === 'assistant' && (
                                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-orange-400 to-orange-600 shadow-sm">
                                            <Sparkles className="h-4 w-4 text-white" />
                                        </div>
                                    )}
                                    <div className="min-w-0 max-w-full">
                                        <ChatMessageContent
                                            content={m.content}
                                            role={m.role as "user" | "assistant"}
                                            isStreaming={isLoading && m.role === "assistant" && m === messages[messages.length - 1]}
                                        />
                                    </div>
                                    {m.role === "user" && (
                                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground border border-border">
                                            <span className="text-[10px] font-bold">YOU</span>
                                        </div>
                                    )}
                                </motion.div>
                            ))}
                        </AnimatePresence>
                    )}
                    
                    {/* Thinking bubble - shown while loading */}
                    <AnimatePresence>
                        {isLoading && (
                            <motion.div
                                key="thinking-bubble"
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -10 }}
                                transition={{ duration: 0.2 }}
                                className="flex gap-4 justify-start"
                            >
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-orange-400 to-orange-600 shadow-sm">
                                    <Sparkles className="h-4 w-4 text-white" />
                                </div>
                                <div className="max-w-[85%]">
                                    <div className="max-w-[65ch] flex-none rounded-2xl bg-card border border-border px-4 py-3 shadow-sm">
                                        <ThinkingIndicator />
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                    
                    <div ref={messagesEndRef} />
                </div>
            </div>


            {/* Input Area */}
            <div className={cn("mx-auto w-full max-w-screen-md px-4 pb-4 sm:px-6 lg:px-8 flex-none", !hasMessages && "mt-16")}>
                <form onSubmit={onFormSubmit}>
                    <div className="rounded-2xl border border-border bg-card shadow-sm transition-shadow focus-within:shadow-md focus-within:ring-1 focus-within:ring-ring">
                        {/* ROW 1 — Textarea (full width, no buttons) */}
                        <div className="px-4 pt-3 pb-1">
                            <textarea
                                ref={textareaRef}
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" && !e.shiftKey) {
                                        e.preventDefault();
                                        onFormSubmit();
                                    }
                                }}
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
                                    onFileSelect={handleFileSelect}
                                    onGoogleDriveSelect={handleGoogleDriveSelect}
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
                                        setSelectedTool(selectedTool === "my_style" ? null : "my_style")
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

                {showStyleHelper && selectedTool === "my_style" && (
                    <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                        <p className="text-xs sm:text-sm">
                            You don&apos;t have a style profile yet. Analyse your writing to enable this.
                        </p>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    setShowStyleHelper(false);
                                    router.push("/settings#writing-style");
                                }}
                                className="rounded-md bg-amber-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-amber-800"
                            >
                                Analyse my writing
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowStyleHelper(false)}
                                className="rounded-md p-1 text-amber-900/80 hover:bg-amber-100"
                                aria-label="Dismiss style helper"
                            >
                                <X className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    </div>
                )}

                {/* Tool pills - mirrored with Tools menu */}
                {!hasMessages && (
                    <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                        {CHAT_TOOLS.map((tool) => (
                            <button
                                key={tool.id}
                                type="button"
                                onClick={() =>
                                    setSelectedTool(selectedTool === tool.id ? null : tool.id)
                                }
                                className={cn(
                                    "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                                    selectedTool === tool.id
                                        ? "border-primary bg-primary/10 text-primary"
                                        : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                                )}
                                title={tool.description}
                            >
                                <tool.icon className="h-3.5 w-3.5" />
                                {tool.name}
                            </button>
                        ))}
                    </div>
                )}

                {!hasMessages && (
                    <p className="mt-4 text-center text-xs text-muted-foreground">
                        By messaging StudentlyAI, you agree to our{" "}
                        <a href="/terms" className="underline hover:text-foreground">Terms</a> and <a href="/privacy" className="underline hover:text-foreground">Privacy Policy</a>.
                    </p>
                )}
            </div>
        </div>
    );
}
