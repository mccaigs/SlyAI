/**
 * StudentlyAI Sheets — Clipboard Utilities
 *
 * Handles copy/cut/paste of cell data including:
 * - Single cells
 * - Multi-cell selections (rectangular ranges)
 * - Tab-separated text from external sources
 * - Preserving formatting metadata on paste
 */

import type { CellData } from "./formula-engine";
import { parseCellRef, cellKey } from "./formula-engine";

export interface ClipboardPayload {
    /** Grid of cell data, row-major order. */
    grid: (CellData | null)[][];
    /** Original top-left cell key for relative reference adjustment. */
    originKey: string;
    /** Whether this was a cut (cells should be cleared from source). */
    isCut: boolean;
}

let clipboardPayload: ClipboardPayload | null = null;

export function setClipboard(payload: ClipboardPayload): void {
    clipboardPayload = payload;
}

export function getClipboard(): ClipboardPayload | null {
    return clipboardPayload;
}

export function clearClipboard(): void {
    clipboardPayload = null;
}

/**
 * Build a clipboard payload from a selection range.
 */
export function buildClipboardPayload(
    cells: Record<string, CellData>,
    startKey: string,
    endKey: string,
    isCut: boolean,
): ClipboardPayload {
    const start = parseCellRef(startKey);
    const end = parseCellRef(endKey);
    if (!start || !end) {
        return { grid: [[cells[startKey] || null]], originKey: startKey, isCut };
    }

    const minCol = Math.min(start.col, end.col);
    const maxCol = Math.max(start.col, end.col);
    const minRow = Math.min(start.row, end.row);
    const maxRow = Math.max(start.row, end.row);

    const grid: (CellData | null)[][] = [];
    for (let r = minRow; r <= maxRow; r++) {
        const row: (CellData | null)[] = [];
        for (let c = minCol; c <= maxCol; c++) {
            const key = cellKey(c, r);
            row.push(cells[key] ? { ...cells[key] } : null);
        }
        grid.push(row);
    }

    return {
        grid,
        originKey: cellKey(minCol, minRow),
        isCut,
    };
}

/**
 * Apply a clipboard payload starting at `targetKey`.
 * Returns a new cells map with pasted data.
 */
export function applyClipboardPayload(
    cells: Record<string, CellData>,
    payload: ClipboardPayload,
    targetKey: string,
): Record<string, CellData> {
    const target = parseCellRef(targetKey);
    if (!target) return cells;

    const newCells = { ...cells };

    for (let r = 0; r < payload.grid.length; r++) {
        for (let c = 0; c < payload.grid[r].length; c++) {
            const destKey = cellKey(target.col + c, target.row + r);
            const srcCell = payload.grid[r][c];
            if (srcCell) {
                newCells[destKey] = {
                    ...srcCell,
                    // For cut operations, formulas should keep their original form
                    // For copy, we could adjust relative refs (future enhancement)
                };
            }
        }
    }

    return newCells;
}

/**
 * Parse tab-separated text (from external paste) into cells.
 */
export function parseExternalPaste(
    text: string,
    targetKey: string,
): Record<string, CellData> {
    const target = parseCellRef(targetKey);
    if (!target) return {};

    const newCells: Record<string, CellData> = {};
    const rows = text.split("\n").filter((r) => r.length > 0);

    for (let r = 0; r < rows.length; r++) {
        const cols = rows[r].split("\t");
        for (let c = 0; c < cols.length; c++) {
            const value = cols[c].trim();
            if (value) {
                const key = cellKey(target.col + c, target.row + r);
                newCells[key] = {
                    value,
                    rawValue: value,
                };
            }
        }
    }

    return newCells;
}

/**
 * Convert a selection of cells to tab-separated text for clipboard.
 */
export function cellsToTSV(
    cells: Record<string, CellData>,
    startKey: string,
    endKey: string,
): string {
    const start = parseCellRef(startKey);
    const end = parseCellRef(endKey);
    if (!start || !end) {
        return cells[startKey]?.value || "";
    }

    const minCol = Math.min(start.col, end.col);
    const maxCol = Math.max(start.col, end.col);
    const minRow = Math.min(start.row, end.row);
    const maxRow = Math.max(start.row, end.row);

    const rows: string[] = [];
    for (let r = minRow; r <= maxRow; r++) {
        const cols: string[] = [];
        for (let c = minCol; c <= maxCol; c++) {
            cols.push(cells[cellKey(c, r)]?.value || "");
        }
        rows.push(cols.join("\t"));
    }
    return rows.join("\n");
}
