"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FileText,
  MoreHorizontal,
  Trash2,
  FolderPlus,
  Eye,
  X,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";

interface Project {
  id: string;
  name: string;
  icon: string | null;
}

interface FileItem {
  id: string;
  name: string;
  mimeType: string;
  type: string;
  size: number;
  createdAt: string;
  hasExtractedText: boolean;
  projects: Project[];
}

interface FilesListProps {
  files: FileItem[];
  projects: Project[];
  onDelete: (fileId: string) => void;
  onAssign: (fileId: string, projectId: string) => void;
  onUnassign: (fileId: string, projectId: string) => void;
  onPreview: (file: FileItem) => void;
}

export function FilesList({
  files,
  projects,
  onDelete,
  onAssign,
  onUnassign,
  onPreview,
}: FilesListProps) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [assigningId, setAssigningId] = useState<string | null>(null);

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleDelete = async (fileId: string) => {
    setDeletingId(fileId);
    try {
      await onDelete(fileId);
    } finally {
      setDeletingId(null);
      setOpenMenuId(null);
    }
  };

  const handleAssign = async (fileId: string, projectId: string) => {
    await onAssign(fileId, projectId);
    setAssigningId(null);
  };

  const handleUnassign = async (fileId: string, projectId: string) => {
    await onUnassign(fileId, projectId);
  };

  if (files.length === 0) {
    return (
      <div className="flex min-h-[200px] items-center justify-center rounded-2xl border border-dashed border-border bg-muted/20 p-8">
        <div className="text-center">
          <FileText className="mx-auto h-12 w-12 text-muted-foreground/50" />
          <p className="mt-4 font-medium text-muted-foreground">No files yet</p>
          <p className="mt-1 text-sm text-muted-foreground/70">
            Upload documents to use as AI context
          </p>
        </div>
      </div>
    );
  }

  return (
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
              "group relative flex items-center gap-4 rounded-xl border border-border bg-card p-4 transition hover:border-primary/30 hover:bg-muted/50",
              deletingId === file.id && "opacity-50 pointer-events-none"
            )}
          >
            {/* File Icon */}
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-muted">
              <FileText className="h-6 w-6 text-muted-foreground" />
            </div>

            {/* File Info */}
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
              <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                <span>{formatSize(file.size)}</span>
                <span>•</span>
                <span>{formatDistanceToNow(new Date(file.createdAt), { addSuffix: true })}</span>
                {file.projects.length > 0 && (
                  <>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      {file.projects.slice(0, 2).map((p) => (
                        <span
                          key={p.id}
                          className="inline-flex items-center gap-1 rounded bg-primary/10 px-1.5 py-0.5 text-primary"
                        >
                          {p.icon || "📁"} {p.name}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleUnassign(file.id, p.id);
                            }}
                            className="ml-0.5 rounded hover:bg-primary/20"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                      {file.projects.length > 2 && (
                        <span className="text-muted-foreground">
                          +{file.projects.length - 2} more
                        </span>
                      )}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="flex shrink-0 items-center gap-1">
              <button
                onClick={() => onPreview(file)}
                className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground transition"
                title="Preview"
              >
                <Eye className="h-4 w-4" />
              </button>

              <div className="relative">
                <button
                  onClick={() => setOpenMenuId(openMenuId === file.id ? null : file.id)}
                  className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground transition"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>

                <AnimatePresence>
                  {openMenuId === file.id && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="absolute right-0 top-full z-10 mt-1 w-48 rounded-xl border border-border bg-popover p-1 shadow-lg"
                    >
                      <button
                        onClick={() => {
                          setAssigningId(file.id);
                          setOpenMenuId(null);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-muted"
                      >
                        <FolderPlus className="h-4 w-4" />
                        Assign to project
                      </button>
                      <button
                        onClick={() => handleDelete(file.id)}
                        disabled={deletingId === file.id}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-destructive hover:bg-destructive/10"
                      >
                        {deletingId === file.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                        Delete file
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Project Assignment Modal */}
            <AnimatePresence>
              {assigningId === file.id && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
                  onClick={() => setAssigningId(null)}
                >
                  <motion.div
                    initial={{ scale: 0.95 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0.95 }}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-sm rounded-2xl border border-border bg-background p-6 shadow-xl"
                  >
                    <h3 className="text-lg font-semibold">Assign to Project</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Select a project to add this file to
                    </p>
                    <div className="mt-4 max-h-64 space-y-1 overflow-y-auto">
                      {projects.map((project) => {
                        const isAssigned = file.projects.some((p) => p.id === project.id);
                        return (
                          <button
                            key={project.id}
                            onClick={() => {
                              if (!isAssigned) {
                                handleAssign(file.id, project.id);
                              }
                            }}
                            disabled={isAssigned}
                            className={cn(
                              "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition",
                              isAssigned
                                ? "bg-primary/10 text-primary cursor-default"
                                : "hover:bg-muted"
                            )}
                          >
                            <span className="text-lg">{project.icon || "📁"}</span>
                            <span className="flex-1">{project.name}</span>
                            {isAssigned && (
                              <span className="text-xs">Already added</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    <button
                      onClick={() => setAssigningId(null)}
                      className="mt-4 w-full rounded-lg border border-border py-2 text-sm hover:bg-muted transition"
                    >
                      Close
                    </button>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
