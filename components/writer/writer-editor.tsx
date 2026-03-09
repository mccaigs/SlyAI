"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "convex/react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import LinkExtension from "@tiptap/extension-link";
import { TextStyle } from "@tiptap/extension-text-style";
import { FontSize } from "@tiptap/extension-text-style";
import { LineHeight } from "@tiptap/extension-text-style";
import {
  AlertCircle,
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  Bold,
  Check,
  ChevronDown,
  Code,
  Download,
  Eraser,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Loader2,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Underline as UnderlineIcon,
  Undo2,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { WriterAIToolbar } from "@/components/writer/writer-ai-toolbar";
import { cn } from "@/lib/utils";

interface WriterEditorProps {
  documentId: Id<"writerDocuments">;
  initialTitle: string;
  initialContent: string;
}

type SaveStatus = "idle" | "saving" | "saved" | "error";
type OpenMenu =
  | "export"
  | "block"
  | "list"
  | "align"
  | "insert"
  | "fontSize"
  | "lineHeight";

const FONT_SIZES = [12, 14, 16, 18, 20, 24, 28, 32];
const LINE_HEIGHTS = [1.2, 1.4, 1.6, 1.8, 2];

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

function parseInitialContent(raw: string) {
  try {
    return JSON.parse(raw);
  } catch {
    return { type: "doc", content: [{ type: "paragraph" }] };
  }
}

export function WriterEditor({ documentId, initialTitle, initialContent }: WriterEditorProps) {
  const router = useRouter();
  const updateContent = useMutation(api.writerDocuments.updateContent);
  const updateTitle = useMutation(api.writerDocuments.updateTitle);

  const [title, setTitle] = useState(initialTitle);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [wordCount, setWordCount] = useState(0);
  const [selectedText, setSelectedText] = useState("");
  const [fontSize, setFontSize] = useState(16);
  const [lineHeight, setLineHeight] = useState(1.6);
  const [openMenu, setOpenMenu] = useState<OpenMenu | null>(null);
  const [toolbarTick, setToolbarTick] = useState(0);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const titleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveStatusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedContentRef = useRef(initialContent);

  const exportMenuRef = useRef<HTMLDivElement>(null);
  const blockMenuRef = useRef<HTMLDivElement>(null);
  const listMenuRef = useRef<HTMLDivElement>(null);
  const alignMenuRef = useRef<HTMLDivElement>(null);
  const insertMenuRef = useRef<HTMLDivElement>(null);
  const fontSizeMenuRef = useRef<HTMLDivElement>(null);
  const lineHeightMenuRef = useRef<HTMLDivElement>(null);

  const menuRefs = useMemo(
    () => ({
      export: exportMenuRef,
      block: blockMenuRef,
      list: listMenuRef,
      align: alignMenuRef,
      insert: insertMenuRef,
      fontSize: fontSizeMenuRef,
      lineHeight: lineHeightMenuRef,
    }),
    []
  );

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Placeholder.configure({
        placeholder: "Start writing...",
      }),
      Underline,
      TextStyle,
      FontSize,
      LineHeight,
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      LinkExtension.configure({
        openOnClick: false,
      }),
    ],
    content: parseInitialContent(initialContent),
    editorProps: {
      attributes: {
        class:
          "prose prose-sm sm:prose-base dark:prose-invert max-w-none min-h-[420px] focus:outline-none",
      },
    },
    onUpdate: ({ editor: editorInstance }) => {
      const nextContent = JSON.stringify(editorInstance.getJSON());
      const nextWordCount = countWords(editorInstance.getText());
      setWordCount(nextWordCount);

      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        void handleSaveContent(nextContent, nextWordCount);
      }, 1200);
      setToolbarTick((value) => value + 1);
    },
    onSelectionUpdate: ({ editor: editorInstance }) => {
      const { from, to } = editorInstance.state.selection;
      if (from === to) {
        setSelectedText("");
      } else {
        setSelectedText(editorInstance.state.doc.textBetween(from, to, " "));
      }
      setToolbarTick((value) => value + 1);
    },
  });

  const handleSaveContent = useCallback(
    async (content: string, nextWordCount: number) => {
      if (content === lastSavedContentRef.current) return;
      setSaveStatus("saving");
      try {
        await updateContent({
          documentId,
          content,
          wordCount: nextWordCount,
        });
        lastSavedContentRef.current = content;
        setSaveStatus("saved");
        if (saveStatusTimerRef.current) clearTimeout(saveStatusTimerRef.current);
        saveStatusTimerRef.current = setTimeout(() => setSaveStatus("idle"), 1800);
      } catch (error) {
        console.error("Writer autosave failed", error);
        setSaveStatus("error");
      }
    },
    [documentId, updateContent]
  );

  const handleTitleChange = useCallback(
    (nextTitle: string) => {
      setTitle(nextTitle);
      if (titleTimerRef.current) clearTimeout(titleTimerRef.current);
      titleTimerRef.current = setTimeout(async () => {
        try {
          await updateTitle({
            documentId,
            title: nextTitle.trim() || "Untitled Document",
          });
        } catch (error) {
          console.error("Writer title autosave failed", error);
        }
      }, 700);
    },
    [documentId, updateTitle]
  );

  const handleApplyAIResult = useCallback(
    (result: string) => {
      if (!editor) return;
      const { from, to } = editor.state.selection;
      if (from === to) return;
      editor.chain().focus().deleteRange({ from, to }).insertContentAt(from, result).run();
    },
    [editor]
  );

  const handleInsertLink = useCallback(() => {
    if (!editor) return;
    const currentHref = editor.getAttributes("link").href as string | undefined;
    const href = window.prompt("Enter URL", currentHref || "https://");
    if (href === null) return;
    const trimmed = href.trim();
    if (!trimmed) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: trimmed }).run();
  }, [editor, toolbarTick]);

  const toggleMenu = useCallback((menu: OpenMenu) => {
    setOpenMenu((prev) => (prev === menu ? null : menu));
  }, []);

  const closeMenu = useCallback(() => setOpenMenu(null), []);

  const getMarkdown = useCallback(() => {
    if (!editor) return "";
    const html = editor.getHTML();
    let md = html;
    md = md.replace(/<h1[^>]*>(.*?)<\/h1>/gi, "# $1\n\n");
    md = md.replace(/<h2[^>]*>(.*?)<\/h2>/gi, "## $1\n\n");
    md = md.replace(/<h3[^>]*>(.*?)<\/h3>/gi, "### $1\n\n");
    md = md.replace(/<strong>(.*?)<\/strong>/gi, "**$1**");
    md = md.replace(/<em>(.*?)<\/em>/gi, "*$1*");
    md = md.replace(/<li><p>(.*?)<\/p><\/li>/gi, "- $1\n");
    md = md.replace(/<li>(.*?)<\/li>/gi, "- $1\n");
    md = md.replace(/<p>(.*?)<\/p>/gi, "$1\n\n");
    md = md.replace(/<br\s*\/?>/gi, "\n");
    md = md.replace(/<[^>]+>/g, "");
    md = md.replace(/&amp;/g, "&");
    md = md.replace(/&lt;/g, "<");
    md = md.replace(/&gt;/g, ">");
    md = md.replace(/&quot;/g, '"');
    md = md.replace(/\n{3,}/g, "\n\n");
    return `# ${title || "Untitled Document"}\n\n${md.trim()}\n`;
  }, [editor, title]);

  const downloadFile = useCallback((content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    closeMenu();
  }, [closeMenu]);

  const handleExportTxt = useCallback(() => {
    downloadFile(
      editor?.getText() || "",
      `${title || "Untitled Document"}.txt`,
      "text/plain;charset=utf-8"
    );
  }, [downloadFile, editor, title]);

  const handleExportMarkdown = useCallback(() => {
    downloadFile(
      getMarkdown(),
      `${title || "Untitled Document"}.md`,
      "text/markdown;charset=utf-8"
    );
  }, [downloadFile, getMarkdown, title]);

  const handleExportDoc = useCallback(() => {
    const html = editor?.getHTML() || "";
    const content = `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head><body>${html}</body></html>`;
    downloadFile(
      content,
      `${title || "Untitled Document"}.doc`,
      "application/msword"
    );
  }, [downloadFile, editor, title]);

  const handleExportPdf = useCallback(() => {
    if (!editor) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.document.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${title || "Untitled Document"}</title>
    <style>
      body{font-family:Georgia,'Times New Roman',serif;max-width:760px;margin:40px auto;padding:0 24px;line-height:1.6;color:#111}
      h1,h2,h3{line-height:1.25}
      p{margin:0 0 1em}
      ul,ol{margin:0 0 1em;padding-left:1.5em}
      pre{background:#f5f5f5;padding:12px;border-radius:8px;overflow:auto}
    </style>
  </head>
  <body>
    <h1>${title || "Untitled Document"}</h1>
    ${editor.getHTML()}
  </body>
</html>`);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
    closeMenu();
  }, [closeMenu, editor, title]);

  const blockLabel = useMemo(() => {
    if (!editor) return "Paragraph";
    if (editor.isActive("heading", { level: 1 })) return "Heading 1";
    if (editor.isActive("heading", { level: 2 })) return "Heading 2";
    if (editor.isActive("heading", { level: 3 })) return "Heading 3";
    if (editor.isActive("blockquote")) return "Quote";
    if (editor.isActive("codeBlock")) return "Code block";
    return "Paragraph";
  }, [editor, toolbarTick]);

  const listLabel = useMemo(() => {
    if (!editor) return "Lists";
    if (editor.isActive("bulletList")) return "Bullets";
    if (editor.isActive("orderedList")) return "Numbered";
    if (editor.isActive("taskList")) return "Checklist";
    return "Lists";
  }, [editor, toolbarTick]);

  const alignLabel = useMemo(() => {
    if (!editor) return "Align";
    if (editor.isActive({ textAlign: "center" })) return "Center";
    if (editor.isActive({ textAlign: "right" })) return "Right";
    if (editor.isActive({ textAlign: "justify" })) return "Justify";
    return "Left";
  }, [editor]);

  useEffect(() => {
    if (!editor) return;
    setWordCount(countWords(editor.getText()));
  }, [editor]);

  useEffect(() => {
    if (!openMenu) return;
    const menuRef = menuRefs[openMenu];
    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (menuRef.current && !menuRef.current.contains(target)) {
        closeMenu();
      }
    };
    document.addEventListener("mousedown", handleMouseDown);
    return () => document.removeEventListener("mousedown", handleMouseDown);
  }, [closeMenu, menuRefs, openMenu]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (titleTimerRef.current) clearTimeout(titleTimerRef.current);
      if (saveStatusTimerRef.current) clearTimeout(saveStatusTimerRef.current);
    };
  }, []);

  if (!editor) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-border px-4 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <button
            onClick={() => router.push("/writer")}
            className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
            title="Back to documents"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground tabular-nums">
            {wordCount.toLocaleString()} {wordCount === 1 ? "word" : "words"}
          </span>

          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            {saveStatus === "saving" && (
              <>
                <Loader2 className="h-3 w-3 animate-spin" />
                Saving...
              </>
            )}
            {saveStatus === "saved" && (
              <>
                <Check className="h-3 w-3 text-green-500" />
                Saved
              </>
            )}
            {saveStatus === "error" && (
              <>
                <AlertCircle className="h-3 w-3 text-destructive" />
                Save failed
              </>
            )}
          </span>

          <div className="relative" ref={exportMenuRef}>
            <button
              onClick={() => toggleMenu("export")}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <Download className="h-3.5 w-3.5" />
              Export
              <ChevronDown className="h-3 w-3" />
            </button>
            {openMenu === "export" && (
              <div className="absolute right-0 top-full z-50 mt-1 w-44 rounded-lg border border-border bg-background p-1 shadow-lg">
                <DropdownItem label="Plain text (.txt)" onClick={handleExportTxt} />
                <DropdownItem label="Markdown (.md)" onClick={handleExportMarkdown} />
                <DropdownItem label="Word (.doc)" onClick={handleExportDoc} />
                <DropdownItem label="PDF (print)" onClick={handleExportPdf} />
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto themable-scroll">
        <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-8">
          <div className="rounded-xl border border-border bg-background shadow-sm">
            <div className="px-8 pb-4 pt-8 sm:px-10">
              <input
                type="text"
                value={title}
                onChange={(event) => handleTitleChange(event.target.value)}
                className="w-full bg-transparent text-2xl font-semibold text-foreground outline-none placeholder:text-muted-foreground sm:text-3xl"
                placeholder="Untitled Document"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 border-y border-border px-5 py-1.5 sm:px-8">
              <ToolbarButton
                title="Undo"
                onClick={() => editor.chain().focus().undo().run()}
                disabled={!editor.can().undo()}
              >
                <Undo2 className="h-4 w-4" />
              </ToolbarButton>
              <ToolbarButton
                title="Redo"
                onClick={() => editor.chain().focus().redo().run()}
                disabled={!editor.can().redo()}
              >
                <Redo2 className="h-4 w-4" />
              </ToolbarButton>

              <ToolbarDivider />

              <div className="relative" ref={blockMenuRef}>
                <button
                  onClick={() => toggleMenu("block")}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  {blockLabel}
                  <ChevronDown className="h-3 w-3" />
                </button>
                {openMenu === "block" && (
                  <div className="absolute left-0 top-full z-50 mt-1 w-40 rounded-lg border border-border bg-background p-1 shadow-lg">
                    <DropdownItem
                      icon={<Heading1 className="h-3.5 w-3.5" />}
                      label="Heading 1"
                      active={editor.isActive("heading", { level: 1 })}
                      onClick={() => {
                        editor.chain().focus().toggleHeading({ level: 1 }).run();
                        closeMenu();
                      }}
                    />
                    <DropdownItem
                      icon={<Heading2 className="h-3.5 w-3.5" />}
                      label="Heading 2"
                      active={editor.isActive("heading", { level: 2 })}
                      onClick={() => {
                        editor.chain().focus().toggleHeading({ level: 2 }).run();
                        closeMenu();
                      }}
                    />
                    <DropdownItem
                      icon={<Heading3 className="h-3.5 w-3.5" />}
                      label="Heading 3"
                      active={editor.isActive("heading", { level: 3 })}
                      onClick={() => {
                        editor.chain().focus().toggleHeading({ level: 3 }).run();
                        closeMenu();
                      }}
                    />
                    <DropdownItem
                      icon={<Quote className="h-3.5 w-3.5" />}
                      label="Quote"
                      active={editor.isActive("blockquote")}
                      onClick={() => {
                        editor.chain().focus().toggleBlockquote().run();
                        closeMenu();
                      }}
                    />
                    <DropdownItem
                      icon={<Code className="h-3.5 w-3.5" />}
                      label="Code block"
                      active={editor.isActive("codeBlock")}
                      onClick={() => {
                        editor.chain().focus().toggleCodeBlock().run();
                        closeMenu();
                      }}
                    />
                    <DropdownItem
                      icon={<List className="h-3.5 w-3.5" />}
                      label="Paragraph"
                      active={!editor.isActive("heading") && !editor.isActive("blockquote") && !editor.isActive("codeBlock")}
                      onClick={() => {
                        editor.chain().focus().setParagraph().run();
                        closeMenu();
                      }}
                    />
                  </div>
                )}
              </div>

              <ToolbarDivider />

              <ToolbarButton
                title="Bold"
                active={editor.isActive("bold")}
                onClick={() => editor.chain().focus().toggleBold().run()}
              >
                <Bold className="h-4 w-4" />
              </ToolbarButton>
              <ToolbarButton
                title="Italic"
                active={editor.isActive("italic")}
                onClick={() => editor.chain().focus().toggleItalic().run()}
              >
                <Italic className="h-4 w-4" />
              </ToolbarButton>
              <ToolbarButton
                title="Underline"
                active={editor.isActive("underline")}
                onClick={() => editor.chain().focus().toggleUnderline().run()}
              >
                <UnderlineIcon className="h-4 w-4" />
              </ToolbarButton>
              <ToolbarButton
                title="Strikethrough"
                active={editor.isActive("strike")}
                onClick={() => editor.chain().focus().toggleStrike().run()}
              >
                <Strikethrough className="h-4 w-4" />
              </ToolbarButton>
              <ToolbarButton
                title="Inline code"
                active={editor.isActive("code")}
                onClick={() => editor.chain().focus().toggleCode().run()}
              >
                <Code className="h-4 w-4" />
              </ToolbarButton>

              <ToolbarDivider />

              <div className="relative" ref={listMenuRef}>
                <button
                  onClick={() => toggleMenu("list")}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  {listLabel}
                  <ChevronDown className="h-3 w-3" />
                </button>
                {openMenu === "list" && (
                  <div className="absolute left-0 top-full z-50 mt-1 w-36 rounded-lg border border-border bg-background p-1 shadow-lg">
                    <DropdownItem
                      icon={<List className="h-3.5 w-3.5" />}
                      label="Bulleted"
                      active={editor.isActive("bulletList")}
                      onClick={() => {
                        editor.chain().focus().toggleBulletList().run();
                        closeMenu();
                      }}
                    />
                    <DropdownItem
                      icon={<ListOrdered className="h-3.5 w-3.5" />}
                      label="Numbered"
                      active={editor.isActive("orderedList")}
                      onClick={() => {
                        editor.chain().focus().toggleOrderedList().run();
                        closeMenu();
                      }}
                    />
                    <DropdownItem
                      icon={<ListChecks className="h-3.5 w-3.5" />}
                      label="Checklist"
                      active={editor.isActive("taskList")}
                      onClick={() => {
                        editor.chain().focus().toggleTaskList().run();
                        closeMenu();
                      }}
                    />
                  </div>
                )}
              </div>

              <div className="relative" ref={alignMenuRef}>
                <button
                  onClick={() => toggleMenu("align")}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  {alignLabel}
                  <ChevronDown className="h-3 w-3" />
                </button>
                {openMenu === "align" && (
                  <div className="absolute left-0 top-full z-50 mt-1 w-32 rounded-lg border border-border bg-background p-1 shadow-lg">
                    <DropdownItem
                      icon={<AlignLeft className="h-3.5 w-3.5" />}
                      label="Left"
                      active={editor.isActive({ textAlign: "left" })}
                      onClick={() => {
                        editor.chain().focus().setTextAlign("left").run();
                        closeMenu();
                      }}
                    />
                    <DropdownItem
                      icon={<AlignCenter className="h-3.5 w-3.5" />}
                      label="Center"
                      active={editor.isActive({ textAlign: "center" })}
                      onClick={() => {
                        editor.chain().focus().setTextAlign("center").run();
                        closeMenu();
                      }}
                    />
                    <DropdownItem
                      icon={<AlignRight className="h-3.5 w-3.5" />}
                      label="Right"
                      active={editor.isActive({ textAlign: "right" })}
                      onClick={() => {
                        editor.chain().focus().setTextAlign("right").run();
                        closeMenu();
                      }}
                    />
                    <DropdownItem
                      icon={<AlignJustify className="h-3.5 w-3.5" />}
                      label="Justify"
                      active={editor.isActive({ textAlign: "justify" })}
                      onClick={() => {
                        editor.chain().focus().setTextAlign("justify").run();
                        closeMenu();
                      }}
                    />
                  </div>
                )}
              </div>

              <div className="relative" ref={insertMenuRef}>
                <button
                  onClick={() => toggleMenu("insert")}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  Insert
                  <ChevronDown className="h-3 w-3" />
                </button>
                {openMenu === "insert" && (
                  <div className="absolute left-0 top-full z-50 mt-1 w-36 rounded-lg border border-border bg-background p-1 shadow-lg">
                    <DropdownItem
                      icon={<Link2 className="h-3.5 w-3.5" />}
                      label="Link"
                      active={editor.isActive("link")}
                      onClick={() => {
                        handleInsertLink();
                        closeMenu();
                      }}
                    />
                    <DropdownItem
                      icon={<Link2 className="h-3.5 w-3.5" />}
                      label="Remove link"
                      onClick={() => {
                        editor.chain().focus().extendMarkRange("link").unsetLink().run();
                        closeMenu();
                      }}
                    />
                    <DropdownItem
                      icon={<Quote className="h-3.5 w-3.5" />}
                      label="Block quote"
                      active={editor.isActive("blockquote")}
                      onClick={() => {
                        editor.chain().focus().toggleBlockquote().run();
                        closeMenu();
                      }}
                    />
                    <DropdownItem
                      icon={<Minus className="h-3.5 w-3.5" />}
                      label="Divider"
                      onClick={() => {
                        editor.chain().focus().setHorizontalRule().run();
                        closeMenu();
                      }}
                    />
                  </div>
                )}
              </div>

              <ToolbarDivider />

              <div className="relative" ref={fontSizeMenuRef}>
                <button
                  onClick={() => toggleMenu("fontSize")}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  {(editor.getAttributes("textStyle").fontSize as string) || `${fontSize}px`}
                  <ChevronDown className="h-3 w-3" />
                </button>
                {openMenu === "fontSize" && (
                  <div className="absolute left-0 top-full z-50 mt-1 w-24 rounded-lg border border-border bg-background p-1 shadow-lg">
                    {FONT_SIZES.map((size) => (
                      <DropdownItem
                        key={size}
                        label={`${size}px`}
                        active={(editor.getAttributes("textStyle").fontSize as string) === `${size}px`}
                        onClick={() => {
                          editor.chain().focus().setFontSize(`${size}px`).run();
                          setFontSize(size);
                          closeMenu();
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="relative" ref={lineHeightMenuRef}>
                <button
                  onClick={() => toggleMenu("lineHeight")}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  {(editor.getAttributes("textStyle").lineHeight as string) || `${lineHeight}`}x
                  <ChevronDown className="h-3 w-3" />
                </button>
                {openMenu === "lineHeight" && (
                  <div className="absolute left-0 top-full z-50 mt-1 w-24 rounded-lg border border-border bg-background p-1 shadow-lg">
                    {LINE_HEIGHTS.map((value) => (
                      <DropdownItem
                        key={value}
                        label={`${value}x`}
                        active={(editor.getAttributes("textStyle").lineHeight as string) === `${value}`}
                        onClick={() => {
                          editor.chain().focus().setLineHeight(`${value}`).run();
                          setLineHeight(value);
                          closeMenu();
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>

              <ToolbarDivider />

              <ToolbarButton
                title="Clear formatting"
                onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
              >
                <Eraser className="h-4 w-4" />
              </ToolbarButton>
            </div>

            {selectedText.length > 0 && (
              <WriterAIToolbar selectedText={selectedText} onApply={handleApplyAIResult} />
            )}

            <div className="px-8 py-6 sm:px-10">
              <EditorContent editor={editor} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ToolbarDivider() {
  return <div className="mx-1 h-5 w-px shrink-0 bg-border" />;
}

function ToolbarButton({
  title,
  onClick,
  active = false,
  disabled = false,
  children,
}: {
  title: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      disabled={disabled}
      className={cn(
        "rounded-md p-1.5 transition-colors",
        disabled
          ? "cursor-not-allowed text-muted-foreground/30"
          : active
            ? "bg-primary/10 text-primary"
            : "text-muted-foreground hover:bg-muted hover:text-foreground"
      )}
    >
      {children}
    </button>
  );
}

function DropdownItem({
  label,
  onClick,
  active = false,
  icon,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  icon?: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-left text-sm transition",
        active
          ? "bg-primary/10 font-medium text-primary"
          : "text-foreground hover:bg-muted"
      )}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

