import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

/**
 * Internal helper to get authenticated user
 */
async function getAuthenticatedUser(ctx: any) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new Error("Unauthorized: Must be authenticated");
  }

  let user = await ctx.db
    .query("users")
    .withIndex("by_subject", (q: any) => q.eq("subject", identity.subject))
    .first();

  if (!user && identity.email) {
    user = await ctx.db
      .query("users")
      .withIndex("by_email", (q: any) => q.eq("email", identity.email))
      .first();
  }

  if (!user) {
    throw new Error("User not found. Please complete registration first.");
  }

  return user;
}

/**
 * Create a new assignment submission for plagiarism/AI detection.
 */
export const createAssignmentSubmission = mutation({
  args: {
    contentText: v.optional(v.string()),
    contentFileId: v.optional(v.id("_storage")),
    contentHash: v.string(),
    wordCount: v.optional(v.number()),
    subject: v.optional(v.string()),
    educationLevel: v.optional(v.string()),
    language: v.optional(v.string()),
    appKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx);
    const now = Date.now();

    // Must have either contentText or contentFileId
    if (!args.contentText && !args.contentFileId) {
      throw new Error("Must provide either contentText or contentFileId");
    }

    const submissionId = await ctx.db.insert("assignmentSubmissions", {
      userId: user._id,
      appKey: args.appKey ?? "studentlyai",
      contentText: args.contentText,
      contentFileId: args.contentFileId,
      contentHash: args.contentHash,
      wordCount: args.wordCount,
      subject: args.subject,
      educationLevel: args.educationLevel,
      language: args.language,
      createdAt: now,
      updatedAt: now,
    });

    return submissionId;
  },
});

/**
 * Update assignment submission with analysis results.
 */
export const updateAssignmentResults = mutation({
  args: {
    submissionId: v.id("assignmentSubmissions"),
    plagiarismScore: v.optional(v.number()),
    aiLikelihoodScore: v.optional(v.number()),
    reportJson: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx);
    const now = Date.now();

    const submission = await ctx.db.get(args.submissionId);
    if (!submission) {
      throw new Error("Submission not found");
    }

    if (submission.userId !== user._id) {
      throw new Error("Unauthorized: Submission does not belong to you");
    }

    await ctx.db.patch(args.submissionId, {
      plagiarismScore: args.plagiarismScore,
      aiLikelihoodScore: args.aiLikelihoodScore,
      reportJson: args.reportJson,
      updatedAt: now,
    });

    return { success: true };
  },
});

/**
 * List assignment submissions for the current user.
 */
export const listMySubmissions = query({
  args: {
    limit: v.optional(v.number()),
    appKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return [];
    }

    let user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();

    if (!user && identity.email) {
      user = await ctx.db
        .query("users")
        .withIndex("by_email", (q) => q.eq("email", identity.email))
        .first();
    }

    if (!user) {
      return [];
    }

    const limit = args.limit ?? 50;

    const submissions = await ctx.db
      .query("assignmentSubmissions")
      .withIndex("by_user_createdAt", (q) => q.eq("userId", user._id))
      .order("desc")
      .take(limit);

    // Filter by appKey if provided
    const filtered = args.appKey
      ? submissions.filter((s) => s.appKey === args.appKey)
      : submissions;

    return filtered.map((sub) => ({
      _id: sub._id,
      contentHash: sub.contentHash,
      wordCount: sub.wordCount,
      subject: sub.subject,
      educationLevel: sub.educationLevel,
      language: sub.language,
      plagiarismScore: sub.plagiarismScore,
      aiLikelihoodScore: sub.aiLikelihoodScore,
      createdAt: sub.createdAt,
      updatedAt: sub.updatedAt,
    }));
  },
});

/**
 * Get a single assignment submission with full details.
 */
export const getSubmission = query({
  args: {
    submissionId: v.id("assignmentSubmissions"),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthorized: Must be authenticated");
    }

    let user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();

    if (!user && identity.email) {
      user = await ctx.db
        .query("users")
        .withIndex("by_email", (q) => q.eq("email", identity.email))
        .first();
    }

    if (!user) {
      throw new Error("User not found");
    }

    const submission = await ctx.db.get(args.submissionId);
    if (!submission) {
      throw new Error("Submission not found");
    }

    if (submission.userId !== user._id) {
      throw new Error("Unauthorized: Submission does not belong to you");
    }

    return submission;
  },
});

/**
 * Delete an assignment submission.
 */
export const deleteSubmission = mutation({
  args: {
    submissionId: v.id("assignmentSubmissions"),
  },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx);

    const submission = await ctx.db.get(args.submissionId);
    if (!submission) {
      throw new Error("Submission not found");
    }

    if (submission.userId !== user._id) {
      throw new Error("Unauthorized: Submission does not belong to you");
    }

    await ctx.db.delete(args.submissionId);

    return { success: true };
  },
});
