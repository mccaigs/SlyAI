"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "convex/react";
import {
  ArrowLeft,
  Plus,
  Copy,
  Trash2,
  Play,
  Type,
  Square,
  Circle,
  Image as ImageIcon,
  Loader2,
  Check,
  AlertCircle,
  Sun,
  Moon,
  Move,
  ZoomIn,
  ZoomOut,
  Bold,
  Italic,
  AArrowUp,
  AArrowDown,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { cn } from "@/lib/utils";

/* ─── Types ─── */

interface SlideObject {
  id: string;
  type: "text" | "shape" | "image";
  x: number;
  y: number;
  width: number;
  height: number;
  content?: string;
  fontSize?: number;
  fontWeight?: string;
  textAlign?: string;
  color?: string;
  backgroundColor?: string;
  borderRadius?: number;
  shapeType?: "rectangle" | "circle" | "rounded";
  src?: string;
}

interface Slide {
  id: string;
  objects: SlideObject[];
  background: string;
  layout: string;
}

interface PresentationData {
  slides: Slide[];
  activeSlideId: string;
}

type SaveStatus = "idle" | "saving" | "saved" | "error";

interface PresentationsEditorProps {
  presentationId: Id<"presentations">;
  initialTitle: string;
  initialData: string;
  initialTheme?: string;
}

/* ─── Constants ─── */

const CANVAS_WIDTH = 960;
const CANVAS_HEIGHT = 540;

const SLIDE_LAYOUTS: { id: string; label: string; objects: SlideObject[] }[] = [
  {
    id: "title",
    label: "Title Slide",
    objects: [
      { id: "t1", type: "text", x: 80, y: 160, width: 800, height: 80, content: "Title", fontSize: 44, fontWeight: "bold", textAlign: "center", color: "#ffffff" },
      { id: "t2", type: "text", x: 160, y: 280, width: 640, height: 48, content: "Subtitle", fontSize: 24, fontWeight: "normal", textAlign: "center", color: "#a1a1aa" },
    ],
  },
  {
    id: "title-content",
    label: "Title + Content",
    objects: [
      { id: "t1", type: "text", x: 60, y: 40, width: 840, height: 60, content: "Title", fontSize: 36, fontWeight: "bold", textAlign: "left", color: "#ffffff" },
      { id: "t2", type: "text", x: 60, y: 120, width: 840, height: 360, content: "Content goes here…", fontSize: 20, fontWeight: "normal", textAlign: "left", color: "#d4d4d8" },
    ],
  },
  {
    id: "blank",
    label: "Blank",
    objects: [],
  },
];

/* ─── Helpers ─── */

function generateId() {
  return `obj-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function generateSlideId() {
  return `slide-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/\n/g, "<br>");
}

/* ─── Main Component ─── */

export function PresentationsEditor({
  presentationId,
  initialTitle,
  initialData,
  initialTheme = "dark",
}: PresentationsEditorProps) {
  const router = useRouter();
  const updateData = useMutation(api.presentations.updateData);
  const updateTitle = useMutation(api.presentations.updateTitle);
  const updateTheme = useMutation(api.presentations.updateTheme);

  const [title, setTitle] = useState(initialTitle);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [theme, setTheme] = useState<"dark" | "light">(initialTheme === "light" ? "light" : "dark");
  const [imageUrlInput, setImageUrlInput] = useState<string | null>(null);
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const [editingObjectId, setEditingObjectId] = useState<string | null>(null);
  const [dragging, setDragging] = useState<{ id: string; startX: number; startY: number; objX: number; objY: number } | null>(null);
  const [resizing, setResizing] = useState<{
    id: string;
    handle: "se" | "s" | "e";
    startX: number;
    startY: number;
    objW: number;
    objH: number;
  } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [hoveredObjectId, setHoveredObjectId] = useState<string | null>(null);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const titleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const lastSavedDataRef = useRef(initialData);

  const [presentationData, setPresentationData] = useState<PresentationData>(() => {
    try {
      return JSON.parse(initialData);
    } catch {
      return {
        slides: [{
          id: "slide-1",
          objects: SLIDE_LAYOUTS[0].objects.map((o) => ({ ...o, id: generateId() })),
          background: theme === "dark" ? "#18181b" : "#ffffff",
          layout: "title",
        }],
        activeSlideId: "slide-1",
      };
    }
  });

  const activeSlide = presentationData.slides.find((s) => s.id === presentationData.activeSlideId) || presentationData.slides[0];
  const activeSlideIndex = presentationData.slides.findIndex((s) => s.id === presentationData.activeSlideId);

  // Autosave
  const triggerSave = useCallback(
    (data: PresentationData) => {
      const json = JSON.stringify(data);
      if (json === lastSavedDataRef.current) return;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(async () => {
        setSaveStatus("saving");
        try {
          await updateData({ presentationId, data: json });
          lastSavedDataRef.current = json;
          setSaveStatus("saved");
          setTimeout(() => setSaveStatus("idle"), 2000);
        } catch (err) {
          console.error("Autosave failed:", err);
          setSaveStatus("error");
        }
      }, 1500);
    },
    [presentationId, updateData]
  );

  const handleTitleChange = useCallback(
    (newTitle: string) => {
      setTitle(newTitle);
      if (titleTimerRef.current) clearTimeout(titleTimerRef.current);
      titleTimerRef.current = setTimeout(async () => {
        try {
          await updateTitle({ presentationId, title: newTitle || "Untitled Presentation" });
        } catch (err) {
          console.error("Title save failed:", err);
        }
      }, 1000);
    },
    [presentationId, updateTitle]
  );

  const updateSlide = useCallback(
    (updater: (slide: Slide) => Slide) => {
      setPresentationData((prev) => {
        const newSlides = prev.slides.map((s) =>
          s.id === prev.activeSlideId ? updater(s) : s
        );
        const newData = { ...prev, slides: newSlides };
        triggerSave(newData);
        return newData;
      });
    },
    [triggerSave]
  );

  // Slide management
  const addSlide = useCallback(
    (layoutId = "blank") => {
      const layout = SLIDE_LAYOUTS.find((l) => l.id === layoutId) || SLIDE_LAYOUTS[2];
      const newSlide: Slide = {
        id: generateSlideId(),
        objects: layout.objects.map((o) => ({ ...o, id: generateId() })),
        background: theme === "dark" ? "#18181b" : "#ffffff",
        layout: layoutId,
      };
      setPresentationData((prev) => {
        const idx = prev.slides.findIndex((s) => s.id === prev.activeSlideId);
        const newSlides = [...prev.slides];
        newSlides.splice(idx + 1, 0, newSlide);
        const newData = { slides: newSlides, activeSlideId: newSlide.id };
        triggerSave(newData);
        return newData;
      });
      setSelectedObjectId(null);
    },
    [theme, triggerSave]
  );

  const duplicateSlide = useCallback(() => {
    const newSlide: Slide = {
      ...JSON.parse(JSON.stringify(activeSlide)),
      id: generateSlideId(),
    };
    newSlide.objects = newSlide.objects.map((o: SlideObject) => ({ ...o, id: generateId() }));
    setPresentationData((prev) => {
      const idx = prev.slides.findIndex((s) => s.id === prev.activeSlideId);
      const newSlides = [...prev.slides];
      newSlides.splice(idx + 1, 0, newSlide);
      const newData = { slides: newSlides, activeSlideId: newSlide.id };
      triggerSave(newData);
      return newData;
    });
  }, [activeSlide, triggerSave]);

  const deleteSlide = useCallback(
    (slideId: string) => {
      if (presentationData.slides.length <= 1) return;
      setPresentationData((prev) => {
        const newSlides = prev.slides.filter((s) => s.id !== slideId);
        const newActive = slideId === prev.activeSlideId ? newSlides[0].id : prev.activeSlideId;
        const newData = { slides: newSlides, activeSlideId: newActive };
        triggerSave(newData);
        return newData;
      });
      setSelectedObjectId(null);
    },
    [presentationData.slides.length, triggerSave]
  );

  const switchSlide = useCallback((slideId: string) => {
    setPresentationData((prev) => ({ ...prev, activeSlideId: slideId }));
    setSelectedObjectId(null);
    setEditingObjectId(null);
  }, []);

  // Object management
  const addTextBox = useCallback(() => {
    const obj: SlideObject = {
      id: generateId(),
      type: "text",
      x: 100,
      y: 200,
      width: 300,
      height: 60,
      content: "Text",
      fontSize: 20,
      fontWeight: "normal",
      textAlign: "left",
      color: theme === "dark" ? "#ffffff" : "#18181b",
    };
    updateSlide((slide) => ({ ...slide, objects: [...slide.objects, obj] }));
    setSelectedObjectId(obj.id);
  }, [theme, updateSlide]);

  const addShape = useCallback(
    (shapeType: "rectangle" | "circle" | "rounded") => {
      const obj: SlideObject = {
        id: generateId(),
        type: "shape",
        x: 200,
        y: 150,
        width: 200,
        height: 150,
        backgroundColor: theme === "dark" ? "#3f3f46" : "#e4e4e7",
        borderRadius: shapeType === "circle" ? 9999 : shapeType === "rounded" ? 16 : 0,
        shapeType,
      };
      updateSlide((slide) => ({ ...slide, objects: [...slide.objects, obj] }));
      setSelectedObjectId(obj.id);
    },
    [theme, updateSlide]
  );

  const addImage = useCallback(() => {
    setImageUrlInput("");
  }, []);

  const confirmImageUrl = useCallback(() => {
    if (!imageUrlInput) return;
    const obj: SlideObject = {
      id: generateId(),
      type: "image",
      x: 200,
      y: 100,
      width: 400,
      height: 300,
      src: imageUrlInput,
    };
    updateSlide((slide) => ({ ...slide, objects: [...slide.objects, obj] }));
    setSelectedObjectId(obj.id);
    setImageUrlInput(null);
  }, [imageUrlInput, updateSlide]);

  const deleteObject = useCallback(() => {
    if (!selectedObjectId) return;
    updateSlide((slide) => ({
      ...slide,
      objects: slide.objects.filter((o) => o.id !== selectedObjectId),
    }));
    setSelectedObjectId(null);
  }, [selectedObjectId, updateSlide]);

  const updateObject = useCallback(
    (objectId: string, updates: Partial<SlideObject>) => {
      updateSlide((slide) => ({
        ...slide,
        objects: slide.objects.map((o) => (o.id === objectId ? { ...o, ...updates } : o)),
      }));
    },
    [updateSlide]
  );

  // Drag handling
  const handleMouseDown = useCallback(
    (e: React.MouseEvent, objectId: string) => {
      e.stopPropagation();
      setSelectedObjectId(objectId);
      const obj = activeSlide.objects.find((o) => o.id === objectId);
      if (!obj) return;
      setDragging({
        id: objectId,
        startX: e.clientX,
        startY: e.clientY,
        objX: obj.x,
        objY: obj.y,
      });
    },
    [activeSlide]
  );

  useEffect(() => {
    if (!dragging) return;
    const handleMouseMove = (e: MouseEvent) => {
      const dx = (e.clientX - dragging.startX) / zoom;
      const dy = (e.clientY - dragging.startY) / zoom;
      updateObject(dragging.id, {
        x: Math.max(0, dragging.objX + dx),
        y: Math.max(0, dragging.objY + dy),
      });
    };
    const handleMouseUp = () => setDragging(null);
    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };
  }, [dragging, updateObject, zoom]);

  // Resize handling
  const handleResizeStart = useCallback(
    (e: React.MouseEvent, objectId: string, handle: "se" | "s" | "e") => {
      e.stopPropagation();
      e.preventDefault();
      const obj = activeSlide.objects.find((o) => o.id === objectId);
      if (!obj) return;
      setResizing({ id: objectId, handle, startX: e.clientX, startY: e.clientY, objW: obj.width, objH: obj.height });
    },
    [activeSlide]
  );

  useEffect(() => {
    if (!resizing) return;
    const handleMouseMove = (e: MouseEvent) => {
      const dx = (e.clientX - resizing.startX) / zoom;
      const dy = (e.clientY - resizing.startY) / zoom;
      const updates: Partial<SlideObject> = {};
      if (resizing.handle === "se" || resizing.handle === "e") {
        updates.width = Math.max(80, resizing.objW + dx);
      }
      if (resizing.handle === "se" || resizing.handle === "s") {
        updates.height = Math.max(24, resizing.objH + dy);
      }
      updateObject(resizing.id, updates);
    };
    const handleMouseUp = () => setResizing(null);
    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };
  }, [resizing, updateObject, zoom]);

  // Theme toggle
  const toggleTheme = useCallback(() => {
    const newTheme = theme === "dark" ? "light" : "dark";
    setTheme(newTheme);
    void updateTheme({ presentationId, theme: newTheme }).catch((err) => {
      console.error("Theme save failed:", err);
    });
    // Update all slide backgrounds
    setPresentationData((prev) => {
      const newSlides = prev.slides.map((s) => ({
        ...s,
        background: newTheme === "dark" ? "#18181b" : "#ffffff",
        objects: s.objects.map((o) => {
          if (o.type === "text") {
            return { ...o, color: newTheme === "dark" ? "#ffffff" : "#18181b" };
          }
          if (o.type === "shape") {
            return { ...o, backgroundColor: newTheme === "dark" ? "#3f3f46" : "#e4e4e7" };
          }
          return o;
        }),
      }));
      const newData = { ...prev, slides: newSlides };
      triggerSave(newData);
      return newData;
    });
  }, [presentationId, theme, triggerSave, updateTheme]);

  // Zoom controls
  const zoomIn = useCallback(() => setZoom((z) => Math.min(z + 0.25, 3)), []);
  const zoomOut = useCallback(() => setZoom((z) => Math.max(z - 0.25, 0.25)), []);
  const zoomReset = useCallback(() => setZoom(1), []);

  // Text formatting (applies execCommand to the contentEditable selection)
  const applyBold = useCallback(() => {
    document.execCommand("bold");
  }, []);

  const applyItalic = useCallback(() => {
    document.execCommand("italic");
  }, []);

  const applyFontSizeUp = useCallback(() => {
    if (!selectedObjectId) return;
    const obj = activeSlide.objects.find((o) => o.id === selectedObjectId);
    if (obj?.type === "text") {
      updateObject(selectedObjectId, { fontSize: (obj.fontSize || 20) + 2 });
    }
  }, [selectedObjectId, activeSlide, updateObject]);

  const applyFontSizeDown = useCallback(() => {
    if (!selectedObjectId) return;
    const obj = activeSlide.objects.find((o) => o.id === selectedObjectId);
    if (obj?.type === "text") {
      updateObject(selectedObjectId, { fontSize: Math.max(8, (obj.fontSize || 20) - 2) });
    }
  }, [selectedObjectId, activeSlide, updateObject]);

  // Keyboard shortcuts
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;

      // When editing text, only intercept formatting shortcuts — let everything else through
      if (editingObjectId) {
        if (mod && e.key === "b") { e.preventDefault(); applyBold(); return; }
        if (mod && e.key === "i") { e.preventDefault(); applyItalic(); return; }
        if (mod && (e.key === "=" || e.key === "+")) { e.preventDefault(); applyFontSizeUp(); return; }
        if (mod && e.key === "-") { e.preventDefault(); applyFontSizeDown(); return; }
        return; // don't intercept normal typing
      }

      // Delete selected object
      if ((e.key === "Delete" || e.key === "Backspace") && selectedObjectId) {
        e.preventDefault();
        deleteObject();
        return;
      }

      // Deselect
      if (e.key === "Escape") {
        e.preventDefault();
        setSelectedObjectId(null);
        setEditingObjectId(null);
        return;
      }

      // Formatting shortcuts (when selected but not editing)
      if (mod && e.key === "b" && selectedObjectId) { e.preventDefault(); applyBold(); return; }
      if (mod && e.key === "i" && selectedObjectId) { e.preventDefault(); applyItalic(); return; }
      if (mod && (e.key === "=" || e.key === "+") && selectedObjectId) { e.preventDefault(); applyFontSizeUp(); return; }
      if (mod && e.key === "-" && selectedObjectId) { e.preventDefault(); applyFontSizeDown(); return; }

      // Zoom reset
      if (mod && e.key === "0") { e.preventDefault(); zoomReset(); return; }
    },
    [selectedObjectId, editingObjectId, deleteObject, applyBold, applyItalic, applyFontSizeUp, applyFontSizeDown, zoomReset]
  );

  // Present mode
  const handlePresent = useCallback(() => {
    const html = presentationData.slides
      .map(
        (slide) => `
      <div class="slide" style="width:100vw;height:100vh;position:relative;background:${slide.background};overflow:hidden;">
        ${slide.objects
          .map((obj) => {
            if (obj.type === "text") {
              return `<div style="position:absolute;left:${(obj.x / CANVAS_WIDTH) * 100}%;top:${(obj.y / CANVAS_HEIGHT) * 100}%;width:${(obj.width / CANVAS_WIDTH) * 100}%;font-size:${(obj.fontSize || 20) * 2}px;font-weight:${obj.fontWeight || "normal"};text-align:${obj.textAlign || "left"};color:${obj.color || "#fff"};line-height:1.3;">${escapeHtml(obj.content || "")}</div>`;
            }
            if (obj.type === "shape") {
              return `<div style="position:absolute;left:${(obj.x / CANVAS_WIDTH) * 100}%;top:${(obj.y / CANVAS_HEIGHT) * 100}%;width:${(obj.width / CANVAS_WIDTH) * 100}%;height:${(obj.height / CANVAS_HEIGHT) * 100}%;background:${obj.backgroundColor || "#666"};border-radius:${obj.borderRadius || 0}px;"></div>`;
            }
            if (obj.type === "image" && obj.src) {
              return `<img src="${obj.src}" style="position:absolute;left:${(obj.x / CANVAS_WIDTH) * 100}%;top:${(obj.y / CANVAS_HEIGHT) * 100}%;width:${(obj.width / CANVAS_WIDTH) * 100}%;height:${(obj.height / CANVAS_HEIGHT) * 100}%;object-fit:cover;" />`;
            }
            return "";
          })
          .join("")}
      </div>`
      )
      .join("");

    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(`<!DOCTYPE html><html><head><style>
      *{margin:0;padding:0;box-sizing:border-box;}
      body{overflow:hidden;background:#000;}
      .slide{display:none;}
      .slide.active{display:block;}
    </style></head><body>
      ${html}
      <script>
        let current=0;
        const slides=document.querySelectorAll('.slide');
        slides[0].classList.add('active');
        document.addEventListener('keydown',e=>{
          if(e.key==='ArrowRight'||e.key===' '){slides[current].classList.remove('active');current=Math.min(current+1,slides.length-1);slides[current].classList.add('active');}
          if(e.key==='ArrowLeft'){slides[current].classList.remove('active');current=Math.max(current-1,0);slides[current].classList.add('active');}
          if(e.key==='Escape')window.close();
        });
        document.addEventListener('click',()=>{slides[current].classList.remove('active');current=Math.min(current+1,slides.length-1);slides[current].classList.add('active');});
      </script>
    </body></html>`);
    win.document.close();
  }, [presentationData]);

  return (
    <div className="flex flex-1 flex-col overflow-hidden" onKeyDown={handleKeyDown} tabIndex={0}>
      {/* Image URL dialog */}
      {imageUrlInput !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-96 rounded-xl border border-border bg-background p-4 shadow-xl">
            <h3 className="text-sm font-semibold text-foreground mb-1">Insert image</h3>
            <p className="text-xs text-muted-foreground mb-3">Paste a public image URL (JPG, PNG, GIF, WebP)</p>
            <input
              type="url"
              value={imageUrlInput}
              onChange={(e) => setImageUrlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") confirmImageUrl();
                if (e.key === "Escape") setImageUrlInput(null);
              }}
              placeholder="https://example.com/image.jpg"
              className="w-full rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
              autoFocus
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                onClick={() => setImageUrlInput(null)}
                className="rounded-lg px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground hover:bg-muted transition"
              >
                Cancel
              </button>
              <button
                onClick={confirmImageUrl}
                disabled={!imageUrlInput}
                className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition"
              >
                Insert
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top navigation bar */}
      <div className="flex items-center justify-between border-b border-border px-4 py-2 shrink-0">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            onClick={() => router.push("/presentations")}
            className="shrink-0 rounded-lg p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted transition"
            title="Back to presentations"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <input
            type="text"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            className="flex-1 min-w-0 bg-transparent text-lg font-semibold text-foreground outline-none placeholder:text-muted-foreground"
            placeholder="Untitled Presentation"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            {saveStatus === "saving" && (<><Loader2 className="h-3 w-3 animate-spin" />Saving…</>)}
            {saveStatus === "saved" && (<><Check className="h-3 w-3 text-green-500" />Saved</>)}
            {saveStatus === "error" && (<><AlertCircle className="h-3 w-3 text-destructive" />Save failed</>)}
          </span>

          <button
            onClick={handlePresent}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition"
          >
            <Play className="h-3.5 w-3.5" />
            Present
          </button>

        </div>
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-1 border-b border-border px-4 py-1.5 shrink-0 overflow-x-auto">
        {/* Insert tools */}
        <button onClick={addTextBox} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition" title="Add text box">
          <Type className="h-3.5 w-3.5" />
          Text
        </button>
        <button onClick={() => addShape("rectangle")} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition" title="Add rectangle">
          <Square className="h-3.5 w-3.5" />
          Rect
        </button>
        <button onClick={() => addShape("circle")} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition" title="Add circle">
          <Circle className="h-3.5 w-3.5" />
          Circle
        </button>
        <button onClick={addImage} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition" title="Add image">
          <ImageIcon className="h-3.5 w-3.5" />
          Image
        </button>

        <div className="mx-1 h-5 w-px bg-border" />

        {/* Layout presets */}
        {SLIDE_LAYOUTS.map((layout) => (
          <button
            key={layout.id}
            onClick={() => addSlide(layout.id)}
            className="rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition"
            title={`Add ${layout.label}`}
          >
            + {layout.label}
          </button>
        ))}

        <div className="mx-1 h-5 w-px bg-border" />

        {/* Theme */}
        <button
          onClick={toggleTheme}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition"
          title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
        >
          {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          {theme === "dark" ? "Light" : "Dark"}
        </button>

        <div className="mx-1 h-5 w-px bg-border" />

        {/* Slide actions */}
        <button onClick={duplicateSlide} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition" title="Duplicate slide">
          <Copy className="h-3.5 w-3.5" />
        </button>
        {presentationData.slides.length > 1 && (
          <button
            onClick={() => deleteSlide(presentationData.activeSlideId)}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition"
            title="Delete slide"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}

        {selectedObjectId && (
          <>
            <div className="mx-1 h-5 w-px bg-border" />
            <button
              onClick={deleteObject}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-destructive hover:bg-destructive/10 transition"
              title="Delete selected object"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete object
            </button>
          </>
        )}

        {/* Text formatting (visible when a text object is selected) */}
        {selectedObjectId && activeSlide.objects.find((o) => o.id === selectedObjectId)?.type === "text" && (
          <>
            <div className="mx-1 h-5 w-px bg-border" />
            <button
              onMouseDown={(e) => { e.preventDefault(); applyBold(); }}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition"
              title="Bold (selection)"
            >
              <Bold className="h-3.5 w-3.5" />
            </button>
            <button
              onMouseDown={(e) => { e.preventDefault(); applyItalic(); }}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition"
              title="Italic (selection)"
            >
              <Italic className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={applyFontSizeUp}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition"
              title="Increase font size"
            >
              <AArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={applyFontSizeDown}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition"
              title="Decrease font size"
            >
              <AArrowDown className="h-3.5 w-3.5" />
            </button>
          </>
        )}

        {/* Zoom controls */}
        <div className="mx-1 h-5 w-px bg-border ml-auto" />
        <button onClick={zoomOut} className="inline-flex items-center rounded-md px-1.5 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition" title="Zoom out">
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <button onClick={zoomReset} className="inline-flex items-center rounded-md px-1.5 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition tabular-nums min-w-[3rem] justify-center" title="Reset zoom">
          {Math.round(zoom * 100)}%
        </button>
        <button onClick={zoomIn} className="inline-flex items-center rounded-md px-1.5 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition" title="Zoom in">
          <ZoomIn className="h-3.5 w-3.5" />
        </button>

        <span className="ml-2 text-xs text-muted-foreground tabular-nums">
          Slide {activeSlideIndex + 1} of {presentationData.slides.length}
        </span>
      </div>

      {/* Main workspace */}
      <div className="flex flex-1 overflow-hidden">
        {/* Slide thumbnails */}
        <div className="w-48 shrink-0 border-r border-border overflow-y-auto p-2 space-y-2 bg-muted/20">
          {presentationData.slides.map((slide, idx) => (
            <button
              key={slide.id}
              onClick={() => switchSlide(slide.id)}
              className={cn(
                "w-full rounded-lg border-2 overflow-hidden transition",
                slide.id === presentationData.activeSlideId
                  ? "border-primary shadow-md"
                  : "border-border hover:border-primary/40"
              )}
            >
              <div
                className="relative w-full"
                style={{
                  aspectRatio: "16/9",
                  background: slide.background,
                }}
              >
                {/* Mini preview of objects */}
                {slide.objects.map((obj) => (
                  <div
                    key={obj.id}
                    className="absolute overflow-hidden"
                    style={{
                      left: `${(obj.x / CANVAS_WIDTH) * 100}%`,
                      top: `${(obj.y / CANVAS_HEIGHT) * 100}%`,
                      width: `${(obj.width / CANVAS_WIDTH) * 100}%`,
                      height: `${(obj.height / CANVAS_HEIGHT) * 100}%`,
                    }}
                  >
                    {obj.type === "text" && (
                      <span
                        className="block truncate"
                        style={{
                          fontSize: `${(obj.fontSize || 20) * 0.15}px`,
                          fontWeight: obj.fontWeight || "normal",
                          color: obj.color || "#fff",
                          textAlign: (obj.textAlign as React.CSSProperties["textAlign"]) || "left",
                          lineHeight: 1.2,
                        }}
                      >
                        {obj.content}
                      </span>
                    )}
                    {obj.type === "shape" && (
                      <div
                        className="w-full h-full"
                        style={{
                          backgroundColor: obj.backgroundColor || "#666",
                          borderRadius: obj.borderRadius || 0,
                        }}
                      />
                    )}
                  </div>
                ))}
                <span className="absolute bottom-0.5 right-1 text-[8px] text-white/50">
                  {idx + 1}
                </span>
              </div>
            </button>
          ))}
          <button
            onClick={() => addSlide("blank")}
            className="w-full flex items-center justify-center gap-1 rounded-lg border-2 border-dashed border-border p-3 text-xs text-muted-foreground hover:text-foreground hover:border-primary/40 transition"
          >
            <Plus className="h-3.5 w-3.5" />
            Add slide
          </button>
        </div>

        {/* Slide canvas — scrollable zoom container */}
        <div className="flex-1 overflow-auto p-6 bg-muted/10">
          <div
            style={{
              width: CANVAS_WIDTH * zoom,
              height: CANVAS_HEIGHT * zoom,
              margin: "0 auto",
              minWidth: "fit-content",
            }}
          >
            <div
              ref={canvasRef}
              className="relative shadow-2xl rounded-lg"
              style={{
                width: CANVAS_WIDTH,
                height: CANVAS_HEIGHT,
                background: activeSlide.background,
                transform: `scale(${zoom})`,
                transformOrigin: "top left",
              }}
              onClick={() => { setSelectedObjectId(null); setEditingObjectId(null); }}
            >
              {activeSlide.objects.map((obj) => {
                const isSelected = selectedObjectId === obj.id;
                const isEditing = editingObjectId === obj.id;
                const isHovered = hoveredObjectId === obj.id;

                return (
                  <div
                    key={obj.id}
                    className={cn(
                      "absolute group",
                      isEditing ? "cursor-text" : "cursor-move",
                      isSelected
                        ? "ring-2 ring-primary ring-offset-1 ring-offset-transparent"
                        : isHovered && !editingObjectId && "ring-1 ring-primary/30"
                    )}
                    style={{
                      left: obj.x,
                      top: obj.y,
                      width: obj.width,
                      height: obj.height,
                    }}
                    onClick={(e) => { e.stopPropagation(); setSelectedObjectId(obj.id); }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (obj.type === "text") {
                        setEditingObjectId(obj.id);
                      }
                    }}
                    onMouseDown={(e) => {
                      if (isEditing) {
                        e.stopPropagation();
                        return;
                      }
                      handleMouseDown(e, obj.id);
                    }}
                    onMouseEnter={() => setHoveredObjectId(obj.id)}
                    onMouseLeave={() => setHoveredObjectId(null)}
                  >
                    {obj.type === "text" && (
                      <div
                        contentEditable={isEditing}
                        suppressContentEditableWarning
                        className={cn(
                          "w-full h-full outline-none p-1",
                          isEditing && "ring-1 ring-primary/40 bg-black/5"
                        )}
                        style={{
                          fontSize: obj.fontSize || 20,
                          fontWeight: obj.fontWeight || "normal",
                          textAlign: (obj.textAlign as React.CSSProperties["textAlign"]) || "left",
                          color: obj.color || "#fff",
                          lineHeight: 1.3,
                          whiteSpace: "pre-wrap",
                          wordBreak: "break-word",
                          cursor: isEditing ? "text" : "move",
                          minHeight: "1em",
                        }}
                        onBlur={(e) => {
                          const html = e.currentTarget.innerHTML;
                          if (html !== (obj.content || "")) {
                            updateObject(obj.id, { content: html });
                          }
                          setEditingObjectId(null);
                        }}
                        onClick={(e) => {
                          if (isEditing) e.stopPropagation();
                        }}
                        onMouseDown={(e) => {
                          if (isEditing) e.stopPropagation();
                        }}
                        onKeyDown={(e) => {
                          if (isEditing) e.stopPropagation();
                        }}
                        dangerouslySetInnerHTML={{ __html: obj.content || "" }}
                        ref={(el) => {
                          if (isEditing && el && document.activeElement !== el) {
                            el.focus();
                            const range = document.createRange();
                            range.selectNodeContents(el);
                            range.collapse(false);
                            const sel = window.getSelection();
                            sel?.removeAllRanges();
                            sel?.addRange(range);
                          }
                        }}
                      />
                    )}
                    {obj.type === "shape" && (
                      <div
                        className="w-full h-full"
                        style={{
                          backgroundColor: obj.backgroundColor || "#666",
                          borderRadius: obj.borderRadius || 0,
                        }}
                      />
                    )}
                    {obj.type === "image" && obj.src && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={obj.src}
                        alt=""
                        className="w-full h-full object-cover"
                        draggable={false}
                      />
                    )}
                    {/* Move icon + "Double-click to edit" hint */}
                    {isSelected && !isEditing && (
                      <div className="absolute -top-6 left-0 flex items-center gap-1.5 pointer-events-none">
                        <Move className="h-3 w-3 text-primary" />
                        {obj.type === "text" && (
                          <span className="text-[10px] text-primary/70 whitespace-nowrap">
                            Double-click to edit
                          </span>
                        )}
                      </div>
                    )}
                    {/* Resize handles — visible when selected, hidden while editing */}
                    {isSelected && !isEditing && (
                      <>
                        {/* Bottom-right corner */}
                        <div
                          className="absolute -bottom-1.5 -right-1.5 w-3 h-3 bg-primary border-2 border-background rounded-sm cursor-nwse-resize z-10"
                          onMouseDown={(e) => handleResizeStart(e, obj.id, "se")}
                        />
                        {/* Right edge */}
                        <div
                          className="absolute top-1/2 -right-1 w-2 h-5 -translate-y-1/2 bg-primary/80 border border-background rounded-sm cursor-ew-resize z-10"
                          onMouseDown={(e) => handleResizeStart(e, obj.id, "e")}
                        />
                        {/* Bottom edge */}
                        <div
                          className="absolute -bottom-1 left-1/2 w-5 h-2 -translate-x-1/2 bg-primary/80 border border-background rounded-sm cursor-ns-resize z-10"
                          onMouseDown={(e) => handleResizeStart(e, obj.id, "s")}
                        />
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
