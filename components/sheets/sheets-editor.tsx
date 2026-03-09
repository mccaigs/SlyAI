"use client";

/**
 * StudentlyAI Sheets — Complete Spreadsheet Editor v2
 *
 * A fully functional spreadsheet editor with:
 * - Real formula engine with dependency tracking
 * - Full toolbar (File, Edit, Insert, Format, Data, AI)
 * - Multiple sheets with tabs
 * - Range selection (single, multi, drag)
 * - Keyboard navigation (arrows, tab, enter)
 * - Copy / paste / cut
 * - Undo / redo
 * - Column resize
 * - Row resize
 * - Autofill drag handle
 * - Formula bar
 * - Autosave to Convex
 * - AI panel integration
 * - Dark mode compatible
 *
 * Architecture:
 * - Formula evaluation: lib/sheets/formula-engine.ts
 * - Undo/redo: lib/sheets/history-manager.ts
 * - Clipboard: lib/sheets/clipboard.ts
 * - Toolbar: components/sheets/sheets-toolbar.tsx
 * - Tabs: components/sheets/sheet-tabs.tsx
 * - AI: components/sheets/ai-panel.tsx
 */

import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "convex/react";
import {
  ArrowLeft,
  Loader2,
  Check,
  AlertCircle,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { cn } from "@/lib/utils";

import {
  type CellData,
  type SheetData,
  type SpreadsheetData,
  colToLabel,
  cellKey,
  parseCellRef,
  recalculateSheet,
  formatCellValue,
} from "@/lib/sheets/formula-engine";

import {
  createHistoryManager,
  type HistoryManager,
} from "@/lib/sheets/history-manager";

import {
  buildClipboardPayload,
  applyClipboardPayload,
  setClipboard,
  getClipboard,
  clearClipboard,
  cellsToTSV,
  parseExternalPaste,
} from "@/lib/sheets/clipboard";

import { SheetsToolbar } from "./sheets-toolbar";
import { SheetTabs } from "./sheet-tabs";
import { AiPanel } from "./ai-panel";

/* ─── Constants ─── */

const DEFAULT_COL_WIDTH = 120;
const DEFAULT_ROW_HEIGHT = 24;
const INITIAL_ROWS = 100;
const INITIAL_COLS = 26;
const MIN_COL_WIDTH = 40;
const MIN_ROW_HEIGHT = 18;
const INITIAL_VISIBLE_COLUMNS = 11; // A–K visible on initial load
const ROW_HEADER_WIDTH = 48; // width of the row-number column (w-12 = 48px)

/* ─── Zoom ─── */

const ZOOM_LEVELS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;
type SheetZoom = (typeof ZOOM_LEVELS)[number];
const DEFAULT_ZOOM: SheetZoom = 1;

function getPersistedZoom(spreadsheetId: string): SheetZoom {
  try {
    const stored = localStorage.getItem(`sheets-zoom-${spreadsheetId}`);
    if (stored) {
      const parsed = Number(stored);
      if (ZOOM_LEVELS.includes(parsed as SheetZoom)) return parsed as SheetZoom;
    }
  } catch { /* SSR / privacy mode */ }
  return DEFAULT_ZOOM;
}

function persistZoom(spreadsheetId: string, zoom: SheetZoom) {
  try {
    localStorage.setItem(`sheets-zoom-${spreadsheetId}`, String(zoom));
  } catch { /* silent */ }
}

type SaveStatus = "idle" | "saving" | "saved" | "error";

interface SheetsEditorProps {
  spreadsheetId: Id<"spreadsheets">;
  initialTitle: string;
  initialData: string;
}

/* ─── Default Data Helpers ─── */

function parseInitialData(data: string): SpreadsheetData {
  try {
    const parsed = JSON.parse(data);
    // Migrate cells: ensure rawValue is set
    for (const sheet of parsed.sheets) {
      for (const [key, cell] of Object.entries(sheet.cells)) {
        const c = cell as CellData;
        if (!c.rawValue) {
          (c as CellData).rawValue = c.formula || c.value || "";
        }
      }
    }
    return parsed;
  } catch {
    return {
      sheets: [{
        id: "sheet-1",
        name: "Sheet 1",
        cells: {},
        columnWidths: {},
        rowHeights: {},
      }],
      activeSheetId: "sheet-1",
    };
  }
}

/* ─── Main Component ─── */

export function SheetsEditor({ spreadsheetId, initialTitle, initialData }: SheetsEditorProps) {
  const router = useRouter();
  const updateData = useMutation(api.spreadsheets.updateData);
  const updateTitle = useMutation(api.spreadsheets.updateTitle);

  // ── Core State ──
  const [title, setTitle] = useState(initialTitle);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [spreadsheetData, setSpreadsheetData] = useState<SpreadsheetData>(
    () => parseInitialData(initialData)
  );

  // ── Selection State ──
  const [selectedCell, setSelectedCell] = useState<string | null>(null);
  const [selectionEnd, setSelectionEnd] = useState<string | null>(null);
  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  // ── Resize State ──
  const [resizingCol, setResizingCol] = useState<{ col: number; startX: number; startWidth: number } | null>(null);
  const [resizingRow, setResizingRow] = useState<{ row: number; startY: number; startHeight: number } | null>(null);

  // ── AI Panel State ──
  const [aiPanel, setAiPanel] = useState<{ open: boolean; action: string }>({ open: false, action: "" });

  // ── Zoom State ──
  const [zoom, setZoomState] = useState<SheetZoom>(() => getPersistedZoom(spreadsheetId));

  const setZoom = useCallback((z: SheetZoom) => {
    setZoomState(z);
    persistZoom(spreadsheetId, z);
  }, [spreadsheetId]);

  const zoomIn = useCallback(() => {
    setZoomState((prev) => {
      const idx = ZOOM_LEVELS.indexOf(prev);
      const next = idx < ZOOM_LEVELS.length - 1 ? ZOOM_LEVELS[idx + 1] : prev;
      persistZoom(spreadsheetId, next);
      return next;
    });
  }, [spreadsheetId]);

  const zoomOut = useCallback(() => {
    setZoomState((prev) => {
      const idx = ZOOM_LEVELS.indexOf(prev);
      const next = idx > 0 ? ZOOM_LEVELS[idx - 1] : prev;
      persistZoom(spreadsheetId, next);
      return next;
    });
  }, [spreadsheetId]);

  const zoomReset = useCallback(() => {
    setZoom(DEFAULT_ZOOM);
  }, [setZoom]);

  // ── Refs ──
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const titleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedDataRef = useRef(initialData);
  const cellInputRef = useRef<HTMLInputElement>(null);
  const formulaBarRef = useRef<HTMLInputElement>(null);
  const gridContainerRef = useRef<HTMLDivElement>(null);
  const historyRef = useRef<HistoryManager | null>(null);

  // Initialise history manager
  if (!historyRef.current) {
    historyRef.current = createHistoryManager(parseInitialData(initialData));
  }

  // ── Derived State ──
  const activeSheet = useMemo(
    () => spreadsheetData.sheets.find((s) => s.id === spreadsheetData.activeSheetId) || spreadsheetData.sheets[0],
    [spreadsheetData]
  );

  const selectedCellData = selectedCell ? activeSheet.cells[selectedCell] || null : null;

  const selectionRange = useMemo(() => {
    if (!selectedCell) return null;
    return {
      start: selectedCell,
      end: selectionEnd || selectedCell,
    };
  }, [selectedCell, selectionEnd]);

  // ── Number of rows/cols (dynamic, grows) ──
  const [numRows, setNumRows] = useState(INITIAL_ROWS);
  const [numCols, setNumCols] = useState(INITIAL_COLS);

  // ── Viewport width calculations ──
  // Total intrinsic width of the entire table (all columns + row header)
  const totalTableWidth = useMemo(() => {
    let w = ROW_HEADER_WIDTH;
    for (let c = 0; c < numCols; c++) {
      w += activeSheet.columnWidths[colToLabel(c)] || DEFAULT_COL_WIDTH;
    }
    return w;
  }, [numCols, activeSheet.columnWidths]);

  // Viewport width: show only INITIAL_VISIBLE_COLUMNS, capped at 100% by CSS
  const viewportWidth = useMemo(() => {
    let w = ROW_HEADER_WIDTH;
    for (let c = 0; c < INITIAL_VISIBLE_COLUMNS; c++) {
      w += activeSheet.columnWidths[colToLabel(c)] || DEFAULT_COL_WIDTH;
    }
    return w;
  }, [activeSheet.columnWidths]);

  // ── Autosave ──
  const triggerSave = useCallback(
    (data: SpreadsheetData) => {
      const json = JSON.stringify(data);
      if (json === lastSavedDataRef.current) return;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(async () => {
        setSaveStatus("saving");
        try {
          await updateData({ spreadsheetId, data: json });
          lastSavedDataRef.current = json;
          setSaveStatus("saved");
          setTimeout(() => setSaveStatus("idle"), 2000);
        } catch (err) {
          console.error("Autosave failed:", err);
          setSaveStatus("error");
        }
      }, 1500);
    },
    [spreadsheetId, updateData]
  );

  // ── Title Change ──
  const handleTitleChange = useCallback(
    (newTitle: string) => {
      setTitle(newTitle);
      if (titleTimerRef.current) clearTimeout(titleTimerRef.current);
      titleTimerRef.current = setTimeout(async () => {
        try {
          await updateTitle({ spreadsheetId, title: newTitle || "Untitled Spreadsheet" });
        } catch (err) {
          console.error("Title save failed:", err);
        }
      }, 1000);
    },
    [spreadsheetId, updateTitle]
  );

  // ── Core Sheet Mutation Helper ──
  const updateSheet = useCallback(
    (updater: (sheet: SheetData) => SheetData, addToHistory = true) => {
      setSpreadsheetData((prev) => {
        const newSheets = prev.sheets.map((s) =>
          s.id === prev.activeSheetId ? updater(s) : s
        );
        const newData = { ...prev, sheets: newSheets };
        if (addToHistory) {
          historyRef.current?.push(newData);
        }
        triggerSave(newData);
        return newData;
      });
    },
    [triggerSave]
  );

  // ── Set cell value with formula recalculation ──
  const setCellValue = useCallback(
    (key: string, rawInput: string) => {
      updateSheet((sheet) => {
        const newCells = { ...sheet.cells };
        const isFormula = rawInput.startsWith("=");

        if (rawInput === "") {
          delete newCells[key];
        } else {
          newCells[key] = {
            ...newCells[key],
            rawValue: rawInput,
            value: rawInput, // will be overwritten by recalc if formula
            formula: isFormula ? rawInput : undefined,
          };
        }

        // Recalculate all formulas (handles dependency chains)
        const recalculated = recalculateSheet(newCells);
        return { ...sheet, cells: recalculated };
      });
    },
    [updateSheet]
  );

  // ── Format Actions ──
  const applyToSelection = useCallback(
    (updater: (cell: CellData) => Partial<CellData>) => {
      if (!selectedCell) return;
      const startRef = parseCellRef(selectedCell);
      const endRef = selectionEnd ? parseCellRef(selectionEnd) : startRef;
      if (!startRef || !endRef) return;

      const minCol = Math.min(startRef.col, endRef.col);
      const maxCol = Math.max(startRef.col, endRef.col);
      const minRow = Math.min(startRef.row, endRef.row);
      const maxRow = Math.max(startRef.row, endRef.row);

      updateSheet((sheet) => {
        const newCells = { ...sheet.cells };
        for (let r = minRow; r <= maxRow; r++) {
          for (let c = minCol; c <= maxCol; c++) {
            const key = cellKey(c, r);
            const existing = newCells[key] || { value: "", rawValue: "" };
            newCells[key] = { ...existing, ...updater(existing) };
          }
        }
        return { ...sheet, cells: newCells };
      });
    },
    [selectedCell, selectionEnd, updateSheet]
  );

  const toggleBold = useCallback(() => applyToSelection((c) => ({ bold: !c.bold })), [applyToSelection]);
  const toggleItalic = useCallback(() => applyToSelection((c) => ({ italic: !c.italic })), [applyToSelection]);
  const toggleUnderline = useCallback(() => applyToSelection((c) => ({ underline: !c.underline })), [applyToSelection]);
  const setAlign = useCallback((align: "left" | "center" | "right") => applyToSelection(() => ({ align })), [applyToSelection]);
  const setTextColor = useCallback((color: string) => applyToSelection(() => ({ textColor: color || undefined })), [applyToSelection]);
  const setBgColor = useCallback((color: string) => applyToSelection(() => ({ bgColor: color || undefined })), [applyToSelection]);
  const setFormat = useCallback((fmt: "text" | "number" | "currency" | "percent" | "date") => applyToSelection(() => ({ format: fmt })), [applyToSelection]);
  const clearFormatting = useCallback(() => applyToSelection(() => ({
    bold: undefined,
    italic: undefined,
    underline: undefined,
    align: undefined,
    textColor: undefined,
    bgColor: undefined,
    format: undefined,
  })), [applyToSelection]);

  // ── Undo / Redo ──
  const handleUndo = useCallback(() => {
    const prev = historyRef.current?.undo();
    if (prev) {
      setSpreadsheetData(prev);
      triggerSave(prev);
    }
  }, [triggerSave]);

  const handleRedo = useCallback(() => {
    const next = historyRef.current?.redo();
    if (next) {
      setSpreadsheetData(next);
      triggerSave(next);
    }
  }, [triggerSave]);

  // ── Cut / Copy / Paste ──
  const handleCopy = useCallback(() => {
    if (!selectedCell) return;
    const end = selectionEnd || selectedCell;
    const payload = buildClipboardPayload(activeSheet.cells, selectedCell, end, false);
    setClipboard(payload);
    // Also copy to system clipboard
    const tsv = cellsToTSV(activeSheet.cells, selectedCell, end);
    navigator.clipboard.writeText(tsv).catch(() => { /* silent */ });
  }, [selectedCell, selectionEnd, activeSheet.cells]);

  const handleCut = useCallback(() => {
    if (!selectedCell) return;
    const end = selectionEnd || selectedCell;
    const payload = buildClipboardPayload(activeSheet.cells, selectedCell, end, true);
    setClipboard(payload);
    const tsv = cellsToTSV(activeSheet.cells, selectedCell, end);
    navigator.clipboard.writeText(tsv).catch(() => { /* silent */ });

    // Clear the cut cells
    updateSheet((sheet) => {
      const newCells = { ...sheet.cells };
      const start = parseCellRef(selectedCell);
      const endParsed = parseCellRef(end);
      if (start && endParsed) {
        for (let r = Math.min(start.row, endParsed.row); r <= Math.max(start.row, endParsed.row); r++) {
          for (let c = Math.min(start.col, endParsed.col); c <= Math.max(start.col, endParsed.col); c++) {
            delete newCells[cellKey(c, r)];
          }
        }
      }
      return { ...sheet, cells: recalculateSheet(newCells) };
    });
  }, [selectedCell, selectionEnd, activeSheet.cells, updateSheet]);

  const handlePaste = useCallback(async () => {
    if (!selectedCell) return;

    // Try internal clipboard first
    const payload = getClipboard();
    if (payload) {
      updateSheet((sheet) => {
        const newCells = applyClipboardPayload(sheet.cells, payload, selectedCell);
        return { ...sheet, cells: recalculateSheet(newCells) };
      });
      if (payload.isCut) clearClipboard();
      return;
    }

    // Fall back to system clipboard
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        updateSheet((sheet) => {
          const pasted = parseExternalPaste(text, selectedCell);
          const newCells = { ...sheet.cells, ...pasted };
          return { ...sheet, cells: recalculateSheet(newCells) };
        });
      }
    } catch {
      /* clipboard permission denied — silent */
    }
  }, [selectedCell, updateSheet]);

  // ── Insert / Delete Row & Col ──
  const insertRow = useCallback(() => {
    if (!selectedCell) return;
    const ref = parseCellRef(selectedCell);
    if (!ref) return;

    updateSheet((sheet) => {
      const newCells: Record<string, CellData> = {};
      for (const [key, cell] of Object.entries(sheet.cells)) {
        const parsed = parseCellRef(key);
        if (!parsed) continue;
        if (parsed.row >= ref.row) {
          newCells[cellKey(parsed.col, parsed.row + 1)] = cell;
        } else {
          newCells[key] = cell;
        }
      }
      return { ...sheet, cells: recalculateSheet(newCells) };
    });
    setNumRows((n) => n + 1);
  }, [selectedCell, updateSheet]);

  const insertCol = useCallback(() => {
    if (!selectedCell) return;
    const ref = parseCellRef(selectedCell);
    if (!ref) return;

    updateSheet((sheet) => {
      const newCells: Record<string, CellData> = {};
      for (const [key, cell] of Object.entries(sheet.cells)) {
        const parsed = parseCellRef(key);
        if (!parsed) continue;
        if (parsed.col >= ref.col) {
          newCells[cellKey(parsed.col + 1, parsed.row)] = cell;
        } else {
          newCells[key] = cell;
        }
      }
      return { ...sheet, cells: recalculateSheet(newCells) };
    });
    setNumCols((n) => n + 1);
  }, [selectedCell, updateSheet]);

  const deleteRow = useCallback(() => {
    if (!selectedCell) return;
    const ref = parseCellRef(selectedCell);
    if (!ref) return;

    updateSheet((sheet) => {
      const newCells: Record<string, CellData> = {};
      for (const [key, cell] of Object.entries(sheet.cells)) {
        const parsed = parseCellRef(key);
        if (!parsed) continue;
        if (parsed.row === ref.row) continue;
        if (parsed.row > ref.row) {
          newCells[cellKey(parsed.col, parsed.row - 1)] = cell;
        } else {
          newCells[key] = cell;
        }
      }
      return { ...sheet, cells: recalculateSheet(newCells) };
    });
  }, [selectedCell, updateSheet]);

  const deleteCol = useCallback(() => {
    if (!selectedCell) return;
    const ref = parseCellRef(selectedCell);
    if (!ref) return;

    updateSheet((sheet) => {
      const newCells: Record<string, CellData> = {};
      for (const [key, cell] of Object.entries(sheet.cells)) {
        const parsed = parseCellRef(key);
        if (!parsed) continue;
        if (parsed.col === ref.col) continue;
        if (parsed.col > ref.col) {
          newCells[cellKey(parsed.col - 1, parsed.row)] = cell;
        } else {
          newCells[key] = cell;
        }
      }
      return { ...sheet, cells: recalculateSheet(newCells) };
    });
  }, [selectedCell, updateSheet]);

  // ── Sort ──
  const sortColumn = useCallback(
    (ascending: boolean) => {
      if (!selectedCell) return;
      const ref = parseCellRef(selectedCell);
      if (!ref) return;

      updateSheet((sheet) => {
        // Find all rows with data in this column
        const rows: { row: number; val: string }[] = [];
        for (const [key, cell] of Object.entries(sheet.cells)) {
          const parsed = parseCellRef(key);
          if (parsed && parsed.col === ref.col && cell.value) {
            rows.push({ row: parsed.row, val: cell.value });
          }
        }

        if (rows.length === 0) return sheet;

        const minRow = Math.min(...rows.map((r) => r.row));
        const maxRow = Math.max(...rows.map((r) => r.row));

        // Sort rows
        rows.sort((a, b) => {
          const aNum = Number(a.val);
          const bNum = Number(b.val);
          if (!isNaN(aNum) && !isNaN(bNum)) {
            return ascending ? aNum - bNum : bNum - aNum;
          }
          return ascending
            ? a.val.localeCompare(b.val)
            : b.val.localeCompare(a.val);
        });

        // Build row mapping
        const newCells = { ...sheet.cells };
        const rowData: Record<number, Record<string, CellData>> = {};

        // Collect all data for the affected rows across all columns
        for (let r = minRow; r <= maxRow; r++) {
          rowData[r] = {};
          for (let c = 0; c < numCols; c++) {
            const key = cellKey(c, r);
            if (newCells[key]) {
              rowData[r][colToLabel(c)] = newCells[key];
              delete newCells[key];
            }
          }
        }

        // Remap rows
        rows.forEach((sortedRow, idx) => {
          const targetRow = minRow + idx;
          const sourceData = rowData[sortedRow.row];
          if (sourceData) {
            for (const [colLabel, cell] of Object.entries(sourceData)) {
              const colIdx = colLabel.charCodeAt(0) - 65; // Simple A-Z
              newCells[cellKey(colIdx, targetRow)] = cell;
            }
          }
        });

        return { ...sheet, cells: recalculateSheet(newCells) };
      });
    },
    [selectedCell, numCols, updateSheet]
  );

  // ── Sheet Management ──
  const addSheet = useCallback(() => {
    const newId = `sheet-${Date.now()}`;
    const newSheet: SheetData = {
      id: newId,
      name: `Sheet ${spreadsheetData.sheets.length + 1}`,
      cells: {},
      columnWidths: {},
      rowHeights: {},
    };
    const newData: SpreadsheetData = {
      sheets: [...spreadsheetData.sheets, newSheet],
      activeSheetId: newId,
    };
    setSpreadsheetData(newData);
    historyRef.current?.push(newData);
    triggerSave(newData);
    setSelectedCell(null);
    setSelectionEnd(null);
    setEditingCell(null);
  }, [spreadsheetData, triggerSave]);

  const switchSheet = useCallback((sheetId: string) => {
    setSpreadsheetData((prev) => ({ ...prev, activeSheetId: sheetId }));
    setSelectedCell(null);
    setSelectionEnd(null);
    setEditingCell(null);
  }, []);

  const deleteSheet = useCallback(
    (sheetId: string) => {
      if (spreadsheetData.sheets.length <= 1) return;
      const newSheets = spreadsheetData.sheets.filter((s) => s.id !== sheetId);
      const newActive = sheetId === spreadsheetData.activeSheetId
        ? newSheets[0].id
        : spreadsheetData.activeSheetId;
      const newData: SpreadsheetData = { sheets: newSheets, activeSheetId: newActive };
      setSpreadsheetData(newData);
      historyRef.current?.push(newData);
      triggerSave(newData);
    },
    [spreadsheetData, triggerSave]
  );

  const renameSheet = useCallback(
    (sheetId: string, name: string) => {
      setSpreadsheetData((prev) => {
        const newData: SpreadsheetData = {
          ...prev,
          sheets: prev.sheets.map((s) =>
            s.id === sheetId ? { ...s, name } : s
          ),
        };
        triggerSave(newData);
        return newData;
      });
    },
    [triggerSave]
  );

  const duplicateSheet = useCallback(
    (sheetId: string) => {
      const source = spreadsheetData.sheets.find((s) => s.id === sheetId);
      if (!source) return;
      const newId = `sheet-${Date.now()}`;
      const newSheet: SheetData = {
        ...JSON.parse(JSON.stringify(source)),
        id: newId,
        name: `${source.name} (Copy)`,
      };
      const newData: SpreadsheetData = {
        sheets: [...spreadsheetData.sheets, newSheet],
        activeSheetId: newId,
      };
      setSpreadsheetData(newData);
      historyRef.current?.push(newData);
      triggerSave(newData);
    },
    [spreadsheetData, triggerSave]
  );

  // ── Cell Interaction ──
  const handleCellClick = useCallback(
    (key: string, e: React.MouseEvent) => {
      if (editingCell) {
        // Commit current edit
        setCellValue(editingCell, editValue);
        setEditingCell(null);
      }

      if (e.shiftKey && selectedCell) {
        // Extend selection
        setSelectionEnd(key);
      } else {
        setSelectedCell(key);
        setSelectionEnd(null);
      }
    },
    [editingCell, editValue, setCellValue, selectedCell]
  );

  const handleCellDoubleClick = useCallback(
    (key: string) => {
      setSelectedCell(key);
      setSelectionEnd(null);
      setEditingCell(key);
      const cell = activeSheet.cells[key];
      setEditValue(cell?.formula || cell?.rawValue || cell?.value || "");
      setTimeout(() => cellInputRef.current?.focus(), 0);
    },
    [activeSheet.cells]
  );

  const commitEdit = useCallback(() => {
    if (editingCell) {
      setCellValue(editingCell, editValue);
      setEditingCell(null);
    }
  }, [editingCell, editValue, setCellValue]);

  // ── Mouse Drag Selection ──
  const handleCellMouseDown = useCallback(
    (key: string, e: React.MouseEvent) => {
      if (e.button !== 0) return; // only left click
      if (e.detail === 2) return; // skip double-click
      handleCellClick(key, e);
      if (!e.shiftKey) {
        setIsDragging(true);
      }
    },
    [handleCellClick]
  );

  const handleCellMouseEnter = useCallback(
    (key: string) => {
      if (isDragging) {
        setSelectionEnd(key);
      }
    },
    [isDragging]
  );

  useEffect(() => {
    if (!isDragging) return;
    const handleMouseUp = () => setIsDragging(false);
    window.addEventListener("mouseup", handleMouseUp);
    return () => window.removeEventListener("mouseup", handleMouseUp);
  }, [isDragging]);

  // ── Column Resize ──
  const handleColResizeStart = useCallback(
    (col: number, e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const currentWidth = activeSheet.columnWidths[colToLabel(col)] || DEFAULT_COL_WIDTH;
      setResizingCol({ col, startX: e.clientX, startWidth: currentWidth });
    },
    [activeSheet.columnWidths]
  );

  useEffect(() => {
    if (!resizingCol) return;

    const handleMouseMove = (e: MouseEvent) => {
      const delta = e.clientX - resizingCol.startX;
      const newWidth = Math.max(MIN_COL_WIDTH, resizingCol.startWidth + delta);
      updateSheet(
        (sheet) => ({
          ...sheet,
          columnWidths: {
            ...sheet.columnWidths,
            [colToLabel(resizingCol.col)]: newWidth,
          },
        }),
        false // don't add resize to undo history
      );
    };

    const handleMouseUp = () => setResizingCol(null);

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [resizingCol, updateSheet]);

  // ── Row Resize ──
  const handleRowResizeStart = useCallback(
    (row: number, e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const currentHeight = activeSheet.rowHeights[String(row)] || DEFAULT_ROW_HEIGHT;
      setResizingRow({ row, startY: e.clientY, startHeight: currentHeight });
    },
    [activeSheet.rowHeights]
  );

  useEffect(() => {
    if (!resizingRow) return;

    const handleMouseMove = (e: MouseEvent) => {
      const delta = e.clientY - resizingRow.startY;
      const newHeight = Math.max(MIN_ROW_HEIGHT, resizingRow.startHeight + delta);
      updateSheet(
        (sheet) => ({
          ...sheet,
          rowHeights: {
            ...sheet.rowHeights,
            [String(resizingRow.row)]: newHeight,
          },
        }),
        false
      );
    };

    const handleMouseUp = () => setResizingRow(null);

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [resizingRow, updateSheet]);

  // ── Selection Range Check ──
  const isInSelection = useCallback(
    (key: string): boolean => {
      if (!selectedCell) return false;
      if (key === selectedCell && !selectionEnd) return false; // single cell is handled separately

      const end = selectionEnd || selectedCell;
      const startRef = parseCellRef(selectedCell);
      const endRef = parseCellRef(end);
      const cellRef = parseCellRef(key);
      if (!startRef || !endRef || !cellRef) return false;

      const minCol = Math.min(startRef.col, endRef.col);
      const maxCol = Math.max(startRef.col, endRef.col);
      const minRow = Math.min(startRef.row, endRef.row);
      const maxRow = Math.max(startRef.row, endRef.row);

      return (
        cellRef.col >= minCol &&
        cellRef.col <= maxCol &&
        cellRef.row >= minRow &&
        cellRef.row <= maxRow
      );
    },
    [selectedCell, selectionEnd]
  );

  // ── Keyboard Navigation ──
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      // Global shortcuts (always active)

      // ── Zoom shortcuts ──
      if ((e.ctrlKey || e.metaKey) && (e.key === "=" || e.key === "+")) {
        e.preventDefault();
        zoomIn();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "-") {
        e.preventDefault();
        zoomOut();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "0") {
        e.preventDefault();
        zoomReset();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === "y" || (e.key === "z" && e.shiftKey))) {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "c") {
        e.preventDefault();
        handleCopy();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "x") {
        e.preventDefault();
        handleCut();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "v") {
        e.preventDefault();
        handlePaste();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "b") {
        e.preventDefault();
        toggleBold();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "i") {
        e.preventDefault();
        toggleItalic();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "u") {
        e.preventDefault();
        toggleUnderline();
        return;
      }

      if (!selectedCell) return;
      const ref = parseCellRef(selectedCell);
      if (!ref) return;

      if (editingCell) {
        // In edit mode
        if (e.key === "Enter") {
          e.preventDefault();
          commitEdit();
          if (ref.row < numRows - 1) {
            setSelectedCell(cellKey(ref.col, ref.row + 1));
            setSelectionEnd(null);
          }
        } else if (e.key === "Escape") {
          setEditingCell(null);
        } else if (e.key === "Tab") {
          e.preventDefault();
          commitEdit();
          if (e.shiftKey) {
            if (ref.col > 0) {
              setSelectedCell(cellKey(ref.col - 1, ref.row));
              setSelectionEnd(null);
            }
          } else {
            if (ref.col < numCols - 1) {
              setSelectedCell(cellKey(ref.col + 1, ref.row));
              setSelectionEnd(null);
            }
          }
        }
        return;
      }

      // Navigation mode
      const move = (newCol: number, newRow: number) => {
        const clamped = cellKey(
          Math.max(0, Math.min(numCols - 1, newCol)),
          Math.max(0, Math.min(numRows - 1, newRow))
        );
        if (e.shiftKey) {
          setSelectionEnd(clamped);
        } else {
          setSelectedCell(clamped);
          setSelectionEnd(null);
        }
      };

      switch (e.key) {
        case "ArrowUp":
          e.preventDefault();
          move(ref.col, ref.row - 1);
          break;
        case "ArrowDown":
          e.preventDefault();
          move(ref.col, ref.row + 1);
          break;
        case "ArrowLeft":
          e.preventDefault();
          move(ref.col - 1, ref.row);
          break;
        case "ArrowRight":
          e.preventDefault();
          move(ref.col + 1, ref.row);
          break;
        case "Tab":
          e.preventDefault();
          if (e.shiftKey) {
            move(ref.col - 1, ref.row);
          } else {
            move(ref.col + 1, ref.row);
          }
          break;
        case "Enter":
          e.preventDefault();
          handleCellDoubleClick(selectedCell);
          break;
        case "Delete":
        case "Backspace":
          e.preventDefault();
          // Delete all cells in selection
          if (selectionEnd) {
            const endRef = parseCellRef(selectionEnd);
            if (endRef) {
              updateSheet((sheet) => {
                const newCells = { ...sheet.cells };
                const minCol = Math.min(ref.col, endRef.col);
                const maxCol = Math.max(ref.col, endRef.col);
                const minRow = Math.min(ref.row, endRef.row);
                const maxRow = Math.max(ref.row, endRef.row);
                for (let r = minRow; r <= maxRow; r++) {
                  for (let c = minCol; c <= maxCol; c++) {
                    delete newCells[cellKey(c, r)];
                  }
                }
                return { ...sheet, cells: recalculateSheet(newCells) };
              });
            }
          } else {
            setCellValue(selectedCell, "");
          }
          break;
        default:
          // Start typing in cell
          if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
            setEditingCell(selectedCell);
            setEditValue(e.key);
            setTimeout(() => cellInputRef.current?.focus(), 0);
          }
      }
    },
    [
      selectedCell,
      selectionEnd,
      editingCell,
      numRows,
      numCols,
      commitEdit,
      handleCellDoubleClick,
      setCellValue,
      handleUndo,
      handleRedo,
      handleCopy,
      handleCut,
      handlePaste,
      toggleBold,
      toggleItalic,
      toggleUnderline,
      updateSheet,
      zoomIn,
      zoomOut,
      zoomReset,
    ]
  );

  // ── Formula Bar ──
  const handleFormulaBarChange = useCallback(
    (value: string) => {
      if (editingCell) {
        setEditValue(value);
      } else if (selectedCell) {
        setEditingCell(selectedCell);
        setEditValue(value);
      }
    },
    [editingCell, selectedCell]
  );

  const handleFormulaBarKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") {
        e.preventDefault();
        commitEdit();
        // Re-focus the grid
        gridContainerRef.current?.focus();
      } else if (e.key === "Escape") {
        setEditingCell(null);
        gridContainerRef.current?.focus();
      }
    },
    [commitEdit]
  );

  // ── Export CSV ──
  const handleExportCsv = useCallback(() => {
    const rows: string[] = [];
    for (let r = 0; r < numRows; r++) {
      const cols: string[] = [];
      let hasData = false;
      for (let c = 0; c < numCols; c++) {
        const val = activeSheet.cells[cellKey(c, r)]?.value || "";
        if (val) hasData = true;
        cols.push(val.includes(",") ? `"${val}"` : val);
      }
      if (hasData || r < 20) rows.push(cols.join(","));
    }
    const csv = rows.join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [activeSheet.cells, title, numRows, numCols]);

  // ── AI Actions ──
  const handleAiAction = useCallback((action: string) => {
    setAiPanel({ open: true, action });
  }, []);

  const handleAiApplyResult = useCallback(
    (newCells: Record<string, CellData>) => {
      updateSheet((sheet) => ({
        ...sheet,
        cells: { ...sheet.cells, ...newCells },
      }));
    },
    [updateSheet]
  );

  // ── Render ──
  return (
    <div
      className="flex h-full flex-col overflow-hidden bg-background"
      onKeyDown={handleKeyDown}
      tabIndex={0}
      ref={gridContainerRef}
      style={{ cursor: resizingCol ? "col-resize" : resizingRow ? "row-resize" : undefined }}
    >
      {/* ═══ Title Bar ═══ */}
      <div className="flex items-center justify-between border-b border-border px-3 py-1.5 shrink-0 bg-card/50">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            onClick={() => router.push("/sheets")}
            className="shrink-0 rounded-lg p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted transition"
            title="Back to spreadsheets"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <input
            type="text"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            className="flex-1 min-w-0 bg-transparent text-sm font-semibold text-foreground outline-none placeholder:text-muted-foreground"
            placeholder="Untitled Spreadsheet"
          />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            {saveStatus === "saving" && (<><Loader2 className="h-3 w-3 animate-spin" />Saving…</>)}
            {saveStatus === "saved" && (<><Check className="h-3 w-3 text-green-500" />Saved</>)}
            {saveStatus === "error" && (<><AlertCircle className="h-3 w-3 text-destructive" />Save failed</>)}
          </span>
        </div>
      </div>

      {/* ═══ Toolbar ═══ */}
      <SheetsToolbar
        selectedCell={selectedCell}
        selectedCellData={selectedCellData}
        selectionRange={selectionRange}
        onToggleBold={toggleBold}
        onToggleItalic={toggleItalic}
        onToggleUnderline={toggleUnderline}
        onSetAlign={setAlign}
        onSetTextColor={setTextColor}
        onSetBgColor={setBgColor}
        onSetFormat={setFormat}
        onClearFormatting={clearFormatting}
        onUndo={handleUndo}
        onRedo={handleRedo}
        canUndo={historyRef.current?.canUndo() ?? false}
        canRedo={historyRef.current?.canRedo() ?? false}
        onCut={handleCut}
        onCopy={handleCopy}
        onPaste={handlePaste}
        onInsertRow={insertRow}
        onInsertCol={insertCol}
        onDeleteRow={deleteRow}
        onDeleteCol={deleteCol}
        onInsertSheet={addSheet}
        onSortAsc={() => sortColumn(true)}
        onSortDesc={() => sortColumn(false)}
        onExportCsv={handleExportCsv}
        onAiAction={handleAiAction}
        zoom={zoom}
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
        onZoomReset={zoomReset}
        onZoomChange={(z) => setZoom(z as typeof zoom)}
        zoomLevels={ZOOM_LEVELS as unknown as readonly number[]}
      />

      {/* ═══ Formula Bar ═══ */}
      <div className="flex items-center border-b border-border px-2 py-0.5 shrink-0 gap-2 bg-card/30">
        <span className="text-xs text-muted-foreground font-mono w-14 text-center shrink-0 px-1 py-0.5 rounded bg-muted/50">
          {selectedCell || "—"}
        </span>
        <div className="h-4 w-px bg-border shrink-0" />
        <span className="text-xs text-muted-foreground italic shrink-0 w-4">
          {selectedCellData?.formula ? "𝑓𝑥" : ""}
        </span>
        <input
          ref={formulaBarRef}
          type="text"
          value={
            editingCell
              ? editValue
              : selectedCellData?.formula || selectedCellData?.rawValue || selectedCellData?.value || ""
          }
          onChange={(e) => handleFormulaBarChange(e.target.value)}
          onKeyDown={handleFormulaBarKeyDown}
          onFocus={() => {
            if (selectedCell && !editingCell) {
              setEditingCell(selectedCell);
              const cell = activeSheet.cells[selectedCell];
              setEditValue(cell?.formula || cell?.rawValue || cell?.value || "");
            }
          }}
          className="flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground py-0.5"
          placeholder="Enter a value or formula (e.g. =SUM(A1:A10))"
        />
      </div>

      {/* ═══ Main Area: Grid + AI Panel ═══ */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Grid viewport — hard-clipped to show ~11 columns initially */}
        <div
          className="overflow-auto"
          style={{
            "--sheet-zoom": zoom,
            width: `${viewportWidth}px`,
            maxWidth: "100%",
            flexShrink: 1,
            flexGrow: 0,
          } as React.CSSProperties}
        >
          <table
            className="border-collapse select-none sheets-grid"
            style={{ tableLayout: "fixed", width: `${totalTableWidth}px` }}
          >
            <thead className="sticky top-0 z-10">
              <tr>
                {/* Corner cell */}
                <th className="sticky left-0 z-20 w-12 min-w-[48px] bg-muted border-b border-r border-border" />
                {Array.from({ length: numCols }, (_, c) => (
                  <th
                    key={c}
                    className="relative bg-muted border-b border-r border-border font-medium text-muted-foreground text-center"
                    style={{
                      width: activeSheet.columnWidths[colToLabel(c)] || DEFAULT_COL_WIDTH,
                      minWidth: MIN_COL_WIDTH,
                      fontSize: `calc(11px * var(--sheet-zoom, 1))`,
                      lineHeight: `${DEFAULT_ROW_HEIGHT}px`,
                      padding: `0 calc(8px * var(--sheet-zoom, 1))`,
                    }}
                  >
                    {colToLabel(c)}
                    {/* Resize handle — remains unscaled for consistent hit-testing */}
                    <div
                      className="absolute top-0 right-0 bottom-0 w-1.5 cursor-col-resize hover:bg-primary/30 transition-colors z-10"
                      onMouseDown={(e) => handleColResizeStart(c, e)}
                    />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: numRows }, (_, r) => (
                <tr key={r}>
                  {/* Row number */}
                  <td
                    className="sticky left-0 z-10 bg-muted border-b border-r border-border font-medium text-muted-foreground text-center w-12 min-w-[48px]"
                    style={{
                      fontSize: `calc(11px * var(--sheet-zoom, 1))`,
                      lineHeight: `${DEFAULT_ROW_HEIGHT}px`,
                      padding: `0 calc(4px * var(--sheet-zoom, 1))`,
                    }}
                  >
                    {r + 1}
                    {/* Row resize handle — remains unscaled */}
                    <div
                      className="absolute left-0 right-0 bottom-0 h-1 cursor-row-resize hover:bg-primary/30 transition-colors z-10"
                      onMouseDown={(e) => handleRowResizeStart(r, e)}
                    />
                  </td>
                  {Array.from({ length: numCols }, (_, c) => {
                    const key = cellKey(c, r);
                    const cell = activeSheet.cells[key];
                    const isSelected = selectedCell === key;
                    const isEditing = editingCell === key;
                    const inRange = isInSelection(key);
                    const displayValue = cell
                      ? formatCellValue(cell.value, cell.format)
                      : "";

                    return (
                      <td
                        key={c}
                        className={cn(
                          "border-b border-r border-border relative",
                          isEditing
                            ? "z-[5]"
                            : isSelected
                              ? "ring-2 ring-primary ring-inset z-[5]"
                              : inRange
                                ? "bg-primary/5 z-[4]"
                                : "cursor-cell"
                        )}
                        style={{
                          width: activeSheet.columnWidths[colToLabel(c)] || DEFAULT_COL_WIDTH,
                          height: activeSheet.rowHeights[String(r)] || DEFAULT_ROW_HEIGHT,
                          minWidth: MIN_COL_WIDTH,
                          backgroundColor: cell?.bgColor || undefined,
                          overflow: "hidden",
                        }}
                        onMouseDown={(e) => handleCellMouseDown(key, e)}
                        onMouseEnter={() => handleCellMouseEnter(key)}
                        onDoubleClick={() => handleCellDoubleClick(key)}
                      >
                        {isEditing ? (
                          <input
                            ref={cellInputRef}
                            type="text"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={commitEdit}
                            className="absolute inset-0 w-full h-full bg-background text-foreground outline-none border-2 border-primary z-10"
                            style={{
                              fontSize: `calc(13px * var(--sheet-zoom, 1))`,
                              lineHeight: `${DEFAULT_ROW_HEIGHT}px`,
                              paddingLeft: `calc(8px * var(--sheet-zoom, 1))`,
                              paddingRight: `calc(8px * var(--sheet-zoom, 1))`,
                              paddingTop: 0,
                              paddingBottom: 0,
                              boxSizing: "border-box",
                            }}
                            autoFocus
                          />
                        ) : (
                          <span
                            className={cn(
                              "block truncate",
                              cell?.bold && "font-bold",
                              cell?.italic && "italic",
                              cell?.underline && "underline"
                            )}
                            style={{
                              fontSize: `calc(13px * var(--sheet-zoom, 1))`,
                              lineHeight: `${DEFAULT_ROW_HEIGHT}px`,
                              paddingLeft: `calc(8px * var(--sheet-zoom, 1))`,
                              paddingRight: `calc(8px * var(--sheet-zoom, 1))`,
                              textAlign: cell?.align || "left",
                              color: cell?.textColor || undefined,
                            }}
                          >
                            {displayValue}
                          </span>
                        )}

                        {/* Autofill handle (bottom-right corner of selected cell) */}
                        {isSelected && !isEditing && (
                          <div className="absolute bottom-0 right-0 w-2 h-2 bg-primary rounded-sm cursor-crosshair translate-x-[3px] translate-y-[3px] z-10 hover:bg-primary/80 transition-colors" />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* AI Panel */}
        <AiPanel
          isOpen={aiPanel.open}
          onClose={() => setAiPanel({ open: false, action: "" })}
          action={aiPanel.action}
          selectedRange={selectionRange}
          cells={activeSheet.cells}
          onApplyResult={handleAiApplyResult}
        />
      </div>

      {/* ═══ Sheet Tabs ═══ */}
      <SheetTabs
        sheets={spreadsheetData.sheets}
        activeSheetId={spreadsheetData.activeSheetId}
        onSwitchSheet={switchSheet}
        onAddSheet={addSheet}
        onDeleteSheet={deleteSheet}
        onRenameSheet={renameSheet}
        onDuplicateSheet={duplicateSheet}
      />
    </div>
  );
}
