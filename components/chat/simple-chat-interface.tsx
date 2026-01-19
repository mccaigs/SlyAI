"use client";

import { useChat } from 'ai/react';
import { useState, useRef, useEffect, useCallback } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
    Search,
    Lightbulb,
    ArrowUp,
    Loader2,
    Sparkles,
    BookOpen,
    BarChart3,
    ImageIcon,
    Code2,
    AlertCircle,
    Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { FileUploadButton } from "@/components/chat/file-upload-button";
import { ChatMessageContent } from "@/components/chat/chat-message-content";
import { ThinkingIndicator } from "@/components/chat/thinking-indicator";
import { ModelSelector } from "@/components/chat/model-selector";
import { useChatStore } from "@/stores/chat-store";

const quickActions = [
    { id: "research", label: "Research", icon: Search, prompt: "Research this topic and summarise the key findings: ", mode: "deepSearch" },
    { id: "brainstorm", label: "Brainstorm", icon: Lightbulb, prompt: "Brainstorm ideas, approaches, or solutions for: ", mode: "think" },
    { id: "analyseData", label: "Analyse Data", icon: BarChart3, prompt: "Help me analyse this data or concept: ", mode: "default" },
    { id: "createImages", label: "Create images", icon: ImageIcon, prompt: "Create an image based on the following description: ", mode: "default" },
    { id: "code", label: "Code", icon: Code2, prompt: "Write code to help with the following task: ", mode: "default" },
];

interface EntitlementError {
    error: string;
    allowed: boolean;
    remaining: number;
    used: number;
    limit: number;
    reason: string;
    upgradeRequired: boolean;
}

interface SimpleChatInterfaceProps {
    userName?: string | null;
    projectId?: string | null;
    sessionId?: string | null;
}

export function SimpleChatInterface({
    userName,
    projectId,
    sessionId,
}: SimpleChatInterfaceProps) {
    const [selectedMode, setSelectedMode] = useState("default");
    const [selectedAction, setSelectedAction] = useState<string | null>(null);
    const [activePreset, setActivePreset] = useState<string>("");
    const [entitlementError, setEntitlementError] = useState<EntitlementError | null>(null);
    
    // Thinking state - shown immediately on submit before streaming starts
    const [isThinking, setIsThinking] = useState(false);
    
    // Project state isolation and model selection
    const { setProjectId, projectId: storeProjectId, selectedModelId } = useChatStore();
    
    // Sync project state and clear messages when project changes
    useEffect(() => {
        if (projectId !== storeProjectId) {
            setProjectId(projectId || null);
        }
    }, [projectId, storeProjectId, setProjectId]);
    
    const handleError = useCallback((error: Error) => {
        // Check if this is an entitlement error (HTTP 402)
        // The error message from useChat contains the response body for non-ok responses
        try {
            const parsed = JSON.parse(error.message);
            if (parsed.upgradeRequired !== undefined) {
                setEntitlementError(parsed as EntitlementError);
                return;
            }
        } catch {
            // Not a JSON error, handle normally
        }
        console.error('Chat error:', error);
    }, []);

    // Build unique chat ID for state isolation: projectId + sessionId
    const chatId = sessionId 
        ? `chat-${projectId || 'default'}-${sessionId}` 
        : projectId 
            ? `chat-${projectId}-new` 
            : 'chat-default';

    const { messages, input, setInput, handleInputChange, handleSubmit, isLoading, setMessages } = useChat({
        api: '/api/chat',
        id: chatId,
        body: {
            mode: selectedMode,
            actionType: selectedAction,
            projectId,
            sessionId,
            modelId: selectedModelId,
        },
        onError: (err) => {
            setIsThinking(false);
            handleError(err);
        },
        onResponse: () => {
            // First chunk received - transition from thinking to streaming
            setIsThinking(false);
            setEntitlementError(null);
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
                        setMessages(loadedMessages);
                    }
                })
                .catch(console.error);
        }
    }, [sessionId, setMessages]);
    
    // Clear messages when project changes
    const prevProjectIdRef = useRef(projectId);
    useEffect(() => {
        if (prevProjectIdRef.current !== projectId) {
            setMessages([]);
            prevProjectIdRef.current = projectId;
        }
    }, [projectId, setMessages]);

    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const t = useTranslations();

    // Greeting logic
    const hour = new Date().getHours();
    const greetingKey = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
    const greeting = t(`home.greeting.${greetingKey}`);
    const displayName = userName || "there";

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

    const handleActionClick = (action: typeof quickActions[0]) => {
        const isAlreadySelected = selectedAction === action.id;

        // Strip out the existing preset if it's currently at the start of the input
        let userContent = input;
        if (activePreset && input.startsWith(activePreset)) {
            userContent = input.slice(activePreset.length);
        }

        if (isAlreadySelected) {
            setSelectedAction(null);
            setActivePreset("");
            setInput(userContent.trimStart());
        } else {
            setSelectedAction(action.id);
            setSelectedMode(action.mode);
            const newPrompt = action.prompt;
            setActivePreset(newPrompt);
            setInput(`${newPrompt}${userContent.trimStart()}`);
        }

        setTimeout(() => {
            if (textareaRef.current) {
                textareaRef.current.focus();
                const length = textareaRef.current.value.length;
                textareaRef.current.setSelectionRange(length, length);
            }
        }, 0);
    };

    const onFormSubmit = (e?: React.FormEvent<HTMLFormElement>) => {
        if (e) {
            e.preventDefault();
        }
        if (!input.trim()) return;
        
        // Immediately set thinking state BEFORE network request
        setIsThinking(true);
        
        if (e) {
            handleSubmit(e);
        } else {
            handleSubmit();
        }
        setSelectedAction(null);
        setActivePreset("");
    };

    // Handle mode pill switching - clears input and resets state
    const handleModeSwitch = (mode: string) => {
        const newMode = selectedMode === mode ? "default" : mode;
        setSelectedMode(newMode);
        setSelectedAction(null);
        setActivePreset("");
        setInput(""); // Clear input on mode change
    };

    // Get placeholder text based on selected mode
    const getPlaceholder = () => {
        switch (selectedMode) {
            case "deepSearch":
                return "What would you like me to research?";
            case "think":
                return "What problem should I think through?";
            case "study":
                return "What topic would you like to study?";
            default:
                return "What would you like to know?";
        }
    };

    const hasMessages = messages.length > 0;

    return (
        <div className="flex flex-1 flex-col h-full overflow-hidden">
            <div className={cn(
                "flex-1 overflow-y-auto px-4 py-8 sm:px-6 lg:px-8",
                !hasMessages && "flex items-center justify-center pb-12 pt-8 sm:pb-20"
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
                                <span className="hero-text-shimmer">{greeting},</span>{" "}
                                <span className="hero-accent">{displayName}</span>.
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
                                    <div className="flex-1">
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
                    
                    {/* Thinking bubble - shown immediately on submit before streaming starts */}
                    <AnimatePresence>
                        {isThinking && (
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
                    
                    {/* Entitlement Error Banner */}
                    {entitlementError && (
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/50 p-4"
                        >
                            <div className="flex items-start gap-3">
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900">
                                    <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                                </div>
                                <div className="flex-1">
                                    <h3 className="font-medium text-amber-900 dark:text-amber-100">
                                        {entitlementError.reason === 'no_subscription' 
                                            ? 'Subscription Required'
                                            : 'Usage Limit Reached'}
                                    </h3>
                                    <p className="mt-1 text-sm text-amber-700 dark:text-amber-300">
                                        {entitlementError.reason === 'no_subscription'
                                            ? 'You need an active subscription to use the AI chat.'
                                            : `You've used ${entitlementError.used} of ${entitlementError.limit} chat responses this month.`}
                                    </p>
                                    {entitlementError.upgradeRequired && (
                                        <a
                                            href="/settings/billing"
                                            className="mt-3 inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-orange-500 to-orange-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-all hover:from-orange-600 hover:to-orange-700 hover:shadow-md"
                                        >
                                            <Zap className="h-4 w-4" />
                                            Upgrade Plan
                                        </a>
                                    )}
                                </div>
                                <button
                                    onClick={() => setEntitlementError(null)}
                                    className="text-amber-500 hover:text-amber-700 dark:text-amber-400 dark:hover:text-amber-200"
                                >
                                    <span className="sr-only">Dismiss</span>
                                    ×
                                </button>
                            </div>
                        </motion.div>
                    )}
                    
                    <div ref={messagesEndRef} className="h-4" />
                </div>
            </div>

            {/* Input area */}
            <div className={cn(
                "px-4 pb-8 sm:px-6 lg:px-8",
                hasMessages && "border-t border-border bg-background/80 py-4 backdrop-blur-sm"
            )}>
                <div className="mx-auto w-full max-w-screen-md">
                    <form onSubmit={onFormSubmit}>
                        <div className="chat-input-box relative">
                            <textarea
                                ref={textareaRef}
                                rows={1}
                                value={input}
                                onChange={handleInputChange}
                                placeholder={getPlaceholder()}
                                className="w-full resize-none rounded-t-2xl border-none bg-transparent px-4 py-3 text-base text-foreground placeholder:text-muted-foreground focus:outline-none sm:px-5 sm:py-4"
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" && !e.shiftKey) {
                                        e.preventDefault();
                                        onFormSubmit();
                                    }
                                }}
                            />
                            <div className="flex flex-col gap-3 border-t border-border/50 px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
                                <div className="flex flex-wrap items-center gap-2">
                                    <FileUploadButton />
                                    <button
                                        type="button"
                                        onClick={() => handleModeSwitch("deepSearch")}
                                        className={cn("pill", selectedMode === "deepSearch" && "pill-active")}
                                    >
                                        <Search className="h-4 w-4" />
                                        <span className="hidden xs:inline">DeepSearch</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleModeSwitch("think")}
                                        className={cn("pill", selectedMode === "think" && "pill-active")}
                                    >
                                        <Lightbulb className="h-4 w-4" />
                                        <span className="hidden sm:inline">Think</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleModeSwitch("study")}
                                        className={cn("pill", selectedMode === "study" && "pill-active")}
                                    >
                                        <BookOpen className="h-4 w-4" />
                                        <span className="hidden sm:inline">Study</span>
                                    </button>
                                </div>
                                <div className="flex items-center justify-end gap-2">
                                    <ModelSelector disabled={isLoading} />
                                    <button
                                        type="submit"
                                        disabled={!input.trim() || isLoading}
                                        className={cn(
                                            "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-all",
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
                    {!hasMessages && (
                        <div className="mt-6 flex flex-wrap items-center justify-center gap-2 sm:mt-8 sm:gap-3">
                            {quickActions.map((action) => (
                                <button
                                    key={action.id}
                                    onClick={() => handleActionClick(action)}
                                    className={cn("pill text-sm", selectedAction === action.id && "pill-active")}
                                >
                                    <action.icon className="h-4 w-4" />
                                    {action.label}
                                </button>
                            ))}
                        </div>
                    )}
                    {!hasMessages && (
                        <p className="mt-8 text-center text-xs text-muted-foreground sm:mt-10">
                            By messaging StudentlyAI, you agree to our{" "}
                            <a href="/terms" className="underline hover:text-foreground">Terms</a> and <a href="/privacy" className="underline hover:text-foreground">Privacy Policy</a>.
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
}
