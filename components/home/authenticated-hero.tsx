"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search,
  Lightbulb,
  BarChart3,
  ImageIcon,
  Code2,
  ArrowUp,
  ChevronDown,
  BookOpen,
  MoreHorizontal,
  X,
  Loader2,
} from "lucide-react";
import { FileUploadButton } from "@/components/chat/file-upload-button";
import { useTranslations } from "next-intl";
import { useChatStore } from "@/stores/chat-store";
import type { ChatMode } from "@/lib/ai/router";

const quickActionKeys = [
  { key: "research", icon: Search },
  { key: "brainstorm", icon: Lightbulb },
  { key: "analyseData", icon: BarChart3 },
  { key: "createImages", icon: ImageIcon },
  { key: "code", icon: Code2 },
];

interface AuthenticatedHeroProps {
  userName?: string | null;
  educationalStage?: string | null;
  primarySubject?: string | null;
  learningGoals?: string | null;
  challengingTopics?: string | null;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function getPersonalisedSubheadline(
  educationalStage?: string | null,
  primarySubject?: string | null,
  challengingTopics?: string | null
): string {
  // Generate contextual suggestions based on onboarding data
  const suggestions = [
    "What would you like to work on today?",
  ];

  // Check if educational stage is a specific level (not "Other")
  const isSpecificStage = educationalStage && educationalStage !== "Other";

  if (primarySubject && isSpecificStage) {
    // "Ready to revise for GCSE English?" - only when stage is specific
    suggestions.push(`Ready to revise for ${educationalStage} ${primarySubject}?`);
  } else if (primarySubject) {
    // "Shall we work on your Vibe Coding today?" - when stage is "Other" or missing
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
    // Further Education (Post-16)
    if (educationalStage === "A-Level") {
      suggestions.push("Shall we work on your A-Level revision?");
    } else if (educationalStage === "BTEC Level 3") {
      suggestions.push("Ready to work on your BTEC coursework?");
    } else if (educationalStage === "T-Level") {
      suggestions.push("Ready to work on your T-Level project?");
    } else if (educationalStage === "Access to HE") {
      suggestions.push("Ready to prepare for university?");
    } else if (educationalStage === "Apprenticeship") {
      suggestions.push("Ready to build your skills?");
    } else if (educationalStage === "Foundation Year") {
      suggestions.push("Shall we work on your foundation studies?");
    // Higher Education
    } else if (educationalStage === "HNC/HND") {
      suggestions.push("Ready to tackle your HNC/HND coursework?");
    } else if (educationalStage === "Undergraduate Degree") {
      suggestions.push("Shall we work on your degree studies?");
      suggestions.push("Ready to dive into your coursework?");
    } else if (educationalStage === "Postgraduate/Masters") {
      suggestions.push("Ready to advance your research?");
      suggestions.push("Shall we work on your dissertation?");
    } else if (educationalStage === "PhD/Doctorate") {
      suggestions.push("Ready to progress your research?");
      suggestions.push("Shall we explore your thesis topic?");
    // Other
    } else if (educationalStage === "Professional Qualification") {
      suggestions.push("Ready to work towards your qualification?");
    } else if (educationalStage === "Adult Learning") {
      suggestions.push("What would you like to explore today?");
    }
  }

  // Return a random suggestion (but deterministic per day)
  return suggestions[Math.floor(Date.now() / 86400000) % suggestions.length];
}

export function AuthenticatedHero({
  userName,
  educationalStage,
  primarySubject,
  learningGoals,
  challengingTopics,
}: AuthenticatedHeroProps) {
  const router = useRouter();
  const [moreOpen, setMoreOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedMode, setSelectedMode] = useState<ChatMode>("default");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const t = useTranslations();
  const { setMode, clearMessages } = useChatStore();

  const hour = new Date().getHours();
  const greetingKey = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  const greeting = t(`home.greeting.${greetingKey}`);
  const displayName = userName || "there";
  const subheadline = getPersonalisedSubheadline(educationalStage, primarySubject, challengingTopics);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "auto";
      textarea.style.height = `${Math.min(textarea.scrollHeight, 150)}px`;
    }
  }, [input]);

  const handleSubmit = async () => {
    if (!input.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      // Create a new chat session
      const response = await fetch("/api/chat/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          initialMessage: input.trim(),
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to create session");
      }

      const { id: sessionId } = await response.json();

      // Clear any existing messages and set the mode
      clearMessages();
      setMode(selectedMode);

      // Navigate to the chat session
      router.push(`/chat/${sessionId}`);
    } catch (error) {
      console.error("Failed to start chat:", error);
      setIsSubmitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleModeToggle = (mode: ChatMode) => {
    setSelectedMode(mode === selectedMode ? "default" : mode);
  };

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 pb-12 pt-8 sm:px-6 sm:pb-20 lg:px-8">
      <div className="mx-auto w-full max-w-screen-md min-w-0">
        <h1 className="text-center text-3xl font-semibold sm:text-4xl md:text-5xl">
          <span className="hero-text-shimmer">{greeting},</span>{" "}
          <span className="hero-accent">{displayName}</span>.
        </h1>
        <p className="mt-3 text-center text-base text-muted-foreground sm:text-lg">
          {subheadline}
        </p>

        {/* Chat box */}
        <div className="chat-input-box relative mt-8 w-full sm:mt-10">
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isSubmitting}
            placeholder="What would you like to know?"
            className="w-full resize-none rounded-t-2xl border-none bg-transparent px-4 py-3 text-base text-foreground placeholder:text-muted-foreground focus:outline-none disabled:opacity-50 sm:px-5 sm:py-4"
          />
          <div className="flex flex-col gap-3 border-t border-border/50 px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
            <div className="flex flex-wrap items-center gap-2">
              <FileUploadButton />
              <button
                type="button"
                onClick={() => handleModeToggle("deepSearch")}
                className={`pill ${selectedMode === "deepSearch" ? "pill-active" : ""}`}
              >
                <Search className="h-4 w-4" />
                <span className="hidden xs:inline">DeepSearch</span>
                <span className="xs:hidden">Search</span>
              </button>
              <button
                type="button"
                onClick={() => handleModeToggle("think")}
                className={`pill ${selectedMode === "think" ? "pill-active" : ""}`}
              >
                <Lightbulb className="h-4 w-4" />
                <span className="hidden sm:inline">Think</span>
              </button>
              <button
                type="button"
                onClick={() => handleModeToggle("study")}
                className={`pill ${selectedMode === "study" ? "pill-active" : ""}`}
              >
                <BookOpen className="h-4 w-4" />
                <span className="hidden sm:inline">Study</span>
              </button>
            </div>
            <div className="flex items-center justify-end gap-2">
              {/* Model selector next to send button */}
              <button className="flex items-center gap-1 rounded-full border border-transparent px-2 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
                <span className="truncate">StudentlyAI 3</span>
                <ChevronDown className="h-4 w-4 shrink-0" />
              </button>
              
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!input.trim() || isSubmitting}
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
                  input.trim() && !isSubmitting
                    ? "bg-primary text-primary-foreground hover:bg-primary/90"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowUp className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Quick actions - Desktop: show all, Mobile: show "More" button */}
        <div className="mt-6 flex min-w-0 flex-wrap items-center justify-center gap-2 sm:mt-8 sm:gap-3">
          {/* Desktop: show all pills */}
          <div className="hidden flex-wrap items-center justify-center gap-2 sm:flex sm:gap-3">
            {quickActionKeys.map((action) => (
              <button key={action.key} className="pill text-sm">
                <action.icon className="h-4 w-4" />
                {t(`quickActions.${action.key}`)}
              </button>
            ))}
          </div>

          {/* Mobile: show "More" button with popover */}
          <div className="relative flex sm:hidden">
            <button
              onClick={() => setMoreOpen((v) => !v)}
              className="pill text-xs"
            >
              <MoreHorizontal className="h-4 w-4" />
              {t("quickActions.more")}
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
                    {quickActionKeys.map((action) => (
                      <button
                        key={action.key}
                        onClick={() => setMoreOpen(false)}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-foreground transition hover:bg-muted"
                      >
                        <action.icon className="h-4 w-4 text-muted-foreground" />
                        {t(`quickActions.${action.key}`)}
                      </button>
                    ))}
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Footer note */}
        <p className="mt-8 text-center text-xs text-muted-foreground sm:mt-10">
          By messaging StudentlyAI, you agree to our{" "}
          <a href="#" className="underline hover:text-foreground">
            Terms
          </a>{" "}
          and{" "}
          <a href="#" className="underline hover:text-foreground">
            Privacy Policy
          </a>
          .
        </p>
      </div>
    </div>
  );
}
