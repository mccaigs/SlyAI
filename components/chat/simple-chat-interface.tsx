"use client";

import { useChat } from 'ai/react';
import { useState, useRef, useEffect } from "react";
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
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { FileUploadButton } from "@/components/chat/file-upload-button";

const quickActions = [
    { id: "research", label: "Research", icon: Search, prompt: "Research this topic and summarise the key findings: ", mode: "deepSearch" },
    { id: "brainstorm", label: "Brainstorm", icon: Lightbulb, prompt: "Brainstorm ideas, approaches, or solutions for: ", mode: "think" },
    { id: "analyseData", label: "Analyse Data", icon: BarChart3, prompt: "Help me analyse this data or concept: ", mode: "default" },
    { id: "createImages", label: "Create images", icon: ImageIcon, prompt: "Create an image based on the following description: ", mode: "default" },
    { id: "code", label: "Code", icon: Code2, prompt: "Write code to help with the following task: ", mode: "default" },
];

interface SimpleChatInterfaceProps {
    userName?: string | null;
    educationalStage?: string | null;
    primarySubject?: string | null;
    challengingTopics?: string | null;
}

export function SimpleChatInterface({
    userName,
    educationalStage,
    primarySubject,
    challengingTopics,
}: SimpleChatInterfaceProps) {
    const [selectedMode, setSelectedMode] = useState("default");
    const [selectedAction, setSelectedAction] = useState<string | null>(null);
    const [activePreset, setActivePreset] = useState<string>("");
    const { messages, input, setInput, handleInputChange, handleSubmit, isLoading } = useChat({
        api: '/api/chat',
        body: {
            mode: selectedMode,
            actionType: selectedAction,
        },
    });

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

    const onFormSubmit = (e: React.FormEvent) => {
        handleSubmit(e);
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
                                    <div
                                        className={cn(
                                            "max-w-[85%] rounded-2xl px-4 py-3 shadow-sm",
                                            m.role === "user"
                                                ? "bg-primary text-primary-foreground"
                                                : "bg-card border border-border"
                                        )}
                                    >
                                        <div className="whitespace-pre-wrap text-sm leading-relaxed">
                                            {m.content}
                                        </div>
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
                                        onFormSubmit(e as any);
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
                                    <span className="text-sm text-muted-foreground">
                                        Auto
                                    </span>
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
