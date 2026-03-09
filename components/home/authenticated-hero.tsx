"use client";

import { useRouter } from "next/navigation";
import {
  Search,
  Lightbulb,
  BookOpen,
  BarChart3,
  ImageIcon,
  Code2,
  ArrowUp,
  Paperclip,
} from "lucide-react";
import { useTranslations } from "next-intl";

interface AuthenticatedHeroProps {
  userName?: string | null;
  educationalStage?: string | null;
  primarySubject?: string | null;
  challengingTopics?: string | null;
}

export function AuthenticatedHero({
  userName,
}: AuthenticatedHeroProps) {
  const router = useRouter();
  const t = useTranslations();

  const hour = new Date().getHours();
  const greetingKey = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  const greeting = t(`home.greeting.${greetingKey}`);
  const displayName = userName || null;

  const handleNavigateToChat = () => {
    router.push("/chat");
  };

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 pb-12 pt-8 sm:px-6 sm:pb-20 lg:px-8">
      <div className="mx-auto w-full max-w-screen-md min-w-0">
        <h1 className="text-center text-3xl font-semibold sm:text-4xl md:text-5xl">
          <span className="hero-text-shimmer">{greeting}{displayName ? ',' : '.'}</span>
          {displayName && <>{" "}<span className="hero-accent">{displayName}</span>.</>}
        </h1>
        <p className="mt-3 text-center text-base text-muted-foreground sm:text-lg">
          How can I help you today?
        </p>

        {/* Visual Chat Interface Holder */}
        <div className="chat-input-box relative mt-8 w-full sm:mt-10">
          <div
            onClick={handleNavigateToChat}
            className="w-full cursor-pointer rounded-t-2xl border-none bg-transparent px-4 py-3 text-base text-muted-foreground sm:px-5 sm:py-4"
          >
            What would you like to know?
          </div>
          <div className="flex flex-col gap-3 border-t border-border/50 px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleNavigateToChat}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted transition-colors"
              >
                <Paperclip className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleNavigateToChat}
                className="pill"
              >
                <Search className="h-4 w-4" />
                <span className="hidden xs:inline">DeepSearch</span>
                <span className="xs:hidden">Search</span>
              </button>
              <button
                type="button"
                onClick={handleNavigateToChat}
                className="pill"
              >
                <Lightbulb className="h-4 w-4" />
                <span className="hidden sm:inline">Think</span>
              </button>
              <button
                type="button"
                onClick={handleNavigateToChat}
                className="pill"
              >
                <BookOpen className="h-4 w-4" />
                <span className="hidden sm:inline">Study</span>
              </button>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleNavigateToChat}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors hover:bg-muted/80"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Quick Action Pills */}
        <div className="mt-6 flex min-w-0 flex-wrap items-center justify-center gap-2 sm:mt-8 sm:gap-3">
          <button
            onClick={handleNavigateToChat}
            className="pill text-sm"
          >
            <Search className="h-4 w-4" />
            Research
          </button>
          <button
            onClick={handleNavigateToChat}
            className="pill text-sm"
          >
            <Lightbulb className="h-4 w-4" />
            Brainstorm
          </button>
          <button
            onClick={handleNavigateToChat}
            className="pill text-sm"
          >
            <BarChart3 className="h-4 w-4" />
            Analyse Data
          </button>
          <button
            onClick={handleNavigateToChat}
            className="pill text-sm"
          >
            <ImageIcon className="h-4 w-4" />
            Create images
          </button>
          <button
            onClick={handleNavigateToChat}
            className="pill text-sm"
          >
            <Code2 className="h-4 w-4" />
            Code
          </button>
        </div>

        {/* Footer note */}
        <p className="mt-8 text-center text-xs text-muted-foreground sm:mt-10">
          By messaging StudentlyAI, you agree to our{" "}
          <a href="/terms" className="underline hover:text-foreground">
            Terms
          </a>{" "}
          and{" "}
          <a href="/privacy" className="underline hover:text-foreground">
            Privacy Policy
          </a>
          .
        </p>
      </div>
    </div>
  );
}
