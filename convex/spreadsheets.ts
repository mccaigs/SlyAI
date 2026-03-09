/**
 * Phase 14 — StudentlyAI Sheets v1
 * Convex queries and mutations for spreadsheets.
 *
 * Rules:
 * - One owner per spreadsheet (no collaboration)
 * - Data is JSON stringified (sheets array with cells)
 * - Server-authoritative: client sends intent, server persists
 */
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { requireCurrentUser } from "./users";

function normaliseTitle(title: string): string {
  const cleaned = title
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "")
    .trim()
    .replace(/\s+/g, " ");
  return cleaned || "Untitled Spreadsheet";
}

const DEFAULT_SHEET_DATA = JSON.stringify({
  sheets: [
    {
      id: "sheet-1",
      name: "Sheet 1",
      cells: {},
      columnWidths: {},
      rowHeights: {},
    },
  ],
  activeSheetId: "sheet-1",
});

function assertValidSpreadsheetData(data: string) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(data);
  } catch {
    throw new Error("Invalid spreadsheet data");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Invalid spreadsheet data");
  }

  const root = parsed as {
    sheets?: unknown;
    activeSheetId?: unknown;
  };

  if (!Array.isArray(root.sheets) || typeof root.activeSheetId !== "string") {
    throw new Error("Invalid spreadsheet data");
  }
}

/**
 * List all spreadsheets for the current user, newest first.
 */
export const listMySpreadsheets = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();

    if (!user) return [];

    const docs = await ctx.db
      .query("spreadsheets")
      .withIndex("by_user_updatedAt", (q) => q.eq("userId", user._id))
      .collect();

    return docs.sort((a, b) => b.updatedAt - a.updatedAt);
  },
});

/**
 * Get a single spreadsheet by ID.
 */
export const getSpreadsheet = query({
  args: { spreadsheetId: v.id("spreadsheets") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();

    if (!user) return null;

    const doc = await ctx.db.get(args.spreadsheetId);
    if (!doc || doc.userId !== user._id) return null;

    return doc;
  },
});

/**
 * Create a new spreadsheet.
 */
export const createSpreadsheet = mutation({
  args: {
    title: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const now = Date.now();
    const title = normaliseTitle(args.title || "Untitled Spreadsheet");

    const docId = await ctx.db.insert("spreadsheets", {
      userId: user._id,
      title,
      data: DEFAULT_SHEET_DATA,
      createdAt: now,
      updatedAt: now,
    });

    return docId;
  },
});

/**
 * Update spreadsheet title.
 */
export const updateTitle = mutation({
  args: {
    spreadsheetId: v.id("spreadsheets"),
    title: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const doc = await ctx.db.get(args.spreadsheetId);
    if (!doc || doc.userId !== user._id) throw new Error("Spreadsheet not found");

    await ctx.db.patch(args.spreadsheetId, {
      title: normaliseTitle(args.title),
      updatedAt: Date.now(),
    });
  },
});

/**
 * Update spreadsheet data (autosave target).
 */
export const updateData = mutation({
  args: {
    spreadsheetId: v.id("spreadsheets"),
    data: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const doc = await ctx.db.get(args.spreadsheetId);
    if (!doc || doc.userId !== user._id) throw new Error("Spreadsheet not found");
    assertValidSpreadsheetData(args.data);

    await ctx.db.patch(args.spreadsheetId, {
      data: args.data,
      updatedAt: Date.now(),
    });
  },
});

/**
 * Delete a spreadsheet.
 */
export const deleteSpreadsheet = mutation({
  args: { spreadsheetId: v.id("spreadsheets") },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const doc = await ctx.db.get(args.spreadsheetId);
    if (!doc || doc.userId !== user._id) throw new Error("Spreadsheet not found");
    await ctx.db.delete(args.spreadsheetId);
  },
});
