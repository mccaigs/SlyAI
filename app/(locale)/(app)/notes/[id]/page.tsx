"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation } from "convex/react";
import { ArrowLeft, Loader2, Save, Trash2 } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

export default function NoteEditorPage() {
  const params = useParams();
  const router = useRouter();
  const noteId = params.id as Id<"notes">;

  const note = useQuery(api.notes.getNote, { noteId });
  const updateNote = useMutation(api.notes.updateNote);
  const deleteNote = useMutation(api.notes.deleteNote);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [initialized, setInitialized] = useState(false);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Initialize form when note loads
  useEffect(() => {
    if (note && !initialized) {
      setTitle(note.title);
      setContent(note.content);
      setInitialized(true);
    }
  }, [note, initialized]);

  // Auto-save with debounce
  const debouncedSave = useCallback(
    (newTitle: string, newContent: string) => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
      saveTimeoutRef.current = setTimeout(async () => {
        try {
          setIsSaving(true);
          await updateNote({
            noteId,
            title: newTitle,
            content: newContent,
          });
          setLastSaved(new Date());
        } catch (err) {
          console.error("Auto-save failed:", err);
        } finally {
          setIsSaving(false);
        }
      }, 1000);
    },
    [noteId, updateNote]
  );

  const handleTitleChange = (value: string) => {
    setTitle(value);
    if (initialized) debouncedSave(value, content);
  };

  const handleContentChange = (value: string) => {
    setContent(value);
    if (initialized) debouncedSave(title, value);
  };

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this note? This cannot be undone.")) {
      return;
    }
    setIsDeleting(true);
    try {
      await deleteNote({ noteId });
      router.push("/notes");
    } catch (err) {
      console.error("Delete failed:", err);
      setIsDeleting(false);
    }
  };

  // Loading state
  if (note === undefined) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Not found
  if (note === null) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-4">
        <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-4 text-center text-destructive">
          Note not found or you do not have access.
        </div>
        <a
          href="/notes"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← Back to notes
        </a>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="shrink-0 border-b border-border bg-background px-4 py-3 sm:px-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push("/notes")}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {isSaving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : lastSaved ? (
                <>
                  <Save className="h-3.5 w-3.5" />
                  <span>Saved {lastSaved.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span>
                </>
              ) : null}
            </div>
          </div>
          <button
            onClick={handleDelete}
            disabled={isDeleting}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition disabled:opacity-50"
          >
            {isDeleting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
            Delete
          </button>
        </div>
      </div>

      {/* Editor */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-3xl space-y-4">
          <input
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="Untitled note"
            className="w-full bg-transparent text-2xl font-semibold text-foreground outline-none placeholder:text-muted-foreground sm:text-3xl"
            maxLength={200}
          />
          <textarea
            value={content}
            onChange={(e) => handleContentChange(e.target.value)}
            placeholder="Start writing..."
            className="min-h-[60vh] w-full resize-none bg-transparent text-base leading-relaxed text-foreground outline-none placeholder:text-muted-foreground"
          />
        </div>
      </div>
    </div>
  );
}
