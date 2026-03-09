"use client";

import { useState, useEffect, useCallback } from "react";
import { FileUploadZone } from "./file-upload-zone";
import { FilesList } from "./files-list";
import { FilePreviewModal } from "./file-preview-modal";

interface Project {
  id: string;
  name: string;
  icon: string | null;
}

interface ProjectResponse {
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

export function FilesWorkspace() {
  const [files, setFiles] = useState<FileItem[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<FileItem | null>(null);

  const fetchFiles = useCallback(async () => {
    try {
      const res = await fetch("/api/files");
      const data = await res.json();
      if (!res.ok) {
        const msg = data?.error?.message || "Failed to fetch files";
        throw new Error(msg);
      }
      setFiles(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load files");
    }
  }, []);

  const fetchProjects = useCallback(async () => {
    try {
      const res = await fetch("/api/projects");
      const data = await res.json();
      if (!res.ok) {
        // Silently handle — projects list is supplementary
        console.error("Failed to fetch projects:", data?.error?.message);
        return;
      }
      const projectData = Array.isArray(data) ? (data as ProjectResponse[]) : [];
      setProjects(projectData.map((p) => ({ id: p.id, name: p.name, icon: p.icon })));
    } catch (err) {
      console.error("Failed to fetch projects:", err);
    }
  }, []);

  useEffect(() => {
    Promise.all([fetchFiles(), fetchProjects()]).finally(() => {
      setIsLoading(false);
    });
  }, [fetchFiles, fetchProjects]);

  const handleUploadComplete = useCallback(() => {
    // Refresh file list after upload
    fetchFiles();
  }, [fetchFiles]);

  const handleDelete = useCallback(async (fileId: string) => {
    try {
      const res = await fetch(`/api/files/${fileId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete file");
      setFiles((prev) => prev.filter((f) => f.id !== fileId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete file");
    }
  }, []);

  const handleAssign = useCallback(async (fileId: string, projectId: string) => {
    try {
      const res = await fetch(`/api/files/${fileId}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId }),
      });
      if (!res.ok) throw new Error("Failed to assign file");
      
      // Update local state
      const project = projects.find((p) => p.id === projectId);
      if (project) {
        setFiles((prev) =>
          prev.map((f) =>
            f.id === fileId
              ? { ...f, projects: [...f.projects, project] }
              : f
          )
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to assign file");
    }
  }, [projects]);

  const handleUnassign = useCallback(async (fileId: string, projectId: string) => {
    try {
      const res = await fetch(`/api/files/${fileId}/assign/${projectId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to remove file from project");
      
      // Update local state
      setFiles((prev) =>
        prev.map((f) =>
          f.id === fileId
            ? { ...f, projects: f.projects.filter((p) => p.id !== projectId) }
            : f
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove file from project");
    }
  }, []);

  const handlePreview = useCallback((file: FileItem) => {
    setPreviewFile(file);
  }, []);

  if (isLoading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">Loading files...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Error Banner */}
      {error && (
        <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-4 text-destructive">
          {error}
          <button
            onClick={() => setError(null)}
            className="ml-2 underline hover:no-underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Upload Zone */}
      <FileUploadZone
        onUploadComplete={handleUploadComplete}
        onError={(err) => setError(err)}
      />

      {/* Files List */}
      <div>
        <h2 className="mb-4 text-lg font-semibold">Your Files</h2>
        <FilesList
          files={files}
          projects={projects}
          onDelete={handleDelete}
          onAssign={handleAssign}
          onUnassign={handleUnassign}
          onPreview={handlePreview}
        />
      </div>

      {/* Preview Modal */}
      {previewFile && (
        <FilePreviewModal
          fileId={previewFile.id}
          fileName={previewFile.name}
          onClose={() => setPreviewFile(null)}
        />
      )}
    </div>
  );
}
