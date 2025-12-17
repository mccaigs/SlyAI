"use client";

import { useState } from "react";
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
} from "lucide-react";
import { FileUploadButton } from "@/components/chat/file-upload-button";

const quickActions = [
  { label: "Research", icon: Search },
  { label: "Brainstorm", icon: Lightbulb },
  { label: "Analyse Data", icon: BarChart3 },
  { label: "Create images", icon: ImageIcon },
  { label: "Code", icon: Code2 },
];

export function Hero() {
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 pb-12 pt-8 sm:px-6 sm:pb-20 lg:px-8">
      <div className="mx-auto w-full max-w-screen-md min-w-0">
        <h1 className="text-center text-3xl font-semibold sm:text-4xl md:text-5xl">
          <span className="hero-text-shimmer">Welcome to</span>{" "}
          <span className="hero-accent">StudentlyAI</span>.
        </h1>
        <p className="mt-3 text-center text-base text-muted-foreground sm:text-lg">
          How can I help you today?
        </p>

        {/* Chat box */}
        <div className="chat-input-box relative mt-8 w-full sm:mt-10">
          <textarea
            rows={1}
            placeholder="What would you like to know?"
            className="w-full resize-none rounded-t-2xl border-none bg-transparent px-4 py-3 text-base text-foreground placeholder:text-muted-foreground focus:outline-none sm:px-5 sm:py-4"
          />
          <div className="flex flex-col gap-3 border-t border-border/50 px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
            <div className="flex flex-wrap items-center gap-2">
              <FileUploadButton />
              <button className="pill pill-active">
                <Search className="h-4 w-4" />
                <span className="hidden xs:inline">DeepSearch</span>
                <span className="xs:hidden">Search</span>
              </button>
              <button className="pill">
                <Lightbulb className="h-4 w-4" />
                <span className="hidden sm:inline">Think</span>
              </button>
              <button className="pill">
                <BookOpen className="h-4 w-4" />
                <span className="hidden sm:inline">Study</span>
              </button>
            </div>
            <div className="flex items-center justify-between gap-2 sm:justify-end">
              <button className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                <span className="truncate">StudentlyAI 3</span>
                <ChevronDown className="h-4 w-4 shrink-0" />
              </button>
              <button className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground hover:bg-border">
                <ArrowUp className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Quick actions - Desktop: show all, Mobile: show "More" button */}
        <div className="mt-6 flex min-w-0 flex-wrap items-center justify-center gap-2 sm:mt-8 sm:gap-3">
          {/* Desktop: show all pills */}
          <div className="hidden flex-wrap items-center justify-center gap-2 sm:flex sm:gap-3">
            {quickActions.map((action) => (
              <button key={action.label} className="pill text-sm">
                <action.icon className="h-4 w-4" />
                {action.label}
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
              More actions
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
                      <span className="text-xs font-medium text-muted-foreground">Quick actions</span>
                      <button
                        onClick={() => setMoreOpen(false)}
                        className="flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {quickActions.map((action) => (
                      <button
                        key={action.label}
                        onClick={() => setMoreOpen(false)}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-foreground transition hover:bg-muted"
                      >
                        <action.icon className="h-4 w-4 text-muted-foreground" />
                        {action.label}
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
