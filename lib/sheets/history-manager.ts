/**
 * StudentlyAI Sheets — History Manager (Undo / Redo)
 *
 * Maintains a stack-based history of spreadsheet states.
 * Each snapshot stores the full sheet state for simplicity
 * (not diff-based — acceptable for the typical data size).
 */

import type { SpreadsheetData } from "./formula-engine";

export interface HistoryManager {
    /** Push a new state snapshot onto the undo stack. */
    push(state: SpreadsheetData): void;
    /** Undo: go back one step. Returns the previous state, or null. */
    undo(): SpreadsheetData | null;
    /** Redo: go forward one step. Returns the next state, or null. */
    redo(): SpreadsheetData | null;
    /** Whether undo is available. */
    canUndo(): boolean;
    /** Whether redo is available. */
    canRedo(): boolean;
    /** Clear all history. */
    clear(): void;
}

const MAX_HISTORY = 100;

export function createHistoryManager(
    initialState: SpreadsheetData,
): HistoryManager {
    // undoStack holds previous states; redoStack holds states after undo
    const undoStack: string[] = [];
    const redoStack: string[] = [];
    let currentState = JSON.stringify(initialState);

    return {
        push(state: SpreadsheetData) {
            const json = JSON.stringify(state);
            if (json === currentState) return; // no change
            undoStack.push(currentState);
            currentState = json;
            redoStack.length = 0; // clear redo on new action
            // Limit stack size
            if (undoStack.length > MAX_HISTORY) {
                undoStack.shift();
            }
        },

        undo(): SpreadsheetData | null {
            if (undoStack.length === 0) return null;
            redoStack.push(currentState);
            currentState = undoStack.pop()!;
            return JSON.parse(currentState);
        },

        redo(): SpreadsheetData | null {
            if (redoStack.length === 0) return null;
            undoStack.push(currentState);
            currentState = redoStack.pop()!;
            return JSON.parse(currentState);
        },

        canUndo() {
            return undoStack.length > 0;
        },

        canRedo() {
            return redoStack.length > 0;
        },

        clear() {
            undoStack.length = 0;
            redoStack.length = 0;
        },
    };
}
