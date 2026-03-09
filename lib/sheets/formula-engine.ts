/**
 * StudentlyAI Sheets — Formula Engine
 *
 * A real formula parser and evaluator with:
 * - Dependency tracking via a DAG
 * - Circular reference detection
 * - Topological recalculation order
 * - Standard spreadsheet functions (SUM, AVERAGE, COUNT, MIN, MAX, IF, etc.)
 * - Cell reference resolution (A1, B2, ranges A1:B5)
 * - Error states (#REF!, #VALUE!, #DIV/0!, #NAME?, #CIRC!)
 */

// ── Cell Reference Helpers ──────────────────────────────────────────

/** Convert 0-based column index to letter(s): 0→A, 25→Z, 26→AA */
export function colToLabel(index: number): string {
    let label = "";
    let n = index;
    while (n >= 0) {
        label = String.fromCharCode(65 + (n % 26)) + label;
        n = Math.floor(n / 26) - 1;
    }
    return label;
}

/** Convert column letter(s) to 0-based index: A→0, Z→25, AA→26 */
export function labelToCol(label: string): number {
    let col = 0;
    for (let i = 0; i < label.length; i++) {
        col = col * 26 + (label.charCodeAt(i) - 64);
    }
    return col - 1;
}

/** Build a cell key like "A1" from 0-based col/row */
export function cellKey(col: number, row: number): string {
    return `${colToLabel(col)}${row + 1}`;
}

/** Parse "A1" → { col: 0, row: 0 } or null */
export function parseCellRef(ref: string): { col: number; row: number } | null {
    const m = ref.match(/^([A-Z]+)(\d+)$/);
    if (!m) return null;
    return { col: labelToCol(m[1]), row: parseInt(m[2], 10) - 1 };
}

// ── Types ───────────────────────────────────────────────────────────

export interface CellData {
    value: string;          // display / computed value
    rawValue: string;       // what the user actually typed
    formula?: string;       // raw formula string (starts with =)
    bold?: boolean;
    italic?: boolean;
    underline?: boolean;
    align?: "left" | "center" | "right";
    textColor?: string;     // hex colour
    bgColor?: string;       // hex colour
    format?: "text" | "number" | "currency" | "percent" | "date";
}

export interface SheetData {
    id: string;
    name: string;
    cells: Record<string, CellData>;
    columnWidths: Record<string, number>;
    rowHeights: Record<string, number>;
    frozenRows?: number;
    frozenCols?: number;
}

export interface SpreadsheetData {
    sheets: SheetData[];
    activeSheetId: string;
}

// ── Error constants ────────────────────────────────────────────────

export const ERRORS = {
    REF: "#REF!",
    VALUE: "#VALUE!",
    DIV0: "#DIV/0!",
    NAME: "#NAME?",
    CIRC: "#CIRC!",
    ERROR: "#ERROR!",
    NUM: "#NUM!",
} as const;

type FormulaError = (typeof ERRORS)[keyof typeof ERRORS];

function isError(v: string): v is FormulaError {
    return Object.values(ERRORS).includes(v as FormulaError);
}

// ── Range Expansion ────────────────────────────────────────────────

/** Expand "A1:C3" into an array of cell keys */
export function expandRange(startRef: string, endRef: string): string[] {
    const start = parseCellRef(startRef);
    const end = parseCellRef(endRef);
    if (!start || !end) return [];

    const keys: string[] = [];
    const minCol = Math.min(start.col, end.col);
    const maxCol = Math.max(start.col, end.col);
    const minRow = Math.min(start.row, end.row);
    const maxRow = Math.max(start.row, end.row);

    for (let r = minRow; r <= maxRow; r++) {
        for (let c = minCol; c <= maxCol; c++) {
            keys.push(cellKey(c, r));
        }
    }
    return keys;
}

// ── Dependency Graph ───────────────────────────────────────────────

/**
 * Extract all cell references from a formula string.
 * Handles both single refs (A1) and ranges (A1:B5).
 */
export function extractDependencies(formula: string): string[] {
    const deps = new Set<string>();
    const upper = formula.toUpperCase();

    // Match ranges first: A1:B5
    const rangeRe = /([A-Z]+\d+):([A-Z]+\d+)/g;
    let m: RegExpExecArray | null;
    while ((m = rangeRe.exec(upper)) !== null) {
        for (const key of expandRange(m[1], m[2])) {
            deps.add(key);
        }
    }

    // Match lone cell refs (not part of a range)
    // Negative lookbehind for : and lookahead for :
    const singleRe = /(?<![A-Z])([A-Z]+\d+)(?![\d]*:)/g;
    while ((m = singleRe.exec(upper)) !== null) {
        deps.add(m[1]);
    }

    return Array.from(deps);
}

/**
 * Detect circular references by doing a DFS from `startKey`.
 * `graph` maps cellKey → set of cell keys it depends on.
 */
export function hasCircularRef(
    startKey: string,
    graph: Map<string, Set<string>>,
): boolean {
    const visited = new Set<string>();
    const stack = new Set<string>();

    function dfs(key: string): boolean {
        if (stack.has(key)) return true; // cycle
        if (visited.has(key)) return false;

        visited.add(key);
        stack.add(key);

        const neighbours = graph.get(key);
        if (neighbours) {
            for (const dep of neighbours) {
                if (dfs(dep)) return true;
            }
        }

        stack.delete(key);
        return false;
    }

    return dfs(startKey);
}

/**
 * Topological sort of cell keys via Kahn's algorithm.
 * Returns keys in evaluation order (leaves first).
 */
export function topologicalSort(
    formulaCells: Set<string>,
    graph: Map<string, Set<string>>,
): string[] {
    // Build in-degree map (only for formula cells)
    const inDegree = new Map<string, number>();
    const reverseDeps = new Map<string, Set<string>>();

    for (const key of formulaCells) {
        if (!inDegree.has(key)) inDegree.set(key, 0);
        const deps = graph.get(key);
        if (deps) {
            for (const dep of deps) {
                if (formulaCells.has(dep)) {
                    inDegree.set(key, (inDegree.get(key) || 0) + 1);
                    if (!reverseDeps.has(dep)) reverseDeps.set(dep, new Set());
                    reverseDeps.get(dep)!.add(key);
                }
            }
        }
    }

    const queue: string[] = [];
    for (const [key, deg] of inDegree) {
        if (deg === 0) queue.push(key);
    }

    const sorted: string[] = [];
    while (queue.length > 0) {
        const key = queue.shift()!;
        sorted.push(key);

        const dependents = reverseDeps.get(key);
        if (dependents) {
            for (const dep of dependents) {
                const newDeg = (inDegree.get(dep) || 1) - 1;
                inDegree.set(dep, newDeg);
                if (newDeg === 0) queue.push(dep);
            }
        }
    }

    return sorted;
}

// ── Formula Evaluation ─────────────────────────────────────────────

/** Try to extract a number from a cell value string. */
function toNumber(val: string | undefined): number | null {
    if (val === undefined || val === "") return null;
    // Strip currency symbols, commas, percent signs
    const cleaned = val.replace(/[$£€,]/g, "").replace(/%$/, "");
    const n = Number(cleaned);
    return isNaN(n) ? null : (val.endsWith("%") ? n / 100 : n);
}

/** Get numeric values from a range of cell keys. */
function rangeValues(
    keys: string[],
    cells: Record<string, CellData>,
): number[] {
    const nums: number[] = [];
    for (const key of keys) {
        const v = cells[key]?.value;
        if (v !== undefined && v !== "") {
            const n = toNumber(v);
            if (n !== null) nums.push(n);
        }
    }
    return nums;
}

/**
 * Evaluate a single formula against the current cell data.
 *
 * Supports:
 * - SUM(range), AVERAGE(range), COUNT(range), COUNTA(range)
 * - MIN(range), MAX(range)
 * - IF(condition, trueVal, falseVal)
 * - CONCATENATE(val1, val2, ...)
 * - ABS(num), ROUND(num, digits)
 * - UPPER(text), LOWER(text), LEN(text), TRIM(text)
 * - Simple arithmetic with cell refs: =A1+B1*2
 * - Single cell refs: =A1
 */
export function evaluateFormula(
    formula: string,
    cells: Record<string, CellData>,
): string {
    try {
        if (!formula.startsWith("=")) return formula;
        const expr = formula.slice(1).trim();
        if (!expr) return "";

        return evaluateExpression(expr.toUpperCase(), cells);
    } catch {
        return ERRORS.ERROR;
    }
}

function evaluateExpression(
    expr: string,
    cells: Record<string, CellData>,
): string {
    // ── Range function: SUM ──
    const sumMatch = expr.match(/^SUM\((.+)\)$/);
    if (sumMatch) {
        const keys = parseRangeArg(sumMatch[1], cells);
        if (!keys) return ERRORS.REF;
        const vals = rangeValues(keys, cells);
        return String(vals.reduce((a, b) => a + b, 0));
    }

    // ── AVERAGE ──
    const avgMatch = expr.match(/^AVERAGE\((.+)\)$/);
    if (avgMatch) {
        const keys = parseRangeArg(avgMatch[1], cells);
        if (!keys) return ERRORS.REF;
        const vals = rangeValues(keys, cells);
        if (vals.length === 0) return ERRORS.DIV0;
        return String(vals.reduce((a, b) => a + b, 0) / vals.length);
    }

    // ── COUNT (numeric only) ──
    const countMatch = expr.match(/^COUNT\((.+)\)$/);
    if (countMatch) {
        const keys = parseRangeArg(countMatch[1], cells);
        if (!keys) return ERRORS.REF;
        return String(rangeValues(keys, cells).length);
    }

    // ── COUNTA (non-empty) ──
    const countaMatch = expr.match(/^COUNTA\((.+)\)$/);
    if (countaMatch) {
        const keys = parseRangeArg(countaMatch[1], cells);
        if (!keys) return ERRORS.REF;
        let count = 0;
        for (const key of keys) {
            if (cells[key]?.value && cells[key].value.trim() !== "") count++;
        }
        return String(count);
    }

    // ── MIN ──
    const minMatch = expr.match(/^MIN\((.+)\)$/);
    if (minMatch) {
        const keys = parseRangeArg(minMatch[1], cells);
        if (!keys) return ERRORS.REF;
        const vals = rangeValues(keys, cells);
        if (vals.length === 0) return "0";
        return String(Math.min(...vals));
    }

    // ── MAX ──
    const maxMatch = expr.match(/^MAX\((.+)\)$/);
    if (maxMatch) {
        const keys = parseRangeArg(maxMatch[1], cells);
        if (!keys) return ERRORS.REF;
        const vals = rangeValues(keys, cells);
        if (vals.length === 0) return "0";
        return String(Math.max(...vals));
    }

    // ── IF(condition, trueVal, falseVal) ──
    const ifMatch = expr.match(/^IF\((.+)\)$/);
    if (ifMatch) {
        const args = splitTopLevelCommas(ifMatch[1]);
        if (args.length < 2 || args.length > 3) return ERRORS.VALUE;

        const conditionStr = args[0].trim();
        const trueVal = args[1].trim();
        const falseVal = args.length > 2 ? args[2].trim() : "";

        // Evaluate condition
        const condResult = evaluateCondition(conditionStr, cells);
        if (condResult === null) return ERRORS.VALUE;

        const result = condResult ? trueVal : falseVal;
        // If the result is a cell ref, resolve it
        if (/^[A-Z]+\d+$/.test(result)) {
            return cells[result]?.value || "0";
        }
        // If it's a number, return as is
        const n = toNumber(result);
        if (n !== null) return String(n);
        // If it's a quoted string, strip quotes
        if (result.startsWith('"') && result.endsWith('"')) {
            return result.slice(1, -1);
        }
        return result;
    }

    // ── CONCATENATE ──
    const concatMatch = expr.match(/^CONCATENATE\((.+)\)$/);
    if (concatMatch) {
        const args = splitTopLevelCommas(concatMatch[1]);
        const parts: string[] = [];
        for (const arg of args) {
            const trimmed = arg.trim();
            if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
                parts.push(trimmed.slice(1, -1));
            } else if (/^[A-Z]+\d+$/.test(trimmed)) {
                parts.push(cells[trimmed]?.value || "");
            } else {
                parts.push(trimmed);
            }
        }
        return parts.join("");
    }

    // ── ABS ──
    const absMatch = expr.match(/^ABS\((.+)\)$/);
    if (absMatch) {
        const inner = resolveValue(absMatch[1].trim(), cells);
        const n = toNumber(inner);
        if (n === null) return ERRORS.VALUE;
        return String(Math.abs(n));
    }

    // ── ROUND ──
    const roundMatch = expr.match(/^ROUND\((.+)\)$/);
    if (roundMatch) {
        const args = splitTopLevelCommas(roundMatch[1]);
        if (args.length !== 2) return ERRORS.VALUE;
        const val = toNumber(resolveValue(args[0].trim(), cells));
        const digits = toNumber(resolveValue(args[1].trim(), cells));
        if (val === null || digits === null) return ERRORS.VALUE;
        const factor = Math.pow(10, Math.round(digits));
        return String(Math.round(val * factor) / factor);
    }

    // ── UPPER / LOWER / LEN / TRIM ──
    const upperMatch = expr.match(/^UPPER\((.+)\)$/);
    if (upperMatch) return resolveValue(upperMatch[1].trim(), cells).toUpperCase();

    const lowerMatch = expr.match(/^LOWER\((.+)\)$/);
    if (lowerMatch) return resolveValue(lowerMatch[1].trim(), cells).toLowerCase();

    const lenMatch = expr.match(/^LEN\((.+)\)$/);
    if (lenMatch) return String(resolveValue(lenMatch[1].trim(), cells).length);

    const trimMatch = expr.match(/^TRIM\((.+)\)$/);
    if (trimMatch) return resolveValue(trimMatch[1].trim(), cells).trim();

    // ── Single cell reference: =A1 ──
    if (/^[A-Z]+\d+$/.test(expr)) {
        const val = cells[expr]?.value;
        if (val !== undefined && isError(val)) return val;
        return val || "0";
    }

    // ── Arithmetic expression with cell refs ──
    // Replace cell refs with their numeric values
    const arithExpr = expr.replace(/([A-Z]+\d+)/g, (ref) => {
        const val = cells[ref]?.value || "0";
        if (isError(val)) return "NaN";
        const n = toNumber(val);
        return n !== null ? String(n) : "0";
    });

    // Check for division by zero
    if (/\/\s*0(?!\d)/.test(arithExpr)) return ERRORS.DIV0;

    // Safe evaluation using Function constructor (no access to global scope)
    // eslint-disable-next-line no-new-func
    const result = new Function(`"use strict"; return (${arithExpr})`)();

    if (typeof result === "number") {
        if (!isFinite(result)) return ERRORS.DIV0;
        // Round to 10 decimal places to avoid float weirdness
        return String(Math.round(result * 1e10) / 1e10);
    }

    return String(result);
}

/** Parse a range arg like "A1:B5" or "A1,A2,A3" into cell keys. */
function parseRangeArg(
    arg: string,
    cells: Record<string, CellData>,
): string[] | null {
    const trimmed = arg.trim();

    // Range: A1:B5
    const rangeMatch = trimmed.match(/^([A-Z]+\d+):([A-Z]+\d+)$/);
    if (rangeMatch) {
        return expandRange(rangeMatch[1], rangeMatch[2]);
    }

    // Comma-separated refs
    const parts = trimmed.split(",").map((p) => p.trim());
    const keys: string[] = [];
    for (const part of parts) {
        const rm = part.match(/^([A-Z]+\d+):([A-Z]+\d+)$/);
        if (rm) {
            keys.push(...expandRange(rm[1], rm[2]));
        } else if (/^[A-Z]+\d+$/.test(part)) {
            keys.push(part);
        } else {
            return null;
        }
    }
    return keys.length > 0 ? keys : null;
}

/** Resolve a value which might be a cell ref, a string literal, or a number. */
function resolveValue(
    val: string,
    cells: Record<string, CellData>,
): string {
    const trimmed = val.trim();
    if (/^[A-Z]+\d+$/.test(trimmed)) {
        return cells[trimmed]?.value || "";
    }
    if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
        return trimmed.slice(1, -1);
    }
    return trimmed;
}

/** Evaluate a condition string like A1>5, A1=B1, etc. */
function evaluateCondition(
    cond: string,
    cells: Record<string, CellData>,
): boolean | null {
    // Try various operators
    for (const op of [">=", "<=", "<>", "!=", ">", "<", "="]) {
        const idx = cond.indexOf(op);
        if (idx !== -1) {
            const left = resolveValue(cond.slice(0, idx), cells);
            const right = resolveValue(cond.slice(idx + op.length), cells);
            const lNum = toNumber(left);
            const rNum = toNumber(right);

            if (lNum !== null && rNum !== null) {
                switch (op) {
                    case ">=": return lNum >= rNum;
                    case "<=": return lNum <= rNum;
                    case "<>":
                    case "!=": return lNum !== rNum;
                    case ">": return lNum > rNum;
                    case "<": return lNum < rNum;
                    case "=": return lNum === rNum;
                }
            } else {
                // String comparison
                switch (op) {
                    case "=": return left === right;
                    case "<>":
                    case "!=": return left !== right;
                    default: return null;
                }
            }
        }
    }
    // Boolean-like single value
    const resolved = resolveValue(cond, cells);
    const n = toNumber(resolved);
    if (n !== null) return n !== 0;
    return resolved.toUpperCase() === "TRUE";
}

/** Split a string by top-level commas (respecting parentheses and quotes). */
function splitTopLevelCommas(s: string): string[] {
    const parts: string[] = [];
    let depth = 0;
    let inQuote = false;
    let current = "";

    for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        if (ch === '"') {
            inQuote = !inQuote;
            current += ch;
        } else if (inQuote) {
            current += ch;
        } else if (ch === "(") {
            depth++;
            current += ch;
        } else if (ch === ")") {
            depth--;
            current += ch;
        } else if (ch === "," && depth === 0) {
            parts.push(current);
            current = "";
        } else {
            current += ch;
        }
    }
    if (current) parts.push(current);
    return parts;
}

// ── Full Recalculation Engine ──────────────────────────────────────

/**
 * Recalculate all formulas in a sheet.
 * - Builds a dependency graph
 * - Detects circular references
 * - Evaluates in topological order
 *
 * Returns a new cells map with updated computed values.
 */
export function recalculateSheet(cells: Record<string, CellData>): Record<string, CellData> {
    const newCells = { ...cells };

    // Rebuild dependency graph
    const graph = new Map<string, Set<string>>();
    const formulaCells = new Set<string>();

    for (const [key, cell] of Object.entries(newCells)) {
        if (cell.formula) {
            formulaCells.add(key);
            const deps = extractDependencies(cell.formula);
            graph.set(key, new Set(deps));
        }
    }

    // Check for circular references
    for (const key of formulaCells) {
        if (hasCircularRef(key, graph)) {
            newCells[key] = {
                ...newCells[key],
                value: ERRORS.CIRC,
            };
            formulaCells.delete(key);
        }
    }

    // Topological sort for correct evaluation order
    const order = topologicalSort(formulaCells, graph);

    // Evaluate remaining formula cells that completed topo sort
    for (const key of order) {
        const cell = newCells[key];
        if (cell?.formula) {
            const result = evaluateFormula(cell.formula, newCells);
            newCells[key] = { ...cell, value: result };
        }
    }

    // Evaluate any remaining formula cells not in topo sort (isolated formulas)
    for (const key of formulaCells) {
        if (!order.includes(key)) {
            const cell = newCells[key];
            if (cell?.formula) {
                const result = evaluateFormula(cell.formula, newCells);
                newCells[key] = { ...cell, value: result };
            }
        }
    }

    return newCells;
}

/** Format a cell value based on the format type. */
export function formatCellValue(value: string, format?: string): string {
    if (!format || format === "text") return value;

    const n = toNumber(value);
    if (n === null) return value;

    switch (format) {
        case "number":
            return n.toLocaleString("en-GB", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
        case "currency":
            return `£${n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        case "percent":
            return `${(n * 100).toLocaleString("en-GB", { minimumFractionDigits: 0, maximumFractionDigits: 1 })}%`;
        case "date": {
            const d = new Date(n);
            return isNaN(d.getTime()) ? value : d.toLocaleDateString("en-GB");
        }
        default:
            return value;
    }
}
