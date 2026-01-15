"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FileText, X, Loader2, FolderPlus, Info } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";

interface ProjectFile {
  id: string;
  name: string;
  type: string;
  size: number;
  hasExtractedText: boolean;
  assignedAt: string;
}

interface ProjectFilesProps {
  projectId: string;
  projectName: string;
  memoryScope: string;
}

export function ProjectFiles({ projectId, projectName, memoryScope }: ProjectFilesProps) {
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [removingId, setRemovingId] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/projects/${projectId}/files`)
      .then((res) => res.json())
      .then((data) => {
        setFiles(data.files || []);
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [projectId]);

  const handleRemove = async (fileId: string) => {
    setRemovingId(fileId);
    try {
      await fetch(`/api/files/${fileId}/assign/${projectId}`, {
        method: "DELETE",
      });
      setFiles((prev) => prev.filter((f) => f.id !== fileId));
    } catch (err) {
      console.error("Failed to remove file:", err);
    } finally {
      setRemovingId(null);
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Info Banner */}
      <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/50 p-4">
        <Info className="h-5 w-5 shrink-0 text-muted-foreground mt-0.5" />
        <div className="text-sm text-muted-foreground">
          <p>
            Files in this project are used as AI context when chatting.
            {memoryScope === "GLOBAL" && (
              <span className="font-medium text-primary">
                {" "}This project has global scope — files are available across all chats.
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Files List */}
      {files.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-12">
          <FileText className="h-10 w-10 text-muted-foreground/50" />
          <p className="mt-3 font-medium text-muted-foreground">No files in this project</p>
          <p className="mt-1 text-sm text-muted-foreground/70">
            Go to <a href="/files" className="text-primary hover:underline">Files</a> to upload and assign files
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          <AnimatePresence>
            {files.map((file) => (
              <motion.div
                key={file.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -20 }}
                layout
                className={cn(
                  "flex items-center gap-4 rounded-xl border border-border bg-card p-4",
                  removingId === file.id && "opacity-50"
                )}
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                  <FileText className="h-5 w-5 text-muted-foreground" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-medium">{file.name}</p>
                    <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">
                      {file.type}
                    </span>
                    {file.hasExtractedText && (
                      <span className="shrink-0 rounded bg-green-100 dark:bg-green-900/30 px-1.5 py-0.5 text-xs font-medium text-green-700 dark:text-green-400">
                        Indexed
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {formatSize(file.size)} • Added {formatDistanceToNow(new Date(file.assignedAt), { addSuffix: true })}
                  </p>
                </div>
                <button
                  onClick={() => handleRemove(file.id)}
                  disabled={removingId === file.id}
                  className="shrink-0 rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition"
                  title="Remove from project"
                >
                  {removingId === file.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <X className="h-4 w-4" />
                  )}
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Add Files Link */}
      <a
        href="/files"
        className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-border py-3 text-sm text-muted-foreground hover:border-primary hover:text-primary transition"
      >
        <FolderPlus className="h-4 w-4" />
        Add files from Files workspace
      </a>
    </div>
  );
}
