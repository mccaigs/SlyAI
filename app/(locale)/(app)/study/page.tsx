"use client";

import Link from "next/link";
import { BookOpen, Calendar, Target, ArrowRight } from "lucide-react";

export default function StudyPage() {
  return (
    <div className="flex flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto w-full max-w-screen-xl">
        <div>
          <h1 className="text-xl font-semibold text-foreground sm:text-2xl flex items-center gap-2">
            <BookOpen className="h-6 w-6" />
            Study Tools
          </h1>
          <p className="mt-1 text-sm text-muted-foreground sm:text-base">
            Tools to help you study more effectively.
          </p>
        </div>

        {/* Status Notice */}
        <div className="mt-8 flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-border/40 bg-muted/20">
          <div className="rounded-full bg-primary/10 p-4">
            <BookOpen className="h-12 w-12 text-primary" />
          </div>
          <h2 className="mt-4 text-lg font-medium text-foreground">
            Study Tools
          </h2>
          <p className="mt-2 max-w-md text-center text-sm text-muted-foreground">
            Study tools — including flashcards, spaced repetition, and study schedules — are not yet available.
          </p>
          <Link
            href="/chat"
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Get study help in Chat
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Planned features */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 pointer-events-none select-none">
          <div className="relative rounded-lg border border-border bg-card p-5 opacity-50">
            <span className="absolute top-3 right-3 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Planned</span>
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-muted-foreground" />
              <h3 className="font-medium text-foreground">Study Schedule</h3>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Plan your study sessions and track your progress.
            </p>
          </div>

          <div className="relative rounded-lg border border-border bg-card p-5 opacity-50">
            <span className="absolute top-3 right-3 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Planned</span>
            <div className="flex items-center gap-2">
              <Target className="h-5 w-5 text-muted-foreground" />
              <h3 className="font-medium text-foreground">Flashcards</h3>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Create and review flashcards with spaced repetition.
            </p>
          </div>

          <div className="relative rounded-lg border border-border bg-card p-5 opacity-50">
            <span className="absolute top-3 right-3 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Planned</span>
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-muted-foreground" />
              <h3 className="font-medium text-foreground">Notes Review</h3>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Review and quiz yourself on your notes.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
