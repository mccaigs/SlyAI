"use client";

import { useState, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Upload, X, FileText, AlertCircle, CheckCircle } from "lucide-react";
import {
  type WritingSampleData,
  MINIMUM_TOTAL_WORDS,
  MAXIMUM_FILE_SIZE_MB,
  ALLOWED_FILE_TYPES,
} from "@/lib/onboarding/types";

interface WritingStepProps {
  userId: string;
  initialSamples?: WritingSampleData[];
  onComplete: (samples: WritingSampleData[]) => void;
  onBack: () => void;
  isSubmitting: boolean;
}

export function WritingStep({
  userId,
  initialSamples,
  onComplete,
  onBack,
  isSubmitting,
}: WritingStepProps) {
  const [samples, setSamples] = useState<WritingSampleData[]>(initialSamples ?? []);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const totalWords = samples.reduce((sum, s) => sum + s.wordCount, 0);
  const hasEnoughWords = totalWords >= MINIMUM_TOTAL_WORDS;

  const handleFileUpload = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    setUploadError(null);
    setIsUploading(true);

    try {
      for (const file of Array.from(files)) {
        // Validate file type
        if (!ALLOWED_FILE_TYPES.includes(file.type)) {
          setUploadError(`Invalid file type: ${file.name}. Please upload PDF, DOCX, or TXT files.`);
          continue;
        }

        // Validate file size
        if (file.size > MAXIMUM_FILE_SIZE_MB * 1024 * 1024) {
          setUploadError(`File too large: ${file.name}. Maximum size is ${MAXIMUM_FILE_SIZE_MB}MB.`);
          continue;
        }

        // Upload file
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch("/api/onboarding/upload", {
          method: "POST",
          body: formData,
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || "Upload failed");
        }

        const sample: WritingSampleData = await res.json();
        setSamples((prev) => [...prev, sample]);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Failed to upload file");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }, []);

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setDragActive(false);
      handleFileUpload(e.dataTransfer.files);
    },
    [handleFileUpload]
  );

  const removeSample = useCallback(async (sampleId: string) => {
    try {
      await fetch(`/api/onboarding/upload?id=${sampleId}`, {
        method: "DELETE",
      });
      setSamples((prev) => prev.filter((s) => s.id !== sampleId));
    } catch (err) {
      console.error("Failed to delete sample:", err);
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasEnoughWords) return;
    onComplete(samples);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="text-center">
        <h2 className="text-xl font-semibold text-foreground">Upload Your Writing</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Upload examples of your previous academic work so we can learn your writing style
        </p>
      </div>

      {/* Upload area */}
      <div
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        className={cn(
          "rounded-lg border-2 border-dashed p-8 text-center transition-colors",
          dragActive
            ? "border-primary bg-primary/5"
            : "border-border hover:border-muted-foreground/50"
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,.txt"
          multiple
          onChange={(e) => handleFileUpload(e.target.files)}
          className="hidden"
          id="file-upload"
        />
        <label htmlFor="file-upload" className="cursor-pointer">
          <Upload className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium text-foreground">
            {isUploading ? "Uploading..." : "Drop files here or click to upload"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            PDF, DOCX, or TXT (max {MAXIMUM_FILE_SIZE_MB}MB each)
          </p>
        </label>
      </div>

      {/* Error message */}
      {uploadError && (
        <div className="flex items-center gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          {uploadError}
        </div>
      )}

      {/* Uploaded files */}
      {samples.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-foreground">Uploaded files</p>
          <div className="space-y-2">
            {samples.map((sample) => (
              <div
                key={sample.id}
                className="flex items-center justify-between rounded-lg border border-border bg-background p-3"
              >
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium text-foreground">{sample.fileName}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatFileSize(sample.fileSize)} • {sample.wordCount.toLocaleString()} words
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeSample(sample.id)}
                  className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Word count progress */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Total word count</span>
          <span
            className={cn(
              "font-medium",
              hasEnoughWords ? "text-green-600 dark:text-green-400" : "text-foreground"
            )}
          >
            {totalWords.toLocaleString()} / {MINIMUM_TOTAL_WORDS.toLocaleString()} minimum
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div
            className={cn(
              "h-full transition-all",
              hasEnoughWords ? "bg-green-500" : "bg-primary"
            )}
            style={{ width: `${Math.min(100, (totalWords / MINIMUM_TOTAL_WORDS) * 100)}%` }}
          />
        </div>
        {hasEnoughWords ? (
          <p className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
            <CheckCircle className="h-3.5 w-3.5" />
            Enough writing samples uploaded
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">
            Please upload at least {MINIMUM_TOTAL_WORDS} words of your writing
          </p>
        )}
      </div>

      <div className="flex gap-3 pt-4">
        <Button type="button" variant="outline" onClick={onBack} disabled={isSubmitting || isUploading}>
          Back
        </Button>
        <Button
          type="submit"
          className="flex-1"
          disabled={!hasEnoughWords || isSubmitting || isUploading}
        >
          {isSubmitting ? "Saving..." : "Continue to Analysis"}
        </Button>
      </div>
    </form>
  );
}
