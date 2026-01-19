"use client";

import { useState, useEffect, useCallback } from "react";
import { FileText, Upload, Trash2, Loader2, File, FileImage, FileVideo, FileAudio } from "lucide-react";
import type { WorkspaceFile } from "@/components/workspaces/workspace-types";

interface WorkspaceFilesProps {
  workspaceId: string;
  isOwner: boolean;
}

export function WorkspaceFiles({ workspaceId, isOwner }: WorkspaceFilesProps) {
  const [files, setFiles] = useState<WorkspaceFile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRemoving, setIsRemoving] = useState<string | null>(null);

  const fetchFiles = useCallback(async () => {
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/files`);
      if (res.ok) {
        const data = await res.json();
        setFiles(data.files);
      }
    } catch (err) {
      console.error("Failed to fetch files:", err);
    } finally {
      setIsLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    fetchFiles();
  }, [fetchFiles]);

  const handleRemoveFile = async (fileId: string) => {
    setIsRemoving(fileId);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/files?fileId=${fileId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setFiles((prev) => prev.filter((f) => f.id !== fileId));
      }
    } catch (err) {
      console.error("Failed to remove file:", err);
    } finally {
      setIsRemoving(null);
    }
  };

  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith("image/")) return FileImage;
    if (mimeType.startsWith("video/")) return FileVideo;
    if (mimeType.startsWith("audio/")) return FileAudio;
    if (mimeType.includes("pdf")) return FileText;
    return File;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-medium">Files ({files.length})</h2>
        <p className="text-sm text-muted-foreground">
          Files are automatically used as AI context
        </p>
      </div>

      {files.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-12 px-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted mb-3">
            <Upload className="h-6 w-6 text-muted-foreground" />
          </div>
          <h3 className="font-medium mb-1">No files yet</h3>
          <p className="text-sm text-muted-foreground text-center max-w-sm">
            Upload files from the Files page and add them to this workspace. They&apos;ll be automatically used as context for AI responses.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {files.map((file) => {
            const FileIcon = getFileIcon(file.mimeType);
            return (
              <div
                key={file.id}
                className="flex items-center gap-3 rounded-xl border border-border p-3 hover:bg-muted/50 transition"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                  <FileIcon className="h-5 w-5 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{file.originalName || file.filename}</p>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{formatFileSize(file.fileSize)}</span>
                    {file.isProcessed && (
                      <>
                        <span>•</span>
                        <span className="text-green-600">Indexed</span>
                      </>
                    )}
                  </div>
                </div>
                {isOwner && (
                  <button
                    onClick={() => handleRemoveFile(file.id)}
                    disabled={isRemoving === file.id}
                    className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition disabled:opacity-50"
                    title="Remove from workspace"
                  >
                    {isRemoving === file.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
