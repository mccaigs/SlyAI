"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  COUNTRIES,
  LANGUAGES,
  EDUCATION_LEVELS,
  type BasicsData,
  type EducationLevel,
} from "@/lib/onboarding/types";

interface BasicsStepProps {
  initialData?: BasicsData;
  onComplete: (data: BasicsData) => void;
  isSubmitting: boolean;
}

export function BasicsStep({ initialData, onComplete, isSubmitting }: BasicsStepProps) {
  const [country, setCountry] = useState(initialData?.country ?? "");
  const [primaryLanguage, setPrimaryLanguage] = useState(initialData?.primaryLanguage ?? "en");
  const [educationLevel, setEducationLevel] = useState<EducationLevel>(
    initialData?.educationLevel ?? "undergraduate"
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!country) return;

    onComplete({
      country,
      primaryLanguage,
      educationLevel,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="text-center">
        <h2 className="text-xl font-semibold text-foreground">Tell us about yourself</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          This helps us personalise your AI experience
        </p>
      </div>

      {/* Country */}
      <div className="space-y-2">
        <label htmlFor="country" className="block text-sm font-medium text-foreground">
          Country
        </label>
        <select
          id="country"
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          className={cn(
            "w-full rounded-lg border border-border bg-background px-4 py-2.5 text-foreground",
            "focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          )}
          required
        >
          <option value="">Select your country</option>
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
        <p className="text-xs text-muted-foreground">
          Used for spelling conventions and academic standards
        </p>
      </div>

      {/* Primary Language */}
      <div className="space-y-2">
        <label htmlFor="language" className="block text-sm font-medium text-foreground">
          Primary Language
        </label>
        <select
          id="language"
          value={primaryLanguage}
          onChange={(e) => setPrimaryLanguage(e.target.value)}
          className={cn(
            "w-full rounded-lg border border-border bg-background px-4 py-2.5 text-foreground",
            "focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          )}
        >
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.name}
            </option>
          ))}
        </select>
      </div>

      {/* Education Level */}
      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Education Level</label>
        <div className="grid grid-cols-2 gap-3">
          {EDUCATION_LEVELS.map((level) => (
            <button
              key={level.value}
              type="button"
              onClick={() => setEducationLevel(level.value)}
              className={cn(
                "rounded-lg border px-4 py-3 text-sm font-medium transition-colors",
                educationLevel === level.value
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-background text-foreground hover:bg-muted"
              )}
            >
              {level.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Determines the complexity and style of AI outputs
        </p>
      </div>

      <div className="pt-4">
        <Button type="submit" className="w-full" disabled={!country || isSubmitting}>
          {isSubmitting ? "Saving..." : "Continue"}
        </Button>
      </div>
    </form>
  );
}
