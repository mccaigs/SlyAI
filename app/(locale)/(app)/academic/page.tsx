"use client";

import Link from "next/link";
import { GraduationCap, BookMarked, Calculator, FileText, ArrowRight } from "lucide-react";

const ACADEMIC_TOOLS = [
  {
    id: "citations",
    name: "Citation Generator",
    description: "Generate citations in APA, MLA, Chicago, and Harvard styles.",
    icon: BookMarked,
    prompt: "Help me generate academic citations. Ask me for the source details and which citation style I need (APA, MLA, Chicago, or Harvard).",
  },
  {
    id: "references",
    name: "Reference Manager",
    description: "Organise and manage your research references.",
    icon: FileText,
    prompt: "Help me organise my research references. Ask me what sources I have and help me build a structured reference list.",
  },
  {
    id: "grades",
    name: "Grade Calculator",
    description: "Calculate weighted grades and predict final scores.",
    icon: Calculator,
    prompt: "Help me calculate my grades. Ask me for my module names, weightings, and scores so you can compute my weighted average and predict my final grade.",
  },
] as const;

export default function AcademicPage() {
  return (
    <div className="flex flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto w-full max-w-screen-xl">
        <div>
          <h1 className="text-xl font-semibold text-foreground sm:text-2xl flex items-center gap-2">
            <GraduationCap className="h-6 w-6" />
            Academic Tools
          </h1>
          <p className="mt-1 text-sm text-muted-foreground sm:text-base">
            Specialised tools for academic work and research, powered by Chat.
          </p>
        </div>

        {/* Tool cards — each routes to Chat with tool-specific prompt */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ACADEMIC_TOOLS.map((tool) => (
            <Link
              key={tool.id}
              href={`/chat?tool=${tool.id}&prompt=${encodeURIComponent(tool.prompt)}`}
              className="group relative flex flex-col rounded-lg border border-border bg-card p-5 hover:border-border/80 hover:shadow-sm transition-all"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <tool.icon className="h-5 w-5 text-primary" />
                  <h3 className="font-medium text-foreground">{tool.name}</h3>
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                {tool.description}
              </p>
              <span className="mt-3 text-xs text-primary font-medium">
                Open in Chat →
              </span>
            </Link>
          ))}
        </div>

        {/* General academic help footer */}
        <p className="mt-6 text-center text-xs text-muted-foreground">
          Need something else?{" "}
          <Link href="/chat" className="text-primary hover:underline">
            Ask any academic question in Chat&nbsp;→
          </Link>
        </p>
      </div>
    </div>
  );
}
