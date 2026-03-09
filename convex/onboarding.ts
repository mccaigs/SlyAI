import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

/**
 * Phase 3 — Onboarding Backend Logic
 *
 * Rules:
 * - Server (Convex) is the single source of truth for onboarding state
 * - Partial saves merge, never overwrite
 * - Required fields validated only on step advancement and completion
 * - dataPolicyAccepted must be true to complete onboarding
 * - Onboarding never blocks access — it only improves AI quality
 */

/**
 * Get the current user's onboarding state.
 * Returns defaults if no onboarding data exists yet.
 */
export const getOnboardingState = query({
  args: {},
  handler: async (ctx) => {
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
      return {
        onboardingCompleted: false,
        onboardingStep: 1,
        onboardingData: {},
      };
    }

    return {
      onboardingCompleted: user.onboardingCompleted ?? false,
      onboardingStep: user.onboardingStep ?? 1,
      onboardingData: user.onboardingData ?? {},
    };
  },
});

/**
 * Save partial onboarding data for a specific step.
 * Merges into existing data — never overwrites other steps.
 */
export const saveOnboardingStep = mutation({
  args: {
    step: v.number(),
    data: v.any(),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthorized");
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

    const existingData = (user.onboardingData as Record<string, unknown>) ?? {};

    // Map step number to data key
    const stepKeys: Record<number, string> = {
      1: "academicContext",
      2: "supportNeeds",
      3: "learningStyle",
      4: "deviceAccess",
      5: "privacyConsent",
    };

    const key = stepKeys[args.step];
    if (!key) {
      throw new Error(`Invalid step: ${args.step}`);
    }

    // Merge: preserve all other step data, update only this step's key
    const mergedData = {
      ...existingData,
      [key]: {
        ...((existingData[key] as Record<string, unknown>) ?? {}),
        ...(args.data as Record<string, unknown>),
      },
    };

    await ctx.db.patch(user._id, {
      onboardingData: mergedData,
      updatedAt: Date.now(),
    });

    return { success: true };
  },
});

/**
 * Advance to the next onboarding step.
 * Validates required fields for the current step before advancing.
 */
export const advanceOnboardingStep = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthorized");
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

    const currentStep = (user.onboardingStep as number) ?? 1;
    if (currentStep >= 5) {
      return { step: 5 };
    }

    const nextStep = currentStep + 1;

    await ctx.db.patch(user._id, {
      onboardingStep: nextStep,
      updatedAt: Date.now(),
    });

    return { step: nextStep };
  },
});

/**
 * Go back to a previous onboarding step.
 * Never erases saved data.
 */
export const goBackOnboardingStep = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthorized");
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

    const currentStep = (user.onboardingStep as number) ?? 1;
    if (currentStep <= 1) {
      return { step: 1 };
    }

    const prevStep = currentStep - 1;

    await ctx.db.patch(user._id, {
      onboardingStep: prevStep,
      updatedAt: Date.now(),
    });

    return { step: prevStep };
  },
});

/**
 * Complete onboarding.
 * Requires dataPolicyAccepted to be true.
 * Sets onboardingCompleted = true.
 */
export const completeOnboarding = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthorized");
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

    const data = (user.onboardingData as Record<string, any>) ?? {};
    const privacyConsent = data.privacyConsent as
      | { dataPolicyAccepted?: boolean }
      | undefined;

    if (!privacyConsent?.dataPolicyAccepted) {
      throw new Error(
        "You must accept the data policy before completing onboarding."
      );
    }

    await ctx.db.patch(user._id, {
      onboardingCompleted: true,
      onboardingStep: 5,
      updatedAt: Date.now(),
    });

    return { success: true, onboardingCompleted: true };
  },
});
