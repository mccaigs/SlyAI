import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const MAX_FILE_SIZE = 20 * 1024 * 1024;

const ALLOWED_FILE_TYPES: Record<string, string[]> = {
  pdf: ["application/pdf"],
  docx: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  txt: ["text/plain"],
  md: ["text/markdown", "text/plain"],
};

function getNormalizedExtension(filename: string) {
  const trimmedFilename = filename.trim();
  const lastDotIndex = trimmedFilename.lastIndexOf(".");

  if (lastDotIndex <= 0 || lastDotIndex === trimmedFilename.length - 1) {
    return null;
  }

  return trimmedFilename.slice(lastDotIndex + 1).trim().toLowerCase();
}

function validateUploadMetadata(args: {
  filename: string;
  mimeType: string;
  size: number;
}) {
  const filename = args.filename.trim();
  const mimeType = args.mimeType.trim().toLowerCase();
  const extension = getNormalizedExtension(filename);

  if (!filename) {
    throw new Error("Invalid file name.");
  }

  if (!extension || !(extension in ALLOWED_FILE_TYPES)) {
    throw new Error("Unsupported file extension. Allowed: PDF, DOCX, TXT, MD.");
  }

  if (!mimeType) {
    throw new Error("Missing file type.");
  }

  if (!ALLOWED_FILE_TYPES[extension].includes(mimeType)) {
    throw new Error("Unsupported file type. Allowed: PDF, DOCX, TXT, MD.");
  }

  if (!Number.isFinite(args.size) || args.size <= 0) {
    throw new Error("Invalid file size.");
  }

  if (args.size > MAX_FILE_SIZE) {
    throw new Error("File too large. Max size is 20 MB.");
  }

  return {
    filename,
    mimeType,
    size: args.size,
  };
}

/**
 * List all files for the current user, newest first.
 */
export const listMyFiles = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return [];
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();

    if (!user) {
      return [];
    }

    const files = await ctx.db
      .query("files")
      .withIndex("by_user_createdAt", (q) => q.eq("userId", user._id))
      .collect();

    return files.sort((a, b) => b.createdAt - a.createdAt);
  },
});

/**
 * Generate an upload URL for Convex _storage.
 */
export const generateUploadUrl = mutation({
  args: {
    filename: v.string(),
    mimeType: v.string(),
    size: v.number(),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthorized");
    }

    validateUploadMetadata(args);

    return await ctx.storage.generateUploadUrl();
  },
});

/**
 * Save file metadata after a successful upload to _storage.
 */
export const saveFile = mutation({
  args: {
    storageId: v.id("_storage"),
    filename: v.string(),
    mimeType: v.string(),
    size: v.number(),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthorized");
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();

    if (!user) {
      throw new Error("User not found");
    }

    const validatedFile = validateUploadMetadata(args);

    const fileId = await ctx.db.insert("files", {
      userId: user._id,
      storageId: args.storageId,
      filename: validatedFile.filename,
      mimeType: validatedFile.mimeType,
      size: validatedFile.size,
      createdAt: Date.now(),
    });

    return fileId;
  },
});

/**
 * Get a short-lived download URL for a file.
 */
export const getFileUrl = query({
  args: { fileId: v.id("files") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return null;
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();

    if (!user) {
      return null;
    }

    const file = await ctx.db.get(args.fileId);
    if (!file || file.userId !== user._id) {
      return null;
    }

    if (!file.storageId) {
      return null;
    }

    const url = await ctx.storage.getUrl(file.storageId);
    return url;
  },
});

/**
 * Delete a file (metadata + storage blob).
 */
export const deleteFile = mutation({
  args: { fileId: v.id("files") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthorized");
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();

    if (!user) {
      throw new Error("User not found");
    }

    const file = await ctx.db.get(args.fileId);
    if (!file || file.userId !== user._id) {
      throw new Error("File not found");
    }

    const linkedWriterDocs = await ctx.db
      .query("writerDocuments")
      .withIndex("by_fileId", (q) => q.eq("fileId", args.fileId))
      .collect();

    for (const doc of linkedWriterDocs) {
      if (doc.userId === user._id) {
        await ctx.db.delete(doc._id);
      }
    }

    if (file.storageId) {
      await ctx.storage.delete(file.storageId);
    }
    await ctx.db.delete(args.fileId);
  },
});
