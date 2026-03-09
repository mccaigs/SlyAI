/**
 * Phase 13 — StudentlyAI Writer v1
 * Convex queries and mutations for writer documents.
 *
 * Rules:
 * - One owner per document (no collaboration)
 * - Content is Tiptap JSON (stringified)
 * - Server-authoritative: client sends intent, server persists
 * - Deleting a document is permanent
 * - Documents are linked to Files system
 */
import { query, mutation, type MutationCtx, type QueryCtx } from "./_generated/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { requireCurrentUser } from "./users";

const WRITER_FILE_MIME_TYPE = "application/vnd.studently.writer+json";
const WRITER_FILE_SUFFIX = ".studently-writer.json";

function normaliseTitle(title: string): string {
  const cleaned = title
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "")
    .trim()
    .replace(/\s+/g, " ");
  return cleaned || "Untitled Document";
}

function toWriterFilename(title: string): string {
  return `${normaliseTitle(title)}${WRITER_FILE_SUFFIX}`;
}

function contentSizeBytes(content: string): number {
  return new TextEncoder().encode(content).length;
}

async function createWriterFile(
  ctx: MutationCtx,
  userId: Id<"users">,
  title: string,
  content: string,
  createdAt: number
) {
  return await ctx.db.insert("files", {
    userId,
    filename: toWriterFilename(title),
    mimeType: WRITER_FILE_MIME_TYPE,
    size: contentSizeBytes(content),
    createdAt,
  });
}

async function syncWriterFile(
  ctx: MutationCtx,
  userId: Id<"users">,
  title: string,
  content: string,
  existingFileId: Id<"files"> | undefined,
  createdAt: number
) {
  const filename = toWriterFilename(title);
  const size = contentSizeBytes(content);

  if (!existingFileId) {
    return await ctx.db.insert("files", {
      userId,
      filename,
      mimeType: WRITER_FILE_MIME_TYPE,
      size,
      createdAt,
    });
  }

  const existingFile = await ctx.db.get(existingFileId);
  if (!existingFile || existingFile.userId !== userId) {
    return await ctx.db.insert("files", {
      userId,
      filename,
      mimeType: WRITER_FILE_MIME_TYPE,
      size,
      createdAt,
    });
  }

  await ctx.db.patch(existingFileId, {
    filename,
    mimeType: WRITER_FILE_MIME_TYPE,
    size,
  });

  return existingFileId;
}

/**
 * List all writer documents for the current user, newest first.
 */
export const listMyDocuments = query({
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
      .query("writerDocuments")
      .withIndex("by_user_updatedAt", (q) => q.eq("userId", user._id))
      .collect();

    return docs.sort((a, b) => b.updatedAt - a.updatedAt);
  },
});

/**
 * Get a single writer document by ID.
 * Returns null if not found or not owned by current user.
 */
export const getDocument = query({
  args: { documentId: v.id("writerDocuments") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();

    if (!user) return null;

    const doc = await ctx.db.get(args.documentId);
    if (!doc || doc.userId !== user._id) return null;

    return doc;
  },
});

/**
 * Create a new writer document.
 * Returns the new document ID.
 */
export const createDocument = mutation({
  args: {
    title: v.string(),
    content: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);

    const now = Date.now();
    const title = normaliseTitle(args.title || "Untitled Document");
    const defaultContent = JSON.stringify({
      type: "doc",
      content: [{ type: "paragraph" }],
    });
    const content = args.content || defaultContent;
    const fileId = await createWriterFile(ctx, user._id, title, content, now);

    const docId = await ctx.db.insert("writerDocuments", {
      userId: user._id,
      fileId,
      title,
      content,
      wordCount: 0,
      createdAt: now,
      updatedAt: now,
    });

    return docId;
  },
});

/**
 * Update document title.
 */
export const updateTitle = mutation({
  args: {
    documentId: v.id("writerDocuments"),
    title: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);

    const doc = await ctx.db.get(args.documentId);
    if (!doc || doc.userId !== user._id) throw new Error("Document not found");
    const title = normaliseTitle(args.title);

    await ctx.db.patch(args.documentId, {
      title,
      updatedAt: Date.now(),
    });

    if (doc.fileId) {
      const file = await ctx.db.get(doc.fileId);
      if (file && file.userId === user._id) {
        await ctx.db.patch(doc.fileId, {
          filename: toWriterFilename(title),
        });
      }
    }
  },
});

/**
 * Update document content (autosave target).
 * Accepts stringified Tiptap JSON and word count.
 */
export const updateContent = mutation({
  args: {
    documentId: v.id("writerDocuments"),
    content: v.string(),
    wordCount: v.number(),
  },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);

    const doc = await ctx.db.get(args.documentId);
    if (!doc || doc.userId !== user._id) throw new Error("Document not found");
    const now = Date.now();
    const fileId = await syncWriterFile(
      ctx,
      user._id,
      doc.title,
      args.content,
      doc.fileId,
      now
    );

    await ctx.db.patch(args.documentId, {
      fileId,
      content: args.content,
      wordCount: args.wordCount,
      updatedAt: now,
    });
  },
});

/**
 * Delete a writer document.
 */
export const deleteDocument = mutation({
  args: { documentId: v.id("writerDocuments") },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);

    const doc = await ctx.db.get(args.documentId);
    if (!doc || doc.userId !== user._id) throw new Error("Document not found");

    if (doc.fileId) {
      const file = await ctx.db.get(doc.fileId);
      if (file && file.userId === user._id) {
        await ctx.db.delete(doc.fileId);
      }
    }

    await ctx.db.delete(args.documentId);
  },
});
