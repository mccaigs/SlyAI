// convex/admin.ts
import { ConvexError, v } from "convex/values";
import { action, internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";

// Internal query to get user role by auth subject
export const getUserRoleBySubject = internalQuery({
  args: { subject: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", args.subject))
      .first();
    return user ? { role: user.role, userId: user._id } : null;
  },
});

// Internal query to check if any admin exists
export const checkAdminExists = internalQuery({
  args: {},
  handler: async (ctx) => {
    const existingAdmin = await ctx.db
      .query("users")
      .filter((q) =>
        q.or(
          q.eq(q.field("role"), "ADMIN"),
          q.eq(q.field("role"), "SUPERADMIN")
        )
      )
      .first();
    return existingAdmin !== null;
  },
});

/**
 * Create an admin user.
 * 
 * NOTE: This function has been updated to work with Clerk auth.
 * The actual user creation happens via Clerk API; this function
 * creates the corresponding Convex user record.
 * 
 * Call this from a protected admin UI or server action.
 */
export const createAdminUser = action({
  args: {
    email: v.string(),
    name: v.optional(v.string()),
    callerSubject: v.string(), // Pass the authenticated user's subject
  },
  handler: async (ctx, args) => {
    const { email, name, callerSubject } = args;

    // Verify caller is an admin
    const callerInfo = await ctx.runQuery(internal.admin.getUserRoleBySubject, {
      subject: callerSubject
    });

    if (!callerInfo) {
      throw new ConvexError("Not authenticated");
    }

    if (callerInfo.role !== "ADMIN" && callerInfo.role !== "SUPERADMIN") {
      throw new ConvexError("Not authorized - admin access required");
    }

    // TODO: Create user via Clerk API and then create Convex user record
    // For now, this is a placeholder that will be implemented with Clerk
    throw new ConvexError("Admin creation via Clerk not yet implemented. Use Clerk dashboard.");
  },
});

/**
 * Bootstrap action to create the first admin user.
 * This should only be called once when setting up the system.
 * 
 * IMPORTANT: Remove or disable this after creating the first admin!
 * 
 * NOTE: With Clerk, use the Clerk dashboard or API to create the first admin.
 */
export const bootstrapFirstAdmin = action({
  args: {
    email: v.string(),
    name: v.optional(v.string()),
    bootstrapSecret: v.string(), // Simple protection - set via env var
  },
  handler: async (ctx, args) => {
    const { email, name, bootstrapSecret } = args;

    // Simple protection - require a secret to bootstrap
    // Set BOOTSTRAP_SECRET in your environment
    const expectedSecret = process.env.BOOTSTRAP_SECRET;
    if (!expectedSecret || bootstrapSecret !== expectedSecret) {
      throw new ConvexError("Invalid bootstrap secret");
    }

    // Check if any admin users already exist
    const adminExists = await ctx.runQuery(internal.admin.checkAdminExists, {});
    if (adminExists) {
      throw new ConvexError("Admin user already exists. Use createAdminUser instead.");
    }

    // TODO: Create first admin via Clerk API
    // For now, this is a placeholder that will be implemented with Clerk
    throw new ConvexError("Bootstrap via Clerk not yet implemented. Use Clerk dashboard to create first admin.");
  },
});
