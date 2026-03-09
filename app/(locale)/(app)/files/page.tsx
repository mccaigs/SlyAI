"use client";

import { useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import {
  FolderOpen,
  Upload,
  Loader2,
  FileText,
  FileImage,
  Trash2,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB
const ALLOWED_FILE_TYPES: Record<string, string[]> = {
  pdf: ["application/pdf"],
  docx: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  txt: ["text/plain"],
  md: ["text/markdown", "text/plain"],
};

function getNormalizedExtension(filename: string) {
  const trimmedFilename = filename.trim();
  const lastDotIndex = trimmedFilename.lastIndexOf(".");

  if (lastDotIndex <= 0 || lastDotIndex === trimmedFilename.length - 1) {
    return null;
  }

  return trimmedFilename.slice(lastDotIndex + 1).trim().toLowerCase();
}

function validateFile(file: File) {
  const extension = getNormalizedExtension(file.name);
  const mimeType = (file.type || "").trim().toLowerCase();

  if (!file.name.trim()) {
    return "Invalid file name.";
  }

  if (!extension || !(extension in ALLOWED_FILE_TYPES)) {
    return "Unsupported file extension. Allowed: PDF, DOCX, TXT, MD.";
  }

  if (!mimeType) {
    return "Missing file type.";
  }

  if (!ALLOWED_FILE_TYPES[extension].includes(mimeType)) {
    return "Unsupported file type. Allowed: PDF, DOCX, TXT, MD.";
  }

  if (file.size <= 0) {
    return "Invalid file size.";
  }

  if (file.size > MAX_FILE_SIZE) {
    return "File too large. Max size is 20 MB.";
  }

  return null;
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function FileIcon({ mimeType }: { mimeType: string }) {
  if (mimeType.startsWith("image/")) return <FileImage className="h-5 w-5 text-muted-foreground" />;
  return <FileText className="h-5 w-5 text-muted-foreground" />;
}

export default function FilesPage() {
  const files = useQuery(api.files.listMyFiles, {});
  const generateUploadUrl = useMutation(api.files.generateUploadUrl);
  const saveFile = useMutation(api.files.saveFile);
  const deleteFile = useMutation(api.files.deleteFile);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateFile(file);
    if (validationError) {
      setUploadError(validationError);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setUploadError(null);
    setIsUploading(true);

    try {
      const uploadUrl = await generateUploadUrl({
        filename: file.name,
        mimeType: file.type || "application/octet-stream",
        size: file.size,
      });

      const res = await fetch(uploadUrl, {
        method: "POST",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });

      if (!res.ok) throw new Error("Upload failed");

      const { storageId } = await res.json();

      await saveFile({
        storageId,
        filename: file.name,
        mimeType: file.type || "application/octet-stream",
        size: file.size,
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDelete = async (fileId: Id<"files">) => {
    setDeletingId(fileId);
    try {
      await deleteFile({ fileId });
    } catch (err) {
      console.error("Delete failed:", err);
    } finally {
      setDeletingId(null);
    }
  };

  const isLoading = files === undefined;

  return (
    <div className="flex flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto w-full max-w-screen-xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-foreground sm:text-2xl flex items-center gap-2">
              <FolderOpen className="h-6 w-6" />
              Files
            </h1>
            <p className="mt-1 text-sm text-muted-foreground sm:text-base">
              Upload and manage your documents.
            </p>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".pdf,.docx,.txt,.md"
              onChange={handleUpload}
              disabled={isUploading}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {isUploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {isUploading ? "Uploading…" : "Upload file"}
            </button>
          </div>
        </div>

        {uploadError && (
          <div className="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {uploadError}
          </div>
        )}

        <div className="mt-6">
          {isLoading ? (
            <div className="flex min-h-[300px] items-center justify-center rounded-2xl border border-border/40 bg-muted/20">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : files.length === 0 ? (
            <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-border/40 bg-muted/20 p-6 text-center">
              <div className="rounded-full bg-primary/10 p-3">
                <FolderOpen className="h-8 w-8 text-primary" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-foreground">
                No files yet
              </h2>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                Upload a document to get started. Supported formats include PDF, DOCX, TXT, and MD.
              </p>
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                <Upload className="h-4 w-4" />
                Upload your first file
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {files.map((file) => (
                <div
                  key={file._id}
                  className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 hover:bg-muted/30 transition"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                    <FileIcon mimeType={file.mimeType} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{file.filename}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatSize(file.size)} · {new Date(file.createdAt).toLocaleDateString("en-GB")}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleDelete(file._id)}
                      disabled={deletingId === file._id}
                      className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition disabled:opacity-50"
                      title="Delete file"
                    >
                      {deletingId === file._id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
