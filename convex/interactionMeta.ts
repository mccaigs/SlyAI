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
 * Upsert interaction metadata for a chat session.
 * This is a non-blocking optional layer for training/analytics.
 */
export const upsertInteractionMeta = mutation({
  args: {
    sessionId: v.id("chatSessions"),
    messageStartId: v.id("chatMessages"),
    messageEndId: v.id("chatMessages"),
    intent: v.optional(
      v.union(
        v.literal("explain"),
        v.literal("direct_answer"),
        v.literal("worked_solution"),
        v.literal("mixed"),
        v.literal("unknown")
      )
    ),
    urgency: v.optional(
      v.union(
        v.literal("low"),
        v.literal("medium"),
        v.literal("high"),
        v.literal("unknown")
      )
    ),
    subject: v.optional(v.string()),
    educationLevel: v.optional(v.string()),
    trainingEligible: v.boolean(),
    confidenceScore: v.optional(v.number()),
    appKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx);
    const now = Date.now();

    // Verify session belongs to current user
    const session = await ctx.db.get(args.sessionId);
    if (!session) {
      throw new Error("Chat session not found");
    }
    if (session.userId !== user._id) {
      throw new Error("Unauthorized: Session does not belong to you");
    }

    // Check if interaction meta already exists for this session
    const existingMeta = await ctx.db
      .query("chatInteractionMeta")
      .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
      .first();

    if (existingMeta) {
      // Update existing
      await ctx.db.patch(existingMeta._id, {
        messageStartId: args.messageStartId,
        messageEndId: args.messageEndId,
        intent: args.intent,
        urgency: args.urgency,
        subject: args.subject,
        educationLevel: args.educationLevel,
        trainingEligible: args.trainingEligible,
        confidenceScore: args.confidenceScore,
        updatedAt: now,
      });
      return existingMeta._id;
    }

    // Create new
    const metaId = await ctx.db.insert("chatInteractionMeta", {
      sessionId: args.sessionId,
      userId: user._id,
      appKey: args.appKey ?? session.appKey ?? "studentlyai",
      messageStartId: args.messageStartId,
      messageEndId: args.messageEndId,
      intent: args.intent,
      urgency: args.urgency,
      subject: args.subject,
      educationLevel: args.educationLevel,
      trainingEligible: args.trainingEligible,
      confidenceScore: args.confidenceScore,
      createdAt: now,
      updatedAt: now,
    });

    return metaId;
  },
});

/**
 * Rate an interaction (thumbs up/down feedback).
 */
export const rateInteraction = mutation({
  args: {
    interactionMetaId: v.id("chatInteractionMeta"),
    rating: v.union(v.literal(1), v.literal(-1)),
    note: v.optional(v.string()),
    appKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx);
    const now = Date.now();

    // Verify interaction meta exists and belongs to user
    const meta = await ctx.db.get(args.interactionMetaId);
    if (!meta) {
      throw new Error("Interaction metadata not found");
    }
    if (meta.userId !== user._id) {
      throw new Error("Unauthorized: Interaction does not belong to you");
    }

    // Check if feedback already exists
    const existingFeedback = await ctx.db
      .query("chatInteractionFeedback")
      .withIndex("by_interaction", (q) => q.eq("interactionMetaId", args.interactionMetaId))
      .first();

    if (existingFeedback) {
      // Update existing feedback
      await ctx.db.patch(existingFeedback._id, {
        rating: args.rating,
        note: args.note,
      });
      return existingFeedback._id;
    }

    // Create new feedback
    const feedbackId = await ctx.db.insert("chatInteractionFeedback", {
      interactionMetaId: args.interactionMetaId,
      sessionId: meta.sessionId,
      userId: user._id,
      appKey: args.appKey ?? meta.appKey ?? "studentlyai",
      rating: args.rating,
      note: args.note,
      createdAt: now,
    });

    // Update answerAccepted on the meta
    await ctx.db.patch(args.interactionMetaId, {
      answerAccepted: args.rating === 1,
      updatedAt: now,
    });

    return feedbackId;
  },
});

/**
 * Get interaction metadata for a session.
 */
export const getInteractionMeta = query({
  args: {
    sessionId: v.id("chatSessions"),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return null;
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
      return null;
    }

    // Verify session belongs to user
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== user._id) {
      return null;
    }

    const meta = await ctx.db
      .query("chatInteractionMeta")
      .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
      .first();

    if (!meta) {
      return null;
    }

    // Get feedback if exists
    const feedback = await ctx.db
      .query("chatInteractionFeedback")
      .withIndex("by_interaction", (q) => q.eq("interactionMetaId", meta._id))
      .first();

    return {
      ...meta,
      feedback: feedback
        ? {
            rating: feedback.rating,
            note: feedback.note,
            createdAt: feedback.createdAt,
          }
        : null,
    };
  },
});
