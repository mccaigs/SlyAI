"use client";

import { useRef, useState, type ChangeEventHandler } from "react";
import { Paperclip } from "lucide-react";

export interface UploadedFileMeta {
  id: string;
  name: string;
  size: number;
  type: string;
  url: string;
}

interface FileUploadButtonProps {
  onUploaded?: (files: UploadedFileMeta[]) => void;
}

export function FileUploadButton({ onUploaded }: FileUploadButtonProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleClick = () => {
    if (uploading) return;
    inputRef.current?.click();
  };

  const handleChange: ChangeEventHandler<HTMLInputElement> = async (event) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    const formData = new FormData();
    Array.from(files).forEach((file) => {
      formData.append("files", file);
    });

    setUploading(true);
    try {
      const res = await fetch("/api/uploads", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        console.error("Upload failed", await res.text());
        return;
      }

      const data = (await res.json()) as { files: UploadedFileMeta[] };
      onUploaded?.(data.files);
    } catch (error) {
      console.error("Upload error", error);
    } finally {
      setUploading(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={uploading}
        className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:bg-muted active:bg-muted/80 disabled:opacity-50"
        aria-label="Attach file"
      >
        <Paperclip className="h-4 w-4" />
      </button>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".pdf,application/pdf,image/*,audio/*"
        className="hidden"
        onChange={handleChange}
      />
    </>
  );
}
