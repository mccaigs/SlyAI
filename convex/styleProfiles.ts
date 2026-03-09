/**
 * Phase 12 — Style Intelligence v1
 * Convex queries and mutations for user writing style profiles.
 *
 * Rules:
 * - One profile per user (upsert semantics)
 * - Re-analysis overwrites, never versions
 * - Raw writing sample is NEVER stored
 * - Server-authoritative: client never infers style
 */
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

/**
 * Get the current user's style profile.
 * Returns null if not analysed yet.
 */
export const getMyStyleProfile = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();

    if (!user) return null;

    const profile = await ctx.db
      .query("userStyleProfiles")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .first();

    return profile;
  },
});

/**
 * Upsert (create or overwrite) the user's style profile.
 * Called by the server-side analysis endpoint after AI inference.
 * Validates all fields before persistence.
 */
export const upsertStyleProfile = mutation({
  args: {
    writingTone: v.union(
      v.literal("formal"),
      v.literal("semi-formal"),
      v.literal("informal"),
    ),
    academicVoice: v.union(
      v.literal("descriptive"),
      v.literal("analytical"),
      v.literal("argumentative"),
    ),
    sentenceLengthBias: v.union(
      v.literal("short"),
      v.literal("balanced"),
      v.literal("long"),
    ),
    vocabularyComplexity: v.union(
      v.literal("basic"),
      v.literal("intermediate"),
      v.literal("advanced"),
    ),
    formalityLevel: v.number(),
    referencingStyle: v.union(
      v.literal("harvard"),
      v.literal("apa"),
      v.literal("mla"),
      v.literal("chicago"),
      v.literal("none"),
      v.literal("unknown"),
    ),
    accessibilityHints: v.optional(
      v.object({
        prefersBullets: v.optional(v.boolean()),
        prefersShortParagraphs: v.optional(v.boolean()),
        avoidsDenseText: v.optional(v.boolean()),
      })
    ),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthorized: Must be authenticated");
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();

    if (!user) {
      throw new Error("User not found");
    }

    // Clamp formalityLevel to 1–5
    const formalityLevel = Math.max(1, Math.min(5, Math.round(args.formalityLevel)));

    const now = Date.now();
    const analysedAt = new Date().toISOString();

    // Check for existing profile (one per user)
    const existing = await ctx.db
      .query("userStyleProfiles")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .first();

    if (existing) {
      // Overwrite existing profile
      await ctx.db.patch(existing._id, {
        writingTone: args.writingTone,
        academicVoice: args.academicVoice,
        sentenceLengthBias: args.sentenceLengthBias,
        vocabularyComplexity: args.vocabularyComplexity,
        formalityLevel,
        referencingStyle: args.referencingStyle,
        languageVariant: "en-GB" as const,
        accessibilityHints: args.accessibilityHints,
        analysedAt,
        updatedAt: now,
      });
      return existing._id;
    }

    // Create new profile
    const profileId = await ctx.db.insert("userStyleProfiles", {
      userId: user._id,
      writingTone: args.writingTone,
      academicVoice: args.academicVoice,
      sentenceLengthBias: args.sentenceLengthBias,
      vocabularyComplexity: args.vocabularyComplexity,
      formalityLevel,
      referencingStyle: args.referencingStyle,
      languageVariant: "en-GB" as const,
      accessibilityHints: args.accessibilityHints,
      analysedAt,
      createdAt: now,
      updatedAt: now,
    });

    return profileId;
  },
});

/**
 * Delete the user's style profile.
 * User-triggered only. Reversible by re-analysing.
 */
export const deleteMyStyleProfile = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthorized: Must be authenticated");
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();

    if (!user) {
      throw new Error("User not found");
    }

    const existing = await ctx.db
      .query("userStyleProfiles")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .first();

    if (existing) {
      await ctx.db.delete(existing._id);
    }
  },
});
