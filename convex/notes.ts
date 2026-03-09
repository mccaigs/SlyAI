import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireCurrentUser } from "./users";

/**
 * List all notes for the current user, sorted by most recently updated.
 */
export const listMyNotes = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();
    if (!user) return [];

    const notes = await ctx.db
      .query("notes")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect();

    return notes.sort((a, b) => b.updatedAt - a.updatedAt);
  },
});

/**
 * Get a single note by ID (must be owned by current user).
 */
export const getNote = query({
  args: { noteId: v.id("notes") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();
    if (!user) return null;

    const note = await ctx.db.get(args.noteId);
    if (!note || note.userId !== user._id) return null;

    return note;
  },
});

/**
 * Create a new note.
 */
export const createNote = mutation({
  args: {
    title: v.string(),
    content: v.optional(v.string()),
    workspaceId: v.optional(v.id("workspaces")),
  },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);

    const title = args.title.trim();
    if (!title) throw new Error("Title is required");

    const now = Date.now();
    const noteId = await ctx.db.insert("notes", {
      userId: user._id,
      title,
      content: args.content?.trim() || "",
      workspaceId: args.workspaceId,
      createdAt: now,
      updatedAt: now,
    });

    return await ctx.db.get(noteId);
  },
});

/**
 * Update an existing note (owner only).
 */
export const updateNote = mutation({
  args: {
    noteId: v.id("notes"),
    title: v.optional(v.string()),
    content: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);

    const note = await ctx.db.get(args.noteId);
    if (!note || note.userId !== user._id) {
      throw new Error("Note not found");
    }

    const patch: Record<string, unknown> = { updatedAt: Date.now() };
    if (args.title !== undefined) {
      const title = args.title.trim();
      if (!title) throw new Error("Title is required");
      patch.title = title;
    }
    if (args.content !== undefined) {
      patch.content = args.content;
    }

    await ctx.db.patch(args.noteId, patch);
    return await ctx.db.get(args.noteId);
  },
});

/**
 * List notes belonging to a specific workspace (user must own the notes).
 */
export const listByWorkspace = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();
    if (!user) return [];

    const notes = await ctx.db
      .query("notes")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .collect();

    // Only return notes owned by this user
    return notes
      .filter((n) => n.userId === user._id)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  },
});

/**
 * Delete a note (owner only).
 */
export const deleteNote = mutation({
  args: { noteId: v.id("notes") },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);

    const note = await ctx.db.get(args.noteId);
    if (!note || note.userId !== user._id) {
      throw new Error("Note not found");
    }

    await ctx.db.delete(args.noteId);
    return { success: true };
  },
});
