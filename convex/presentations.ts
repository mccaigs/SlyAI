/**
 * Phase 14 — StudentlyAI Presentations v1
 * Convex queries and mutations for presentations.
 *
 * Rules:
 * - One owner per presentation (no collaboration)
 * - Data is JSON stringified (slides array with objects)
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
  return cleaned || "Untitled Presentation";
}

const DEFAULT_PRESENTATION_DATA = JSON.stringify({
  slides: [
    {
      id: "slide-1",
      objects: [
        {
          id: "obj-title",
          type: "text",
          x: 80,
          y: 160,
          width: 800,
          height: 80,
          content: "Untitled Presentation",
          fontSize: 44,
          fontWeight: "bold",
          textAlign: "center",
          color: "#ffffff",
        },
        {
          id: "obj-subtitle",
          type: "text",
          x: 160,
          y: 280,
          width: 640,
          height: 48,
          content: "Click to add subtitle",
          fontSize: 24,
          fontWeight: "normal",
          textAlign: "center",
          color: "#a1a1aa",
        },
      ],
      background: "#18181b",
      layout: "title",
    },
  ],
  activeSlideId: "slide-1",
});

function assertValidPresentationData(data: string) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(data);
  } catch {
    throw new Error("Invalid presentation data");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Invalid presentation data");
  }

  const root = parsed as {
    slides?: unknown;
    activeSlideId?: unknown;
  };

  if (!Array.isArray(root.slides) || typeof root.activeSlideId !== "string") {
    throw new Error("Invalid presentation data");
  }
}

/**
 * List all presentations for the current user, newest first.
 */
export const listMyPresentations = query({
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
      .query("presentations")
      .withIndex("by_user_updatedAt", (q) => q.eq("userId", user._id))
      .collect();

    return docs.sort((a, b) => b.updatedAt - a.updatedAt);
  },
});

/**
 * Get a single presentation by ID.
 */
export const getPresentation = query({
  args: { presentationId: v.id("presentations") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();

    if (!user) return null;

    const doc = await ctx.db.get(args.presentationId);
    if (!doc || doc.userId !== user._id) return null;

    return doc;
  },
});

/**
 * Create a new presentation.
 */
export const createPresentation = mutation({
  args: {
    title: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const now = Date.now();
    const title = normaliseTitle(args.title || "Untitled Presentation");

    const docId = await ctx.db.insert("presentations", {
      userId: user._id,
      title,
      data: DEFAULT_PRESENTATION_DATA,
      theme: "dark",
      createdAt: now,
      updatedAt: now,
    });

    return docId;
  },
});

/**
 * Update presentation title.
 */
export const updateTitle = mutation({
  args: {
    presentationId: v.id("presentations"),
    title: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const doc = await ctx.db.get(args.presentationId);
    if (!doc || doc.userId !== user._id) throw new Error("Presentation not found");

    await ctx.db.patch(args.presentationId, {
      title: normaliseTitle(args.title),
      updatedAt: Date.now(),
    });
  },
});

/**
 * Update presentation data (autosave target).
 */
export const updateData = mutation({
  args: {
    presentationId: v.id("presentations"),
    data: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const doc = await ctx.db.get(args.presentationId);
    if (!doc || doc.userId !== user._id) throw new Error("Presentation not found");
    assertValidPresentationData(args.data);

    await ctx.db.patch(args.presentationId, {
      data: args.data,
      updatedAt: Date.now(),
    });
  },
});

/**
 * Update presentation theme.
 */
export const updateTheme = mutation({
  args: {
    presentationId: v.id("presentations"),
    theme: v.union(v.literal("light"), v.literal("dark")),
  },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const doc = await ctx.db.get(args.presentationId);
    if (!doc || doc.userId !== user._id) throw new Error("Presentation not found");

    await ctx.db.patch(args.presentationId, {
      theme: args.theme,
      updatedAt: Date.now(),
    });
  },
});

/**
 * Delete a presentation.
 */
export const deletePresentation = mutation({
  args: { presentationId: v.id("presentations") },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const doc = await ctx.db.get(args.presentationId);
    if (!doc || doc.userId !== user._id) throw new Error("Presentation not found");
    await ctx.db.delete(args.presentationId);
  },
});
