"use client";

import { useEffect, useState, useCallback, use } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, CheckCircle2 } from "lucide-react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { debounce } from "@/lib/utils/debounce";

interface Note {
  id: string;
  title: string;
  content: string;
  contentFormat: string;
  wordCount: number;
  characterCount: number;
  version: number;
  updatedAt: string;
}

interface NoteEditorPageProps {
  params: Promise<{ id: string }>;
}

export default function NoteEditorPage({ params }: NoteEditorPageProps) {
  const resolvedParams = use(params);
  const router = useRouter();
  const [note, setNote] = useState<Note | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: "text-primary underline",
        },
      }),
      Placeholder.configure({
        placeholder: "Start writing your note...",
      }),
    ],
    editorProps: {
      attributes: {
        class: "prose prose-sm sm:prose lg:prose-lg xl:prose-xl dark:prose-invert focus:outline-none min-h-[500px] max-w-none text-foreground",
      },
    },
    onUpdate: ({ editor }) => {
      debouncedSave(editor.getJSON(), editor.storage.characterCount?.characters() || 0);
    },
  });

  useEffect(() => {
    fetchNote();
  }, [resolvedParams.id]);

  async function fetchNote() {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/notes/${resolvedParams.id}`);

      if (response.status === 404) {
        setError("Note not found");
        return;
      }

      if (response.status === 403) {
        setError("You don't have permission to access this note");
        return;
      }

      if (!response.ok) {
        throw new Error("Failed to load note");
      }

      const data = await response.json();
      setNote(data);
      setTitle(data.title);

      if (editor && data.content) {
        try {
          const content = JSON.parse(data.content);
          editor.commands.setContent(content);
        } catch {
          editor.commands.setContent("");
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load note");
    } finally {
      setLoading(false);
    }
  }

  async function saveNote(content: unknown, characterCount: number) {
    if (!note) return;

    try {
      setSaving(true);

      const wordCount = (content as { content?: Array<{ type: string; content?: Array<{ type: string; text?: string }> }> }).content
        ? (content as { content: Array<{ type: string; content?: Array<{ type: string; text?: string }> }> }).content.reduce((count: number, node: { type: string; content?: Array<{ type: string; text?: string }> }) => {
            if (node.type === "paragraph" && node.content) {
              const text = node.content
                .filter((n: { type: string }) => n.type === "text")
                .map((n: { text?: string }) => n.text)
                .join(" ");
              return count + text.split(/\s+/).filter((w: string) => w.length > 0).length;
            }
            return count;
          }, 0)
        : 0;

      const response = await fetch(`/api/notes/${resolvedParams.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: JSON.stringify(content),
          wordCount,
          characterCount,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to save note");
      }

      const updated = await response.json();
      setNote(updated);
      setLastSaved(new Date());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save note");
    } finally {
      setSaving(false);
    }
  }

  const debouncedSave = useCallback(
    debounce((content: unknown, characterCount: number) => {
      saveNote(content, characterCount);
    }, 1500),
    [note]
  );

  async function updateTitle() {
    if (!note || title === note.title) return;

    try {
      const response = await fetch(`/api/notes/${resolvedParams.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });

      if (!response.ok) {
        throw new Error("Failed to update title");
      }

      const updated = await response.json();
      setNote(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update title");
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error && !note) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4">
        <p className="text-destructive">{error}</p>
        <button
          onClick={() => router.push("/notes")}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Notes
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <div className="sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
          <button
            onClick={() => router.push("/notes")}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Notes
          </button>

          <div className="flex items-center gap-3">
            {saving ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </div>
            ) : lastSaved ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <CheckCircle2 className="h-4 w-4 text-green-500" />
                Saved
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        {error && (
          <div className="mb-4 rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={updateTitle}
          className="mb-6 w-full border-0 bg-transparent text-3xl font-bold text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-0"
          placeholder="Untitled Note"
        />

        <div className="rounded-lg border border-border bg-card p-6">
          <EditorContent editor={editor} />
        </div>

        {note && (
          <div className="mt-4 flex items-center gap-4 text-xs text-muted-foreground">
            <span>{note.wordCount} words</span>
            <span>{note.characterCount} characters</span>
            <span>Version {note.version}</span>
          </div>
        )}
      </div>
    </div>
  );
}
