"use client";

/**
 * StudentlyAI Sheets — Bottom Sheet Tabs
 *
 * Google Sheets-style tab bar at the bottom of the editor with:
 * - Multiple sheet tabs
 * - Active tab highlighting
 * - Inline rename on double-click
 * - Add new sheet button
 * - Delete sheet (with confirmation for last sheet)
 * - Right-click context menu
 */

import { useState, useRef, useEffect, useCallback } from "react";
import { Plus, Trash2, Pencil, Copy, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SheetData } from "@/lib/sheets/formula-engine";

interface SheetTabsProps {
    sheets: SheetData[];
    activeSheetId: string;
    onSwitchSheet: (sheetId: string) => void;
    onAddSheet: () => void;
    onDeleteSheet: (sheetId: string) => void;
    onRenameSheet: (sheetId: string, name: string) => void;
    onDuplicateSheet: (sheetId: string) => void;
}

export function SheetTabs({
    sheets,
    activeSheetId,
    onSwitchSheet,
    onAddSheet,
    onDeleteSheet,
    onRenameSheet,
    onDuplicateSheet,
}: SheetTabsProps) {
    const [renamingId, setRenamingId] = useState<string | null>(null);
    const [renameValue, setRenameValue] = useState("");
    const [contextMenu, setContextMenu] = useState<{ x: number; y: number; sheetId: string } | null>(null);
    const renameInputRef = useRef<HTMLInputElement>(null);
    const contextMenuRef = useRef<HTMLDivElement>(null);
    const scrollRef = useRef<HTMLDivElement>(null);

    // Focus rename input
    useEffect(() => {
        if (renamingId && renameInputRef.current) {
            renameInputRef.current.focus();
            renameInputRef.current.select();
        }
    }, [renamingId]);

    // Close context menu on outside click
    useEffect(() => {
        if (!contextMenu) return;
        const handler = (e: MouseEvent) => {
            if (contextMenuRef.current && !contextMenuRef.current.contains(e.target as Node)) {
                setContextMenu(null);
            }
        };
        document.addEventListener("mousedown", handler);
        return () => document.removeEventListener("mousedown", handler);
    }, [contextMenu]);

    const handleStartRename = useCallback((sheetId: string) => {
        const sheet = sheets.find((s) => s.id === sheetId);
        if (sheet) {
            setRenamingId(sheetId);
            setRenameValue(sheet.name);
        }
    }, [sheets]);

    const handleCommitRename = useCallback(() => {
        if (renamingId && renameValue.trim()) {
            onRenameSheet(renamingId, renameValue.trim());
        }
        setRenamingId(null);
    }, [renamingId, renameValue, onRenameSheet]);

    const handleContextMenu = useCallback((e: React.MouseEvent, sheetId: string) => {
        e.preventDefault();
        setContextMenu({ x: e.clientX, y: e.clientY, sheetId });
    }, []);

    const scrollTabs = useCallback((direction: "left" | "right") => {
        if (scrollRef.current) {
            scrollRef.current.scrollBy({
                left: direction === "left" ? -200 : 200,
                behavior: "smooth",
            });
        }
    }, []);

    return (
        <div className="flex items-center border-t border-border shrink-0 bg-card/30">
            {/* Add sheet button */}
            <button
                onClick={onAddSheet}
                className="shrink-0 rounded-none border-r border-border p-2 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                title="Add sheet"
            >
                <Plus className="h-4 w-4" />
            </button>

            {/* Scroll buttons if tabs overflow */}
            <button
                onClick={() => scrollTabs("left")}
                className="shrink-0 p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                title="Scroll left"
            >
                <ChevronLeft className="h-3.5 w-3.5" />
            </button>

            {/* Sheet tabs scrollable area */}
            <div ref={scrollRef} className="flex-1 flex items-center gap-0 overflow-x-auto scrollbar-none">
                {sheets.map((sheet) => {
                    const isActive = sheet.id === activeSheetId;
                    const isRenaming = renamingId === sheet.id;

                    return (
                        <div
                            key={sheet.id}
                            className={cn(
                                "group relative flex items-center shrink-0 border-r border-border transition-colors cursor-pointer",
                                isActive
                                    ? "bg-background text-foreground border-t-2 border-t-primary -mt-px"
                                    : "bg-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50"
                            )}
                            onClick={() => !isRenaming && onSwitchSheet(sheet.id)}
                            onDoubleClick={() => handleStartRename(sheet.id)}
                            onContextMenu={(e) => handleContextMenu(e, sheet.id)}
                        >
                            {isRenaming ? (
                                <input
                                    ref={renameInputRef}
                                    type="text"
                                    value={renameValue}
                                    onChange={(e) => setRenameValue(e.target.value)}
                                    onBlur={handleCommitRename}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter") handleCommitRename();
                                        if (e.key === "Escape") setRenamingId(null);
                                    }}
                                    className="w-24 bg-transparent px-3 py-1.5 text-xs font-medium outline-none border-b-2 border-primary"
                                    onClick={(e) => e.stopPropagation()}
                                />
                            ) : (
                                <span className="px-3 py-1.5 text-xs font-medium select-none whitespace-nowrap">
                                    {sheet.name}
                                </span>
                            )}

                            {/* Delete button (only on hover, not for last sheet) */}
                            {sheets.length > 1 && !isRenaming && (
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onDeleteSheet(sheet.id);
                                    }}
                                    className="opacity-0 group-hover:opacity-100 absolute right-0.5 top-1/2 -translate-y-1/2 rounded p-0.5 hover:bg-destructive/10 hover:text-destructive transition-all"
                                    title="Delete sheet"
                                >
                                    <Trash2 className="h-3 w-3" />
                                </button>
                            )}
                        </div>
                    );
                })}
            </div>

            <button
                onClick={() => scrollTabs("right")}
                className="shrink-0 p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                title="Scroll right"
            >
                <ChevronRight className="h-3.5 w-3.5" />
            </button>

            {/* Context menu */}
            {contextMenu && (
                <div
                    ref={contextMenuRef}
                    className="fixed z-[100] min-w-[160px] rounded-lg border border-border bg-background shadow-xl py-1 animate-in fade-in-0 duration-100"
                    style={{ left: contextMenu.x, top: contextMenu.y }}
                >
                    <button
                        className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-foreground hover:bg-muted transition-colors"
                        onClick={() => {
                            handleStartRename(contextMenu.sheetId);
                            setContextMenu(null);
                        }}
                    >
                        <Pencil className="w-3.5 h-3.5" /> Rename
                    </button>
                    <button
                        className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-foreground hover:bg-muted transition-colors"
                        onClick={() => {
                            onDuplicateSheet(contextMenu.sheetId);
                            setContextMenu(null);
                        }}
                    >
                        <Copy className="w-3.5 h-3.5" /> Duplicate
                    </button>
                    {sheets.length > 1 && (
                        <>
                            <div className="my-1 h-px bg-border" />
                            <button
                                className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-destructive hover:bg-destructive/10 transition-colors"
                                onClick={() => {
                                    onDeleteSheet(contextMenu.sheetId);
                                    setContextMenu(null);
                                }}
                            >
                                <Trash2 className="w-3.5 h-3.5" /> Delete
                            </button>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
