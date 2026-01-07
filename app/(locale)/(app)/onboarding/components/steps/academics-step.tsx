"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { X, Plus } from "lucide-react";
import {
  REFERENCING_STYLES,
  COMMON_SUBJECTS,
  type AcademicsData,
  type ReferencingStyle,
} from "@/lib/onboarding/types";

interface AcademicsStepProps {
  initialData?: AcademicsData;
  onComplete: (data: AcademicsData) => void;
  onBack: () => void;
  isSubmitting: boolean;
}

export function AcademicsStep({ initialData, onComplete, onBack, isSubmitting }: AcademicsStepProps) {
  const [subjects, setSubjects] = useState<string[]>(initialData?.subjects ?? []);
  const [customSubject, setCustomSubject] = useState("");
  const [courseName, setCourseName] = useState(initialData?.courseName ?? "");
  const [institution, setInstitution] = useState(initialData?.institution ?? "");
  const [referencingStyle, setReferencingStyle] = useState<ReferencingStyle>(
    initialData?.referencingStyle ?? "harvard"
  );
  const [showSubjectPicker, setShowSubjectPicker] = useState(false);

  const addSubject = (subject: string) => {
    if (!subjects.includes(subject)) {
      setSubjects([...subjects, subject]);
    }
    setShowSubjectPicker(false);
    setCustomSubject("");
  };

  const removeSubject = (subject: string) => {
    setSubjects(subjects.filter((s) => s !== subject));
  };

  const handleCustomSubjectAdd = () => {
    if (customSubject.trim()) {
      addSubject(customSubject.trim());
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (subjects.length === 0) return;

    onComplete({
      subjects,
      courseName,
      institution,
      referencingStyle,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="text-center">
        <h2 className="text-xl font-semibold text-foreground">Academic Context</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Help us understand your academic focus
        </p>
      </div>

      {/* Subjects */}
      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">
          Subject(s) <span className="text-destructive">*</span>
        </label>
        
        {/* Selected subjects */}
        <div className="flex flex-wrap gap-2">
          {subjects.map((subject) => (
            <span
              key={subject}
              className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary"
            >
              {subject}
              <button
                type="button"
                onClick={() => removeSubject(subject)}
                className="ml-1 rounded-full hover:bg-primary/20"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={() => setShowSubjectPicker(true)}
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-border px-3 py-1 text-sm text-muted-foreground hover:bg-muted"
          >
            <Plus className="h-3.5 w-3.5" />
            Add subject
          </button>
        </div>

        {/* Subject picker */}
        {showSubjectPicker && (
          <div className="mt-3 rounded-lg border border-border bg-background p-4">
            <div className="mb-3 flex gap-2">
              <input
                type="text"
                value={customSubject}
                onChange={(e) => setCustomSubject(e.target.value)}
                placeholder="Type to add custom subject"
                className={cn(
                  "flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm",
                  "focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                )}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleCustomSubjectAdd();
                  }
                }}
              />
              <Button type="button" size="sm" onClick={handleCustomSubjectAdd}>
                Add
              </Button>
            </div>
            <div className="grid max-h-48 grid-cols-2 gap-1 overflow-y-auto">
              {COMMON_SUBJECTS.filter((s) => !subjects.includes(s)).map((subject) => (
                <button
                  key={subject}
                  type="button"
                  onClick={() => addSubject(subject)}
                  className="rounded px-2 py-1.5 text-left text-sm hover:bg-muted"
                >
                  {subject}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Course Name */}
      <div className="space-y-2">
        <label htmlFor="courseName" className="block text-sm font-medium text-foreground">
          Course / Programme Name
        </label>
        <input
          id="courseName"
          type="text"
          value={courseName}
          onChange={(e) => setCourseName(e.target.value)}
          placeholder="e.g., BSc Computer Science"
          className={cn(
            "w-full rounded-lg border border-border bg-background px-4 py-2.5 text-foreground",
            "focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          )}
        />
      </div>

      {/* Institution */}
      <div className="space-y-2">
        <label htmlFor="institution" className="block text-sm font-medium text-foreground">
          Institution
        </label>
        <input
          id="institution"
          type="text"
          value={institution}
          onChange={(e) => setInstitution(e.target.value)}
          placeholder="e.g., University of Manchester"
          className={cn(
            "w-full rounded-lg border border-border bg-background px-4 py-2.5 text-foreground",
            "focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          )}
        />
      </div>

      {/* Referencing Style */}
      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">
          Referencing Style <span className="text-destructive">*</span>
        </label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {REFERENCING_STYLES.map((style) => (
            <button
              key={style.value}
              type="button"
              onClick={() => setReferencingStyle(style.value)}
              className={cn(
                "rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
                referencingStyle === style.value
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-background text-foreground hover:bg-muted"
              )}
            >
              {style.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          AI will format citations in your preferred style
        </p>
      </div>

      <div className="flex gap-3 pt-4">
        <Button type="button" variant="outline" onClick={onBack} disabled={isSubmitting}>
          Back
        </Button>
        <Button type="submit" className="flex-1" disabled={subjects.length === 0 || isSubmitting}>
          {isSubmitting ? "Saving..." : "Continue"}
        </Button>
      </div>
    </form>
  );
}
