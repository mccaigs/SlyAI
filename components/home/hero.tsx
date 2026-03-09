"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search,
  Lightbulb,
  BarChart3,
  ImageIcon,
  Code2,
  Sparkles,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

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
  const router = useRouter();
  const t = useTranslations("home");

  // Redirect authenticated users to chat
  const handleChatRedirect = () => {
    if (isAuthenticated) {
      router.push("/chat");
    } else {
      router.push("/login");
    }
  };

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

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 pb-12 pt-8 sm:px-6 sm:pb-20 lg:px-8">
      <div className="mx-auto w-full max-w-screen-md min-w-0 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-3xl font-semibold sm:text-4xl md:text-5xl">
            <span className="hero-text-shimmer">
              {isAuthenticated ? `${greeting},` : "Welcome to"}
            </span>{" "}
            <span className="hero-accent">
              {isAuthenticated ? `${displayName}` : "StudentlyAI"}
            </span>.
          </h1>
          <p className="mt-3 text-base text-muted-foreground sm:text-lg">
            {subheadline}
          </p>
        </motion.div>

        {/* CTA Button */}
        <div className="mb-8">
          <button
            onClick={handleChatRedirect}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 px-8 py-3 text-base font-medium text-white shadow-lg transition-all hover:scale-105 hover:shadow-xl"
          >
            <Sparkles className="h-5 w-5" />
            {isAuthenticated ? "Start Chatting" : "Get Started"}
          </button>
        </div>

        {/* Quick actions for demo */}
        {!isAuthenticated && (
          <div className="mt-6 flex min-w-0 flex-wrap items-center justify-center gap-2 sm:mt-8 sm:gap-3">
            {quickActions.map((action) => (
              <button
                key={action.id}
                onClick={() => router.push("/login")}
                className={cn("pill text-sm")}
              >
                <action.icon className="h-4 w-4" />
                {tSafe(action.label)}
              </button>
            ))}
          </div>
        )}

        {/* Footer note */}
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
      </div>
    </div>
  );
}
