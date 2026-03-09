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
 * Record explicit consent for data usage.
 * Consent records are immutable - new records are created for each consent action.
 */
export const recordConsent = mutation({
  args: {
    sourceType: v.union(v.literal("chat"), v.literal("assignment")),
    sourceId: v.string(),
    consentGiven: v.boolean(),
    consentVersion: v.string(),
    appKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx);
    const now = Date.now();

    // Verify the source exists and belongs to user
    if (args.sourceType === "chat") {
      const session = await ctx.db.get(args.sourceId as any) as { userId: any } | null;
      if (!session) {
        throw new Error("Chat session not found");
      }
      if (session.userId !== user._id) {
        throw new Error("Unauthorized: Session does not belong to you");
      }
    } else if (args.sourceType === "assignment") {
      const submission = await ctx.db.get(args.sourceId as any) as { userId: any } | null;
      if (!submission) {
        throw new Error("Assignment submission not found");
      }
      if (submission.userId !== user._id) {
        throw new Error("Unauthorized: Submission does not belong to you");
      }
    }

    // Create immutable consent record
    const consentId = await ctx.db.insert("dataUsageConsent", {
      userId: user._id,
      appKey: args.appKey ?? "studentlyai",
      sourceType: args.sourceType,
      sourceId: args.sourceId,
      consentScope: "model_training",
      consentGiven: args.consentGiven,
      consentVersion: args.consentVersion,
      recordedAt: now,
    });

    // If this is a chat session, update the interaction meta's trainingEligible flag
    if (args.sourceType === "chat") {
      const meta = await ctx.db
        .query("chatInteractionMeta")
        .withIndex("by_session", (q) => q.eq("sessionId", args.sourceId as any))
        .first();

      if (meta) {
        await ctx.db.patch(meta._id, {
          trainingEligible: args.consentGiven,
          updatedAt: now,
        });
      }
    }

    return consentId;
  },
});

/**
 * Get the latest consent record for a specific source.
 */
export const getConsentForSource = query({
  args: {
    sourceType: v.union(v.literal("chat"), v.literal("assignment")),
    sourceId: v.string(),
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

    // Get all consent records for this source, ordered by recordedAt desc
    const consents = await ctx.db
      .query("dataUsageConsent")
      .withIndex("by_source", (q) =>
        q.eq("sourceType", args.sourceType).eq("sourceId", args.sourceId)
      )
      .collect();

    // Filter to only user's consents and get the latest
    const userConsents = consents
      .filter((c) => c.userId === user._id)
      .sort((a, b) => b.recordedAt - a.recordedAt);

    if (userConsents.length === 0) {
      return null;
    }

    const latest = userConsents[0];
    return {
      _id: latest._id,
      sourceType: latest.sourceType,
      sourceId: latest.sourceId,
      consentScope: latest.consentScope,
      consentGiven: latest.consentGiven,
      consentVersion: latest.consentVersion,
      recordedAt: latest.recordedAt,
    };
  },
});

/**
 * List all consent records for the current user.
 */
export const listMyConsents = query({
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

    const limit = args.limit ?? 100;

    const consents = await ctx.db
      .query("dataUsageConsent")
      .withIndex("by_user_recordedAt", (q) => q.eq("userId", user._id))
      .order("desc")
      .take(limit);

    // Filter by appKey if provided
    const filtered = args.appKey
      ? consents.filter((c) => c.appKey === args.appKey)
      : consents;

    return filtered.map((c) => ({
      _id: c._id,
      sourceType: c.sourceType,
      sourceId: c.sourceId,
      consentScope: c.consentScope,
      consentGiven: c.consentGiven,
      consentVersion: c.consentVersion,
      recordedAt: c.recordedAt,
    }));
  },
});
