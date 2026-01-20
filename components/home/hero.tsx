"use client";

import { useState, useRef, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search,
  Lightbulb,
  BarChart3,
  ImageIcon,
  Code2,
  ArrowUp,
  BookOpen,
  MoreHorizontal,
  X,
  Sparkles,
  Loader2,
  Plus,
} from "lucide-react";
import { useChat } from "ai/react";
import { cn } from "@/lib/utils";
import { FileUploadButton } from "@/components/chat/file-upload-button";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { MobileMenuItem } from "@/components/chat/mobile-menu-item";

// Dev-time assertion to prevent namespace prefix bugs
function assertNoNamespacePrefix(key: string) {
  if (process.env.NODE_ENV === "development" && key.startsWith("home.")) {
    throw new Error(
      `Do not prefix translation keys when using useTranslations("home"): ${key}`
    );
  }
}

function getPersonalisedSubheadline(
  educationalStage?: string | null,
  primarySubject?: string | null,
  challengingTopics?: string | null,
  ctaText?: string
): string {
  const suggestions = [ctaText || "What would you like to work on today?"];
  const isSpecificStage = educationalStage && educationalStage !== "Other";

  if (primarySubject && isSpecificStage) {
    suggestions.push(`Ready to revise for ${educationalStage} ${primarySubject}?`);
  } else if (primarySubject) {
    suggestions.push(`Shall we work on your ${primarySubject} today?`);
    suggestions.push(`Ready to dive into ${primarySubject}?`);
  }

  if (challengingTopics) {
    const topics = challengingTopics.split(",").map((t) => t.trim()).filter(Boolean);
    if (topics.length > 0) {
      suggestions.push(`Want to tackle some ${topics[0]} practice?`);
    }
  }

  if (isSpecificStage) {
    if (educationalStage === "A-Level") suggestions.push("Shall we work on your A-Level revision?");
    else if (educationalStage === "Undergraduate Degree") {
      suggestions.push("Shall we work on your degree studies?");
      suggestions.push("Ready to dive into your coursework?");
    }
  }

  return suggestions[Math.floor(Date.now() / 86400000) % suggestions.length];
}

const quickActions = [
  { id: "research", label: "quickActions.research", icon: Search, prompt: "Research this topic and summarise the key findings: ", mode: "deepSearch" },
  { id: "brainstorm", label: "quickActions.brainstorm", icon: Lightbulb, prompt: "Brainstorm ideas, approaches, or solutions for: ", mode: "think" },
  { id: "analyseData", label: "quickActions.analyseData", icon: BarChart3, prompt: "Help me analyse this data or concept: ", mode: "default" },
  { id: "createImages", label: "quickActions.createImages", icon: ImageIcon, prompt: "Create an image based on the following description: ", mode: "default" },
  { id: "code", label: "quickActions.code", icon: Code2, prompt: "Write code to help with the following task: ", mode: "default" },
];

interface HeroProps {
  isAuthenticated?: boolean;
  userName?: string | null;
  userProfile?: {
    educationalStage?: string | null;
    primarySubject?: string | null;
    challengingTopics?: string | null;
  };
}

export function Hero({ isAuthenticated, userName, userProfile }: HeroProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedMode, setSelectedMode] = useState("default");
  const [selectedAction, setSelectedAction] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const { messages, input, setInput, handleInputChange, handleSubmit, isLoading } = useChat({
    api: "/api/chat",
    body: {
      mode: selectedMode,
      actionType: selectedAction,
    },
  });

  const hasMessages = messages.length > 0;
  const t = useTranslations("home");
  const hour = new Date().getHours();
  const greetingKey = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  const greeting = t(`greeting.${greetingKey}`);
  const displayName = userName || "there";
  const subheadline = isAuthenticated
    ? getPersonalisedSubheadline(userProfile?.educationalStage, userProfile?.primarySubject, userProfile?.challengingTopics, t("cta"))
    : t("welcomeMessage");

  // Create a helper function that validates keys before translation
  const tSafe = (key: string) => {
    assertNoNamespacePrefix(key);
    return t(key);
  };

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
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }

    // Toggle selection
    const isAlreadySelected = selectedAction === action.id;
    setSelectedAction(isAlreadySelected ? null : action.id);
    setSelectedMode(action.mode);

    // Intelligent prefill
    if (!isAlreadySelected) {
      const currentInput = input.trim();
      const newPrompt = action.prompt;

      if (!currentInput) {
        setInput(newPrompt);
      } else if (!currentInput.includes(newPrompt.trim())) {
        setInput(`${newPrompt}${currentInput}`);
      }
    }

    // Focus and place cursor at end
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(
          textareaRef.current.value.length,
          textareaRef.current.value.length
        );
      }
    }, 0);
  };

  const onFormSubmit = (e?: React.FormEvent<HTMLFormElement>) => {
    if (!isAuthenticated) {
      e?.preventDefault();
      router.push("/login");
      return;
    }
    if (e) {
      handleSubmit(e);
    } else {
      handleSubmit();
    }
    // Clear action selection on submit
    setSelectedAction(null);
  };

  // Handle mode pill switching - clears input and resets state
  const handleModeSwitch = (mode: string) => {
    const newMode = selectedMode === mode ? "default" : mode;
    setSelectedMode(newMode);
    setSelectedAction(null);
    setInput(""); // Clear input on mode change
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onFormSubmit();
    }
  };

  return (
    <div className={cn(
      "flex flex-1 flex-col items-center px-4 pb-12 pt-8 sm:px-6 sm:pb-20 lg:px-8",
      !hasMessages ? "justify-center" : "justify-start overflow-y-auto"
    )}>
      <div className="mx-auto w-full max-w-screen-md min-w-0">
        {!hasMessages && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <h1 className="text-center text-3xl font-semibold sm:text-4xl md:text-5xl">
              <span className="hero-text-shimmer">
                {isAuthenticated ? `${greeting},` : "Welcome to"}
              </span>{" "}
              <span className="hero-accent">
                {isAuthenticated ? `${displayName}` : "StudentlyAI"}
              </span>.
            </h1>
            <p className="mt-3 text-center text-base text-muted-foreground sm:text-lg">
              {subheadline}
            </p>
          </motion.div>
        )}

        {/* Chat display area when messages exist */}
        {hasMessages && (
          <div className="mb-8 space-y-6">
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
                  {m.role === "assistant" && (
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
                </motion.div>
              ))}
            </AnimatePresence>
            <div ref={messagesEndRef} className="h-4" />
          </div>
        )}

        {/* Chat box */}
        <div className={cn(
          "chat-input-box relative w-full transition-all duration-300",
          hasMessages ? "sticky bottom-4 z-10 shadow-lg" : "mt-8 sm:mt-10"
        )}>
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder={tSafe("inputPlaceholder")}
            className="w-full resize-none rounded-t-2xl border-none bg-transparent px-4 py-3 text-base text-foreground placeholder:text-muted-foreground focus:outline-none sm:px-5 sm:py-4"
          />
          <div className="flex items-center justify-between border-t border-border/50 px-3 py-2 sm:px-4">
            <div className="flex items-center gap-2">
              <FileUploadButton />

              {/* Mobile Plus Menu */}
              <div className="relative md:hidden">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background transition-colors hover:bg-muted",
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
                      />
                      <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 10 }}
                        className="absolute bottom-full left-0 z-50 mb-2 w-48 overflow-hidden rounded-xl border border-border bg-popover p-1 shadow-lg backdrop-blur-md"
                      >
                        <MobileMenuItem
                          icon={Search}
                          label={tSafe("modes.deepSearch")}
                          active={selectedMode === "deepSearch"}
                          onClick={() => {
                            handleModeSwitch("deepSearch");
                            setMobileMenuOpen(false);
                          }}
                        />
                        <MobileMenuItem
                          icon={Lightbulb}
                          label={tSafe("modes.think")}
                          active={selectedMode === "think"}
                          onClick={() => {
                            handleModeSwitch("think");
                            setMobileMenuOpen(false);
                          }}
                        />
                        <MobileMenuItem
                          icon={BookOpen}
                          label={tSafe("modes.study")}
                          active={selectedMode === "study"}
                          onClick={() => {
                            handleModeSwitch("study");
                            setMobileMenuOpen(false);
                          }}
                        />
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>

              {/* Desktop Mode Pills */}
              <div className="hidden items-center gap-2 md:flex">
                <button
                  type="button"
                  onClick={() => handleModeSwitch("deepSearch")}
                  className={cn("pill", selectedMode === "deepSearch" && "pill-active")}
                >
                  <Search className="h-4 w-4" />
                  <span className="hidden xs:inline">{tSafe("modes.deepSearch")}</span>
                  <span className="xs:hidden">{tSafe("modes.deepSearch")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleModeSwitch("think")}
                  className={cn("pill", selectedMode === "think" && "pill-active")}
                >
                  <Lightbulb className="h-4 w-4" />
                  <span className="hidden sm:inline">{tSafe("modes.think")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleModeSwitch("study")}
                  className={cn("pill", selectedMode === "study" && "pill-active")}
                >
                  <BookOpen className="h-4 w-4" />
                  <span className="hidden sm:inline">{tSafe("modes.study")}</span>
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden text-sm text-muted-foreground sm:inline">
                Auto
              </span>
              <button
                type="button"
                onClick={() => onFormSubmit()}
                disabled={!input.trim() || isLoading}
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors",
                  input.trim() && !isLoading
                    ? "bg-primary text-primary-foreground hover:bg-primary/90"
                    : "bg-muted text-muted-foreground"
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

        {/* Quick actions */}
        {!hasMessages && (
          <div className="mt-6 flex min-w-0 flex-wrap items-center justify-center gap-2 sm:mt-8 sm:gap-3">
            <div className="hidden flex-wrap items-center justify-center gap-2 sm:flex sm:gap-3">
              {quickActions.map((action) => (
                <button
                  key={action.id}
                  onClick={() => handleActionClick(action)}
                  className={cn("pill text-sm", selectedAction === action.id && "pill-active")}
                >
                  <action.icon className="h-4 w-4" />
                  {tSafe(action.label)}
                </button>
              ))}
            </div>

            <div className="relative flex sm:hidden">
              <button
                onClick={() => setMoreOpen((v) => !v)}
                className="pill text-xs"
              >
                <MoreHorizontal className="h-4 w-4" />
                {tSafe("quickActions.more")}
              </button>

              <AnimatePresence>
                {moreOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setMoreOpen(false)}
                    />
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.95 }}
                      transition={{ duration: 0.15 }}
                      className="absolute bottom-full left-1/2 z-50 mb-2 w-48 -translate-x-1/2 rounded-xl border border-border bg-background p-2 shadow-lg"
                    >
                      <div className="mb-2 flex items-center justify-between px-2">
                        <span className="text-xs font-medium text-muted-foreground">{t("quickActions.more")}</span>
                        <button
                          onClick={() => setMoreOpen(false)}
                          className="flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {quickActions.map((action) => (
                        <button
                          key={action.id}
                          onClick={() => {
                            handleActionClick(action);
                            setMoreOpen(false);
                          }}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-foreground transition hover:bg-muted",
                            selectedAction === action.id && "bg-muted font-medium"
                          )}
                        >
                          <action.icon className={cn(
                            "h-4 w-4 text-muted-foreground",
                            selectedAction === action.id && "text-primary"
                          )} />
                          {t(action.label)}
                        </button>
                      ))}
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          </div>
        )}

        {/* Footer note */}
        {!hasMessages && (
          <p className="mt-8 text-center text-xs text-muted-foreground sm:mt-10">
            {t.rich("legalNotice", {
              terms: (chunks) => (
                <a href="/terms" className="underline hover:text-foreground">
                  {chunks}
                </a>
              ),
              privacy: (chunks) => (
                <a href="/privacy" className="underline hover:text-foreground">
                  {chunks}
                </a>
              ),
            })}
          </p>
        )}
      </div>
    </div>
  );
}
