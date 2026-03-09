"use client";

/**
 * StudentlyAI Sheets — Full Toolbar
 *
 * Google Sheets-style toolbar with dropdown menus for:
 * File, Edit, Insert, Format, Data
 *
 * Plus inline formatting buttons for quick access.
 */

import { useState, useRef, useEffect, useCallback } from "react";
import {
    Bold,
    Italic,
    Underline,
    AlignLeft,
    AlignCenter,
    AlignRight,
    Undo2,
    Redo2,
    Paintbrush,
    Type,
    ChevronDown,
    Download,
    FileText,
    Trash2,
    Plus,
    Rows3,
    Columns3,
    ArrowUpDown,
    Sparkles,
    Scissors,
    Copy,
    ClipboardPaste,
    Hash,
    Percent,
    DollarSign,
    Calendar,
    RemoveFormatting,
    ZoomIn,
    ZoomOut,
    Minus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { CellData } from "@/lib/sheets/formula-engine";

/* ── Types ─────────────────────────────────────────────────── */

export interface ToolbarProps {
    // Cell state
    selectedCell: string | null;
    selectedCellData: CellData | null;
    selectionRange: { start: string; end: string } | null;

    // Format actions
    onToggleBold: () => void;
    onToggleItalic: () => void;
    onToggleUnderline: () => void;
    onSetAlign: (align: "left" | "center" | "right") => void;
    onSetTextColor: (color: string) => void;
    onSetBgColor: (color: string) => void;
    onSetFormat: (fmt: "text" | "number" | "currency" | "percent" | "date") => void;
    onClearFormatting: () => void;

    // Edit actions
    onUndo: () => void;
    onRedo: () => void;
    canUndo: boolean;
    canRedo: boolean;
    onCut: () => void;
    onCopy: () => void;
    onPaste: () => void;

    // Insert actions
    onInsertRow: () => void;
    onInsertCol: () => void;
    onDeleteRow: () => void;
    onDeleteCol: () => void;
    onInsertSheet: () => void;

    // Data actions
    onSortAsc: () => void;
    onSortDesc: () => void;

    // Export
    onExportCsv: () => void;

    // AI
    onAiAction: (action: string) => void;

    // Zoom
    zoom: number;
    onZoomIn: () => void;
    onZoomOut: () => void;
    onZoomReset: () => void;
    onZoomChange: (zoom: number) => void;
    zoomLevels: readonly number[];
}

/* ── Colour Palette ──────────────────────────────────────── */

const PALETTE_COLORS = [
    "#000000", "#434343", "#666666", "#999999", "#b7b7b7", "#cccccc", "#d9d9d9", "#efefef", "#f3f3f3", "#ffffff",
    "#980000", "#ff0000", "#ff9900", "#ffff00", "#00ff00", "#00ffff", "#4a86e8", "#0000ff", "#9900ff", "#ff00ff",
    "#e6b8af", "#f4cccc", "#fce5cd", "#fff2cc", "#d9ead3", "#d0e0e3", "#c9daf8", "#cfe2f3", "#d9d2e9", "#ead1dc",
    "#dd7e6b", "#ea9999", "#f9cb9c", "#ffe599", "#b6d7a8", "#a2c4c9", "#a4c2f4", "#9fc5e8", "#b4a7d6", "#d5a6bd",
    "#cc4125", "#e06666", "#f6b26b", "#ffd966", "#93c47d", "#76a5af", "#6d9eeb", "#6fa8dc", "#8e7cc3", "#c27ba0",
];

/* ── Dropdown Menu Component ─────────────────────────────── */

interface MenuItemDef {
    label: string;
    icon?: React.ReactNode;
    shortcut?: string;
    onClick?: () => void;
    disabled?: boolean;
    divider?: boolean;
}

function DropdownMenu({
    label,
    items,
    isOpen,
    onToggle,
    onClose,
}: {
    label: string;
    items: MenuItemDef[];
    isOpen: boolean;
    onToggle: () => void;
    onClose: () => void;
}) {
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!isOpen) return;
        const handleClick = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) {
                onClose();
            }
        };
        document.addEventListener("mousedown", handleClick);
        return () => document.removeEventListener("mousedown", handleClick);
    }, [isOpen, onClose]);

    return (
        <div className="relative" ref={ref}>
            <button
                onClick={onToggle}
                className={cn(
                    "px-2.5 py-1 text-xs font-medium rounded-md transition-colors",
                    isOpen
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                )}
            >
                {label}
            </button>
            {isOpen && (
                <div className="absolute left-0 top-full z-50 mt-0.5 min-w-[200px] rounded-lg border border-border bg-background shadow-xl py-1 animate-in fade-in-0 slide-in-from-top-1 duration-150">
                    {items.map((item, i) =>
                        item.divider ? (
                            <div key={i} className="my-1 h-px bg-border" />
                        ) : (
                            <button
                                key={i}
                                onClick={() => {
                                    item.onClick?.();
                                    onClose();
                                }}
                                disabled={item.disabled}
                                className={cn(
                                    "flex w-full items-center gap-2 px-3 py-1.5 text-xs transition-colors",
                                    item.disabled
                                        ? "text-muted-foreground/40 cursor-not-allowed"
                                        : "text-foreground hover:bg-muted"
                                )}
                            >
                                {item.icon && <span className="w-4 shrink-0 flex items-center justify-center">{item.icon}</span>}
                                <span className="flex-1 text-left">{item.label}</span>
                                {item.shortcut && (
                                    <span className="text-muted-foreground text-[10px] ml-4">{item.shortcut}</span>
                                )}
                            </button>
                        )
                    )}
                </div>
            )}
        </div>
    );
}

/* ── Colour Picker Popup ─────────────────────────────────── */

function ColorPickerPopup({
    isOpen,
    onClose,
    onSelectColor,
    anchorRef,
}: {
    isOpen: boolean;
    onClose: () => void;
    onSelectColor: (color: string) => void;
    anchorRef: React.RefObject<HTMLButtonElement | null>;
}) {
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!isOpen) return;
        const handler = (e: MouseEvent) => {
            if (
                ref.current &&
                !ref.current.contains(e.target as Node) &&
                anchorRef.current &&
                !anchorRef.current.contains(e.target as Node)
            ) {
                onClose();
            }
        };
        document.addEventListener("mousedown", handler);
        return () => document.removeEventListener("mousedown", handler);
    }, [isOpen, onClose, anchorRef]);

    if (!isOpen) return null;

    return (
        <div
            ref={ref}
            className="absolute top-full mt-1 z-50 rounded-lg border border-border bg-background shadow-xl p-2 animate-in fade-in-0 slide-in-from-top-1 duration-150"
        >
            <div className="grid grid-cols-10 gap-0.5">
                {PALETTE_COLORS.map((color) => (
                    <button
                        key={color}
                        onClick={() => {
                            onSelectColor(color);
                            onClose();
                        }}
                        className="w-5 h-5 rounded-sm border border-border/50 hover:ring-2 hover:ring-primary hover:ring-offset-1 transition-all"
                        style={{ backgroundColor: color }}
                        title={color}
                    />
                ))}
            </div>
            <button
                onClick={() => {
                    onSelectColor("");
                    onClose();
                }}
                className="mt-1.5 w-full text-[10px] text-muted-foreground hover:text-foreground py-0.5 rounded hover:bg-muted transition"
            >
                Reset to default
            </button>
        </div>
    );
}

/* ── Main Toolbar Component ──────────────────────────────── */

export function SheetsToolbar(props: ToolbarProps) {
    const [openMenu, setOpenMenu] = useState<string | null>(null);
    const [showTextColor, setShowTextColor] = useState(false);
    const [showBgColor, setShowBgColor] = useState(false);
    const textColorBtnRef = useRef<HTMLButtonElement>(null);
    const bgColorBtnRef = useRef<HTMLButtonElement>(null);

    const toggleMenu = useCallback((name: string) => {
        setOpenMenu((prev) => (prev === name ? null : name));
    }, []);

    const closeMenu = useCallback(() => setOpenMenu(null), []);

    const {
        selectedCellData,
        onToggleBold,
        onToggleItalic,
        onToggleUnderline,
        onSetAlign,
        onSetFormat,
        onClearFormatting,
        onUndo,
        onRedo,
        canUndo,
        canRedo,
        onCut,
        onCopy,
        onPaste,
        onInsertRow,
        onInsertCol,
        onDeleteRow,
        onDeleteCol,
        onInsertSheet,
        onSortAsc,
        onSortDesc,
        onExportCsv,
        onAiAction,
        onSetTextColor,
        onSetBgColor,
        zoom,
        onZoomIn,
        onZoomOut,
        onZoomReset,
        onZoomChange,
        zoomLevels,
    } = props;

    /* ── Menu definitions ── */

    const fileItems: MenuItemDef[] = [
        { label: "Export as CSV", icon: <Download className="w-3.5 h-3.5" />, onClick: onExportCsv, shortcut: "" },
    ];

    const editItems: MenuItemDef[] = [
        { label: "Undo", icon: <Undo2 className="w-3.5 h-3.5" />, onClick: onUndo, shortcut: "Ctrl+Z", disabled: !canUndo },
        { label: "Redo", icon: <Redo2 className="w-3.5 h-3.5" />, onClick: onRedo, shortcut: "Ctrl+Y", disabled: !canRedo },
        { divider: true, label: "" },
        { label: "Cut", icon: <Scissors className="w-3.5 h-3.5" />, onClick: onCut, shortcut: "Ctrl+X" },
        { label: "Copy", icon: <Copy className="w-3.5 h-3.5" />, onClick: onCopy, shortcut: "Ctrl+C" },
        { label: "Paste", icon: <ClipboardPaste className="w-3.5 h-3.5" />, onClick: onPaste, shortcut: "Ctrl+V" },
        { divider: true, label: "" },
        { label: "Clear formatting", icon: <RemoveFormatting className="w-3.5 h-3.5" />, onClick: onClearFormatting },
    ];

    const insertItems: MenuItemDef[] = [
        { label: "Row above", icon: <Rows3 className="w-3.5 h-3.5" />, onClick: onInsertRow },
        { label: "Column left", icon: <Columns3 className="w-3.5 h-3.5" />, onClick: onInsertCol },
        { divider: true, label: "" },
        { label: "Delete row", icon: <Trash2 className="w-3.5 h-3.5" />, onClick: onDeleteRow },
        { label: "Delete column", icon: <Trash2 className="w-3.5 h-3.5" />, onClick: onDeleteCol },
        { divider: true, label: "" },
        { label: "New sheet", icon: <Plus className="w-3.5 h-3.5" />, onClick: onInsertSheet },
    ];

    const formatItems: MenuItemDef[] = [
        { label: "Bold", icon: <Bold className="w-3.5 h-3.5" />, onClick: onToggleBold, shortcut: "Ctrl+B" },
        { label: "Italic", icon: <Italic className="w-3.5 h-3.5" />, onClick: onToggleItalic, shortcut: "Ctrl+I" },
        { label: "Underline", icon: <Underline className="w-3.5 h-3.5" />, onClick: onToggleUnderline, shortcut: "Ctrl+U" },
        { divider: true, label: "" },
        { label: "Plain text", icon: <FileText className="w-3.5 h-3.5" />, onClick: () => onSetFormat("text") },
        { label: "Number", icon: <Hash className="w-3.5 h-3.5" />, onClick: () => onSetFormat("number") },
        { label: "Currency (£)", icon: <DollarSign className="w-3.5 h-3.5" />, onClick: () => onSetFormat("currency") },
        { label: "Percentage", icon: <Percent className="w-3.5 h-3.5" />, onClick: () => onSetFormat("percent") },
        { label: "Date", icon: <Calendar className="w-3.5 h-3.5" />, onClick: () => onSetFormat("date") },
        { divider: true, label: "" },
        { label: "Clear formatting", icon: <RemoveFormatting className="w-3.5 h-3.5" />, onClick: onClearFormatting },
    ];

    const dataItems: MenuItemDef[] = [
        { label: "Sort column A → Z", icon: <ArrowUpDown className="w-3.5 h-3.5" />, onClick: onSortAsc },
        { label: "Sort column Z → A", icon: <ArrowUpDown className="w-3.5 h-3.5" />, onClick: onSortDesc },
    ];

    return (
        <div className="flex flex-col border-b border-border shrink-0 bg-card/50">
            {/* Row 1: Menu bar */}
            <div className="flex items-center gap-0.5 px-2 py-0.5 border-b border-border/50">
                <DropdownMenu label="File" items={fileItems} isOpen={openMenu === "file"} onToggle={() => toggleMenu("file")} onClose={closeMenu} />
                <DropdownMenu label="Edit" items={editItems} isOpen={openMenu === "edit"} onToggle={() => toggleMenu("edit")} onClose={closeMenu} />
                <DropdownMenu label="Insert" items={insertItems} isOpen={openMenu === "insert"} onToggle={() => toggleMenu("insert")} onClose={closeMenu} />
                <DropdownMenu label="Format" items={formatItems} isOpen={openMenu === "format"} onToggle={() => toggleMenu("format")} onClose={closeMenu} />
                <DropdownMenu label="Data" items={dataItems} isOpen={openMenu === "data"} onToggle={() => toggleMenu("data")} onClose={closeMenu} />

                {/* AI menu button */}
                <div className="ml-auto">
                    <button
                        onClick={() =>
                            openMenu === "ai" ? setOpenMenu(null) : setOpenMenu("ai")
                        }
                        className={cn(
                            "inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors",
                            openMenu === "ai"
                                ? "bg-primary/15 text-primary"
                                : "text-primary/80 hover:text-primary hover:bg-primary/10"
                        )}
                    >
                        <Sparkles className="w-3.5 h-3.5" />
                        AI
                        <ChevronDown className="w-3 h-3" />
                    </button>
                    {openMenu === "ai" && (
                        <div className="absolute right-2 z-50 mt-0.5 min-w-[220px] rounded-lg border border-border bg-background shadow-xl py-1 animate-in fade-in-0 slide-in-from-top-1 duration-150">
                            {[
                                { label: "Ask AI about selection", action: "ask_selection" },
                                { label: "Explain this formula", action: "explain_formula" },
                                { label: "Generate table from text", action: "generate_table" },
                                { label: "Clean this data", action: "clean_data" },
                                { label: "Create chart suggestion", action: "chart_suggestion" },
                            ].map((item) => (
                                <button
                                    key={item.action}
                                    onClick={() => {
                                        onAiAction(item.action);
                                        closeMenu();
                                    }}
                                    className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-foreground hover:bg-muted transition-colors"
                                >
                                    <Sparkles className="w-3.5 h-3.5 text-primary" />
                                    {item.label}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Row 2: Quick formatting toolbar */}
            <div className="flex items-center gap-0.5 px-2 py-0.5">
                {/* Undo / Redo */}
                <button onClick={onUndo} disabled={!canUndo} className={cn("rounded-md p-1.5 transition-colors", canUndo ? "text-muted-foreground hover:text-foreground hover:bg-muted" : "text-muted-foreground/30 cursor-not-allowed")} title="Undo (Ctrl+Z)">
                    <Undo2 className="h-3.5 w-3.5" />
                </button>
                <button onClick={onRedo} disabled={!canRedo} className={cn("rounded-md p-1.5 transition-colors", canRedo ? "text-muted-foreground hover:text-foreground hover:bg-muted" : "text-muted-foreground/30 cursor-not-allowed")} title="Redo (Ctrl+Y)">
                    <Redo2 className="h-3.5 w-3.5" />
                </button>

                <div className="mx-1 h-5 w-px bg-border" />

                {/* Number format dropdown */}
                <div className="relative">
                    <button
                        onClick={() => toggleMenu("numfmt")}
                        className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                        title="Number format"
                    >
                        <Hash className="h-3.5 w-3.5" />
                        <ChevronDown className="h-2.5 w-2.5" />
                    </button>
                    {openMenu === "numfmt" && (
                        <div className="absolute left-0 top-full z-50 mt-0.5 min-w-[140px] rounded-lg border border-border bg-background shadow-xl py-1 animate-in fade-in-0 slide-in-from-top-1 duration-150">
                            {[
                                { label: "Plain text", fmt: "text" as const },
                                { label: "Number", fmt: "number" as const },
                                { label: "Currency", fmt: "currency" as const },
                                { label: "Percent", fmt: "percent" as const },
                                { label: "Date", fmt: "date" as const },
                            ].map((item) => (
                                <button
                                    key={item.fmt}
                                    onClick={() => { onSetFormat(item.fmt); closeMenu(); }}
                                    className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-foreground hover:bg-muted transition-colors"
                                >
                                    {item.label}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <div className="mx-1 h-5 w-px bg-border" />

                {/* Bold / Italic / Underline */}
                <button
                    onClick={onToggleBold}
                    className={cn("rounded-md p-1.5 transition-colors", selectedCellData?.bold ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-muted")}
                    title="Bold (Ctrl+B)"
                >
                    <Bold className="h-3.5 w-3.5" />
                </button>
                <button
                    onClick={onToggleItalic}
                    className={cn("rounded-md p-1.5 transition-colors", selectedCellData?.italic ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-muted")}
                    title="Italic (Ctrl+I)"
                >
                    <Italic className="h-3.5 w-3.5" />
                </button>
                <button
                    onClick={onToggleUnderline}
                    className={cn("rounded-md p-1.5 transition-colors", selectedCellData?.underline ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-muted")}
                    title="Underline (Ctrl+U)"
                >
                    <Underline className="h-3.5 w-3.5" />
                </button>

                <div className="mx-1 h-5 w-px bg-border" />

                {/* Text color */}
                <div className="relative">
                    <button
                        ref={textColorBtnRef}
                        onClick={() => setShowTextColor(!showTextColor)}
                        className="rounded-md p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                        title="Text colour"
                    >
                        <Type className="h-3.5 w-3.5" />
                        <div
                            className="h-0.5 w-3.5 mt-px rounded-full"
                            style={{ backgroundColor: selectedCellData?.textColor || "currentColor" }}
                        />
                    </button>
                    <ColorPickerPopup
                        isOpen={showTextColor}
                        onClose={() => setShowTextColor(false)}
                        onSelectColor={onSetTextColor}
                        anchorRef={textColorBtnRef}
                    />
                </div>

                {/* Background color */}
                <div className="relative">
                    <button
                        ref={bgColorBtnRef}
                        onClick={() => setShowBgColor(!showBgColor)}
                        className="rounded-md p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                        title="Fill colour"
                    >
                        <Paintbrush className="h-3.5 w-3.5" />
                    </button>
                    <ColorPickerPopup
                        isOpen={showBgColor}
                        onClose={() => setShowBgColor(false)}
                        onSelectColor={onSetBgColor}
                        anchorRef={bgColorBtnRef}
                    />
                </div>

                <div className="mx-1 h-5 w-px bg-border" />

                {/* Alignment */}
                <button onClick={() => onSetAlign("left")} className={cn("rounded-md p-1.5 transition-colors", selectedCellData?.align === "left" || !selectedCellData?.align ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-muted")} title="Align left">
                    <AlignLeft className="h-3.5 w-3.5" />
                </button>
                <button onClick={() => onSetAlign("center")} className={cn("rounded-md p-1.5 transition-colors", selectedCellData?.align === "center" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-muted")} title="Align centre">
                    <AlignCenter className="h-3.5 w-3.5" />
                </button>
                <button onClick={() => onSetAlign("right")} className={cn("rounded-md p-1.5 transition-colors", selectedCellData?.align === "right" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-muted")} title="Align right">
                    <AlignRight className="h-3.5 w-3.5" />
                </button>

                {/* Spacer to push zoom to right */}
                <div className="flex-1" />

                {/* Zoom Controls */}
                <div className="flex items-center gap-0.5">
                    <button
                        onClick={onZoomOut}
                        disabled={zoom <= zoomLevels[0]}
                        className={cn(
                            "rounded-md p-1.5 transition-colors",
                            zoom <= zoomLevels[0]
                                ? "text-muted-foreground/30 cursor-not-allowed"
                                : "text-muted-foreground hover:text-foreground hover:bg-muted"
                        )}
                        title="Zoom out (Ctrl+−)"
                    >
                        <Minus className="h-3.5 w-3.5" />
                    </button>

                    <div className="relative">
                        <button
                            onClick={() => toggleMenu("zoom")}
                            className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors tabular-nums min-w-[3.5rem] justify-center"
                            title="Zoom level"
                        >
                            {Math.round(zoom * 100)}%
                            <ChevronDown className="h-2.5 w-2.5" />
                        </button>
                        {openMenu === "zoom" && (
                            <div className="absolute right-0 top-full z-50 mt-0.5 min-w-[100px] rounded-lg border border-border bg-background shadow-xl py-1 animate-in fade-in-0 slide-in-from-top-1 duration-150">
                                {zoomLevels.map((level) => (
                                    <button
                                        key={level}
                                        onClick={() => {
                                            onZoomChange(level);
                                            closeMenu();
                                        }}
                                        className={cn(
                                            "flex w-full items-center justify-between px-3 py-1.5 text-xs transition-colors",
                                            level === zoom
                                                ? "bg-primary/10 text-primary font-medium"
                                                : "text-foreground hover:bg-muted"
                                        )}
                                    >
                                        {Math.round(level * 100)}%
                                        {level === 1 && (
                                            <span className="text-[10px] text-muted-foreground ml-2">Ctrl+0</span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <button
                        onClick={onZoomIn}
                        disabled={zoom >= zoomLevels[zoomLevels.length - 1]}
                        className={cn(
                            "rounded-md p-1.5 transition-colors",
                            zoom >= zoomLevels[zoomLevels.length - 1]
                                ? "text-muted-foreground/30 cursor-not-allowed"
                                : "text-muted-foreground hover:text-foreground hover:bg-muted"
                        )}
                        title="Zoom in (Ctrl++)"
                    >
                        <Plus className="h-3.5 w-3.5" />
                    </button>
                </div>
            </div>
        </div>
    );
}
