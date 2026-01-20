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
    Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { FileUploadButton } from "@/components/chat/file-upload-button";
import { ChatMessageContent } from "@/components/chat/chat-message-content";
import { ThinkingIndicator } from "@/components/chat/thinking-indicator";
import { ModelSelector } from "@/components/chat/model-selector";
import { useChatStore } from "@/stores/chat-store";
import { useIsTablet } from "@/hooks/use-media-query";

const quickActions = [
    { id: "research", label: "Research", icon: Search, prompt: "Research this topic and summarise the key findings: ", mode: "deepSearch" },
    { id: "brainstorm", label: "Brainstorm", icon: Lightbulb, prompt: "Brainstorm ideas, approaches, or solutions for: ", mode: "think" },
    { id: "analyseData", label: "Analyse Data", icon: BarChart3, prompt: "Help me analyse this data or concept: ", mode: "default" },
    { id: "createImages", label: "Create images", icon: ImageIcon, prompt: "Create an image based on the following description: ", mode: "default" },
    { id: "code", label: "Code", icon: Code2, prompt: "Write code to help with the following task: ", mode: "default" },
];

interface MobileMenuItemProps {
    icon: React.ElementType;
    label: string;
    active: boolean;
    onClick: () => void;
    subtitle?: string;
}

const MobileMenuItem = ({ icon: Icon, label, active, onClick, subtitle }: MobileMenuItemProps) => (
    <button
        type="button"
        onClick={onClick}
        className={cn(
            "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
            active
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
        )}
    >
        <Icon className={cn("h-4 w-4 shrink-0", active && "text-primary")} />
        <div className="flex-1 text-left">
            <div>{label}</div>
            {subtitle && <div className="text-xs text-muted-foreground font-normal">{subtitle}</div>}
        </div>
        {active && <div className="ml-auto h-1.5 w-1.5 rounded-full bg-primary shrink-0" />}
    </button>
);

interface MobileModelSelectorProps {
    onClose: () => void;
}

interface AllowedModel {
    id: string;
    name: string;
    description?: string | null;
    capabilities?: {
        reasoning?: boolean;
        vision?: boolean;
        tools?: boolean;
    };
}

function MobileModelSelector({ onClose }: MobileModelSelectorProps) {
    const [allowedModels, setAllowedModels] = useState<AllowedModel[]>([]);
    const [defaultAutoModelId, setDefaultAutoModelId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const { selectedModelId, setSelectedModelId } = useChatStore();

    useEffect(() => {
        async function fetchModels() {
            try {
                const response = await fetch("/api/user/models");
                if (response.ok) {
                    const data = await response.json();
                    setAllowedModels(data.allowedModels || []);
                    setDefaultAutoModelId(data.defaultAutoModelId);
                }
            } catch (err) {
                console.error("Failed to fetch models:", err);
            } finally {
                setLoading(false);
            }
        }
        fetchModels();
    }, []);

    const handleSelect = (modelId: string | null) => {
        setSelectedModelId(modelId);
        onClose();
    };

    const getDisplayName = (modelId: string | null) => {
        if (!modelId || modelId === "auto") {
            return "Auto";
        }
        const model = allowedModels.find(m => m.id === modelId);
        return model?.name || "Auto";
    };

    if (loading) {
        return (
            <div className="px-3 py-2 space-y-2">
                <div className="flex items-center gap-3">
                    <div className="h-4 w-4 rounded bg-muted animate-pulse" />
                    <div className="h-4 w-20 rounded bg-muted animate-pulse" />
                </div>
                <div className="flex items-center gap-3">
                    <div className="h-4 w-4 rounded bg-muted animate-pulse" />
                    <div className="h-4 w-24 rounded bg-muted animate-pulse" />
                </div>
            </div>
        );
    }

    if (allowedModels.length === 0 && !defaultAutoModelId) {
        return null;
    }

    return (
        <div className="space-y-0.5">
            {defaultAutoModelId && (
                <MobileMenuItem
                    icon={Sparkles}
                    label="Auto"
                    subtitle="Uses your plan's default model"
                    active={!selectedModelId || selectedModelId === "auto"}
                    onClick={() => handleSelect(null)}
                />
            )}
            {allowedModels.map(model => (
                <MobileMenuItem
                    key={model.id}
                    icon={Sparkles}
                    label={model.name}
                    subtitle={model.capabilities?.reasoning ? "Reasoning" : undefined}
                    active={selectedModelId === model.id}
                    onClick={() => handleSelect(model.id)}
                />
            ))}
            <div className="px-3 py-1.5 text-xs text-muted-foreground">
                Current: {getDisplayName(selectedModelId)}
            </div>
        </div>
    );
}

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
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    
    // Thinking state - shown immediately on submit before streaming starts
    const [isThinking, setIsThinking] = useState(false);
    
    // Viewport detection for conditional rendering (not CSS hiding)
    // isTablet = true for viewports ≥768px (tablet and desktop)
    const isTablet = useIsTablet();
    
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
                    
                    <div ref={messagesEndRef} />
                </div>
            </div>

            {/* Entitlement Error Banner */}
            <AnimatePresence>
                {entitlementError && (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 20 }}
                        className="mx-auto w-full max-w-screen-md px-4 pb-2"
                    >
                        <div className="flex items-center gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
                            <AlertCircle className="h-5 w-5 shrink-0 text-amber-500" />
                            <div className="flex-1">
                                <p className="font-medium text-amber-600 dark:text-amber-400">
                                    {entitlementError.reason}
                                </p>
                                <p className="text-muted-foreground">
                                    Used {entitlementError.used} of {entitlementError.limit} messages today.
                                </p>
                            </div>
                            {entitlementError.upgradeRequired && (
                                <a
                                    href="/pricing"
                                    className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 px-4 py-1.5 text-sm font-medium text-white shadow-sm transition-transform hover:scale-105"
                                >
                                    <Zap className="h-4 w-4" />
                                    Upgrade
                                </a>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Input Area */}
            <div className="mx-auto w-full max-w-screen-md px-4 pb-4 sm:px-6 lg:px-8">
                <form onSubmit={onFormSubmit}>
                    <div className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-shadow focus-within:shadow-md focus-within:ring-1 focus-within:ring-ring">
                        <textarea
                            ref={textareaRef}
                            value={input}
                            onChange={handleInputChange}
                            onKeyDown={(e) => {
                                if (e.key === "Enter" && !e.shiftKey) {
                                    e.preventDefault();
                                    onFormSubmit();
                                }
                            }}
                            placeholder={getPlaceholder()}
                            rows={1}
                            className="max-h-[200px] min-h-[56px] w-full resize-none bg-transparent px-4 py-4 text-base outline-none placeholder:text-muted-foreground"
                        />
                        <div className="flex flex-row items-center justify-between border-t border-border/50 px-3 py-2.5 sm:px-4">
                            <div className="flex flex-row items-center gap-3 sm:gap-2">
                                <FileUploadButton />

                                {/* Mobile Plus Menu - only rendered on mobile <768px (not just CSS hidden) */}
                                {!isTablet && (
                                <div className="relative">
                                    <button
                                        type="button"
                                        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                                        aria-label="More options"
                                        aria-expanded={mobileMenuOpen}
                                        className={cn(
                                            "flex h-10 w-10 items-center justify-center rounded-full border border-border bg-background transition-colors hover:bg-muted active:bg-muted/80",
                                            (mobileMenuOpen || ["deepSearch", "think", "study"].includes(selectedMode)) && "border-primary text-primary bg-primary/5"
                                        )}
                                    >
                                        <Plus className={cn("h-4 w-4 transition-transform", mobileMenuOpen && "rotate-45")} />
                                    </button>

                                    <AnimatePresence>
                                        {mobileMenuOpen && (
                                            <>
                                                <div
                                                    className="fixed inset-0 z-40"
                                                    onClick={() => setMobileMenuOpen(false)}
                                                    aria-hidden="true"
                                                />
                                                <motion.div
                                                    initial={{ opacity: 0, scale: 0.95, y: 10 }}
                                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                                    exit={{ opacity: 0, scale: 0.95, y: 10 }}
                                                    className="fixed left-4 right-4 bottom-[calc(env(safe-area-inset-bottom,0px)+120px)] z-50 overflow-hidden rounded-xl border border-border bg-card p-1 shadow-xl"
                                                    style={{ maxWidth: '280px' }}
                                                >
                                                    <div className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Mode</div>
                                                    <MobileMenuItem
                                                        icon={Search}
                                                        label="DeepSearch"
                                                        active={selectedMode === "deepSearch"}
                                                        onClick={() => {
                                                            handleModeSwitch("deepSearch");
                                                            setMobileMenuOpen(false);
                                                        }}
                                                    />
                                                    <MobileMenuItem
                                                        icon={Lightbulb}
                                                        label="Think"
                                                        active={selectedMode === "think"}
                                                        onClick={() => {
                                                            handleModeSwitch("think");
                                                            setMobileMenuOpen(false);
                                                        }}
                                                    />
                                                    <MobileMenuItem
                                                        icon={BookOpen}
                                                        label="Study"
                                                        active={selectedMode === "study"}
                                                        onClick={() => {
                                                            handleModeSwitch("study");
                                                            setMobileMenuOpen(false);
                                                        }}
                                                    />
                                                    <div className="my-1 border-t border-border/60" />
                                                    <div className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Model</div>
                                                    <MobileModelSelector onClose={() => setMobileMenuOpen(false)} />
                                                </motion.div>
                                            </>
                                        )}
                                    </AnimatePresence>
                                </div>
                                )}

                                {/* Mode Pills - rendered on tablet and desktop (≥768px) */}
                                {isTablet && (
                                <div className="flex items-center gap-2">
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
                                )}
                            </div>
                            <div className="flex items-center gap-2">
                                {/* Model Selector - rendered on tablet and desktop (≥768px) */}
                                {isTablet && <ModelSelector disabled={isLoading} />}
                                <button
                                    type="submit"
                                    disabled={!input.trim() || isLoading}
                                    className={cn(
                                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-all",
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
    );
}
