"use client";

import { useState, useEffect } from "react";
import { Brain, Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";

export interface AIPreferences {
  writingTone: "formal" | "neutral" | "friendly";
  academicLevel: "auto" | "gcse" | "a-level" | "undergraduate" | "postgraduate";
  citationBehaviour: "always" | "on-request";
  rewritePermission: "ask" | "automatic";
}

const DEFAULT_PREFERENCES: AIPreferences = {
  writingTone: "neutral",
  academicLevel: "auto",
  citationBehaviour: "on-request",
  rewritePermission: "ask",
};

const STORAGE_KEY = "studentlyai-ai-preferences";

function loadPreferences(): AIPreferences {
  if (typeof window === "undefined") return DEFAULT_PREFERENCES;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return { ...DEFAULT_PREFERENCES, ...JSON.parse(stored) };
    }
  } catch {
    // Corrupted storage — reset
  }
  return DEFAULT_PREFERENCES;
}

function savePreferences(prefs: AIPreferences) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Storage full or unavailable — silent fail
  }
}

interface OptionCardProps {
  label: string;
  description: string;
  selected: boolean;
  onClick: () => void;
}

function OptionCard({ label, description, selected, onClick }: OptionCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex items-start gap-3 rounded-lg border px-4 py-3 text-left transition-colors",
        selected
          ? "border-primary bg-primary/5"
          : "border-border hover:bg-muted/50"
      )}
    >
      <div
        className={cn(
          "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors",
          selected
            ? "border-primary bg-primary text-primary-foreground"
            : "border-muted-foreground/40"
        )}
      >
        {selected && <Check className="h-2.5 w-2.5" />}
      </div>
      <div>
        <span className="text-sm font-medium">{label}</span>
        <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
      </div>
    </button>
  );
}

export function AIPreferencesSection() {
  const [prefs, setPrefs] = useState<AIPreferences>(DEFAULT_PREFERENCES);
  const [saved, setSaved] = useState(false);
  const [writingModeSaved, setWritingModeSaved] = useState(false);
  const [isSavingWritingMode, setIsSavingWritingMode] = useState(false);
  const writingModePreference = useQuery(api.users.getWritingModePreference, {});
  const setWritingModePreference = useMutation(api.users.setWritingModePreference);

  useEffect(() => {
    setPrefs(loadPreferences());
  }, []);

  const updatePref = <K extends keyof AIPreferences>(key: K, value: AIPreferences[K]) => {
    const updated = { ...prefs, [key]: value };
    setPrefs(updated);
    savePreferences(updated);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const handleWritingModeChange = async (
    writingMode: "assist" | "write_for_me_when_asked"
  ) => {
    if (isSavingWritingMode) return;
    setIsSavingWritingMode(true);
    try {
      await setWritingModePreference({ writingMode });
      setWritingModeSaved(true);
      setTimeout(() => setWritingModeSaved(false), 1500);
    } catch (error) {
      console.error("Failed to save writing mode preference:", error);
    } finally {
      setIsSavingWritingMode(false);
    }
  };

  return (
    <section className="rounded-xl border border-border bg-card p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Brain className="h-5 w-5 text-muted-foreground" />
          <h2 className="text-lg font-medium text-foreground">AI Preferences</h2>
        </div>
        {(saved || writingModeSaved) && (
          <span className="flex items-center gap-1 text-xs text-primary animate-in fade-in">
            <Check className="h-3 w-3" />
            Saved
          </span>
        )}
      </div>
      <p className="text-sm text-muted-foreground mb-6">
        Customise how the AI assistant communicates with you. These preferences shape the tone and style of responses.
      </p>

      {/* Writing Mode (server-side) */}
      <div className="mb-6">
        <h3 className="text-sm font-medium mb-1">How should StudentlyAI help with writing?</h3>
        <p className="text-xs text-muted-foreground mb-3">
          This preference is saved to your account and used during AI execution.
        </p>
        {writingModePreference === undefined ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading writing mode…
          </div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            <OptionCard
              label="Assist my writing"
              description="StudentlyAI focuses on explanation, suggestions, and scaffolding."
              selected={writingModePreference.writingMode === "assist"}
              onClick={() => handleWritingModeChange("assist")}
            />
            <OptionCard
              label="Write for me when I ask"
              description="StudentlyAI can generate full passages when you explicitly request them."
              selected={writingModePreference.writingMode === "write_for_me_when_asked"}
              onClick={() => handleWritingModeChange("write_for_me_when_asked")}
            />
          </div>
        )}
      </div>

      {/* Writing Tone */}
      <div className="mb-6">
        <h3 className="text-sm font-medium mb-1">Writing Tone</h3>
        <p className="text-xs text-muted-foreground mb-3">
          Choose the tone the AI uses when responding to you.
        </p>
        <div className="grid gap-2 sm:grid-cols-3">
          <OptionCard
            label="Formal"
            description="Academic and professional language"
            selected={prefs.writingTone === "formal"}
            onClick={() => updatePref("writingTone", "formal")}
          />
          <OptionCard
            label="Neutral"
            description="Clear and balanced communication"
            selected={prefs.writingTone === "neutral"}
            onClick={() => updatePref("writingTone", "neutral")}
          />
          <OptionCard
            label="Friendly"
            description="Conversational and approachable"
            selected={prefs.writingTone === "friendly"}
            onClick={() => updatePref("writingTone", "friendly")}
          />
        </div>
      </div>

      {/* Academic Level */}
      <div className="mb-6">
        <h3 className="text-sm font-medium mb-1">Academic Level</h3>
        <p className="text-xs text-muted-foreground mb-3">
          Set the complexity level for explanations and content.
        </p>
        <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
          <OptionCard
            label="Auto"
            description="Adapts to context"
            selected={prefs.academicLevel === "auto"}
            onClick={() => updatePref("academicLevel", "auto")}
          />
          <OptionCard
            label="GCSE"
            description="Key Stage 4"
            selected={prefs.academicLevel === "gcse"}
            onClick={() => updatePref("academicLevel", "gcse")}
          />
          <OptionCard
            label="A-Level"
            description="Key Stage 5"
            selected={prefs.academicLevel === "a-level"}
            onClick={() => updatePref("academicLevel", "a-level")}
          />
          <OptionCard
            label="Undergraduate"
            description="University degree"
            selected={prefs.academicLevel === "undergraduate"}
            onClick={() => updatePref("academicLevel", "undergraduate")}
          />
          <OptionCard
            label="Postgraduate"
            description="Masters / PhD"
            selected={prefs.academicLevel === "postgraduate"}
            onClick={() => updatePref("academicLevel", "postgraduate")}
          />
        </div>
      </div>

      {/* Citation Behaviour */}
      <div className="mb-6">
        <h3 className="text-sm font-medium mb-1">Citations</h3>
        <p className="text-xs text-muted-foreground mb-3">
          Control when the AI includes references and citations.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <OptionCard
            label="Always include"
            description="Citations are provided with every substantive response"
            selected={prefs.citationBehaviour === "always"}
            onClick={() => updatePref("citationBehaviour", "always")}
          />
          <OptionCard
            label="On request"
            description="Citations are included only when you ask for them"
            selected={prefs.citationBehaviour === "on-request"}
            onClick={() => updatePref("citationBehaviour", "on-request")}
          />
        </div>
      </div>

      {/* Rewrite Permission */}
      <div>
        <h3 className="text-sm font-medium mb-1">Rewriting Behaviour</h3>
        <p className="text-xs text-muted-foreground mb-3">
          Choose whether the AI should ask before rewriting your text.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <OptionCard
            label="Ask before rewriting"
            description="The AI will confirm before making changes to your text"
            selected={prefs.rewritePermission === "ask"}
            onClick={() => updatePref("rewritePermission", "ask")}
          />
          <OptionCard
            label="Rewrite automatically"
            description="The AI will apply improvements directly when appropriate"
            selected={prefs.rewritePermission === "automatic"}
            onClick={() => updatePref("rewritePermission", "automatic")}
          />
        </div>
      </div>
    </section>
  );
}
