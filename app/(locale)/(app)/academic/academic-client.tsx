"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  PenTool, 
  BookText, 
  Loader2, 
  Sparkles,
  AlignLeft
} from "lucide-react";
import { generateEssayOutline, type EssayOutline } from "./actions";
import { Button } from "@/components/ui/button";

export function AcademicClient() {
  const [topic, setTopic] = useState("");
  const [type, setType] = useState("Argumentative Essay");
  const [isGenerating, setIsGenerating] = useState(false);
  const [outline, setOutline] = useState<EssayOutline | null>(null);
  const [error, setError] = useState<string | null>(null);

  const essayTypes = [
    "Argumentative Essay",
    "Research Paper",
    "Literature Review",
    "Case Study",
    "Lab Report",
    "Reflective Essay"
  ];

  const handleGenerate = async () => {
    if (!topic.trim()) return;

    setIsGenerating(true);
    setError(null);
    setOutline(null);

    try {
      const result = await generateEssayOutline(topic, type);
      
      if (result.success && result.outline) {
        setOutline(result.outline);
      } else {
        setError(result.error || "Failed to generate outline");
      }
    } catch {
      setError("An unexpected error occurred");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-8">
      <div className="text-center space-y-4">
        <div className="inline-flex items-center justify-center p-3 rounded-full bg-primary/10 mb-4">
          <PenTool className="w-8 h-8 text-primary" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Academic Writing Assistant</h1>
        <p className="text-muted-foreground max-w-lg mx-auto">
          Structure your essays and papers with AI-powered outlines tailored to your academic level.
        </p>
      </div>

      <div className="bg-card border border-border rounded-2xl p-6 shadow-sm space-y-4">
        <div className="grid sm:grid-cols-4 gap-4">
          <div className="sm:col-span-1">
            <label className="text-sm font-medium text-muted-foreground mb-1.5 block">Type</label>
            <select 
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full bg-background border border-input rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              {essayTypes.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="sm:col-span-3">
            <label className="text-sm font-medium text-muted-foreground mb-1.5 block">Topic or Question</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., &quot;Discuss the impact of social media on democracy&quot;"
                className="flex-1 bg-background border border-input rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                onKeyDown={(e) => e.key === "Enter" && handleGenerate()}
              />
              <Button 
                onClick={handleGenerate} 
                disabled={!topic.trim() || isGenerating}
                className="rounded-xl"
              >
                {isGenerating ? <Loader2 className="animate-spin" /> : <Sparkles />}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-destructive/10 text-destructive border border-destructive/20 text-center">
          {error}
        </div>
      )}

      <AnimatePresence mode="wait">
        {outline && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-6"
          >
            <div className="bg-card border border-border rounded-2xl p-8 shadow-sm">
              <div className="border-b border-border pb-6 mb-6">
                <h2 className="text-2xl font-bold text-foreground">{outline.title}</h2>
                <p className="text-lg text-muted-foreground mt-2 italic">&quot;{outline.thesis}&quot;</p>
                <div className="flex gap-4 mt-4 text-sm text-muted-foreground">
                   <span className="flex items-center gap-1"><BookText className="w-4 h-4" /> {outline.academicTone} Tone</span>
                   <span className="flex items-center gap-1"><AlignLeft className="w-4 h-4" /> {type}</span>
                </div>
              </div>

              <div className="space-y-8">
                {outline.sections.map((section, idx) => (
                  <div key={idx} className="relative pl-8 border-l-2 border-muted hover:border-primary/50 transition-colors">
                    <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-background border-2 border-muted group-hover:border-primary transition-colors" />
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="text-lg font-semibold text-foreground">{section.heading}</h3>
                      <span className="text-xs bg-muted px-2 py-1 rounded text-muted-foreground whitespace-nowrap">
                        ~{section.estimatedWordCount} words
                      </span>
                    </div>
                    <ul className="space-y-2">
                      {section.contentPoints.map((point, pIdx) => (
                        <li key={pIdx} className="text-muted-foreground flex items-start gap-2">
                          <span className="mt-2 w-1 h-1 rounded-full bg-primary/50 shrink-0" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
