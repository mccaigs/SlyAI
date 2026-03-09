import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { Id } from "./_generated/dataModel";

/**
 * Internal mutation to write audit log entries
 * Called by admin mutations to record all changes
 * 
 * Audit logs are immutable - no updates or deletes allowed
 */
export const writeAuditLog = internalMutation({
  args: {
    adminUserId: v.id("users"),
    adminEmail: v.optional(v.string()),
    action: v.string(),
    targetType: v.string(),
    targetId: v.string(),
    summary: v.string(),
    metadata: v.any(),
    success: v.boolean(),
    errorMessage: v.optional(v.string()),
    ipAddress: v.optional(v.string()),
    userAgent: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const auditLogId = await ctx.db.insert("adminAuditLog", {
      adminUserId: args.adminUserId,
      adminEmail: args.adminEmail,
      action: args.action,
      targetType: args.targetType,
      targetId: args.targetId,
      summary: args.summary,
      metadata: args.metadata,
      success: args.success,
      errorMessage: args.errorMessage,
      ipAddress: args.ipAddress,
      userAgent: args.userAgent,
      createdAt: Date.now(),
    });

    return auditLogId;
  },
});

/**
 * Helper to get admin user info for audit logging
 */
export async function getAdminUserInfo(
  ctx: { db: any; auth: any }
): Promise<{ userId: Id<"users">; email?: string } | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    return null;
  }

  const user = await ctx.db
    .query("users")
    .withIndex("by_subject", (q: any) => q.eq("subject", identity.subject))
    .first();

  if (!user) {
    return null;
  }

  return {
    userId: user._id,
    email: user.email,
  };
}

/**
 * Helper to check if user has required admin role
 */
export async function requireAdminRole(
  ctx: { db: any; auth: any },
  allowedRoles: ("ADMIN" | "SUPERADMIN")[] = ["ADMIN", "SUPERADMIN"]
): Promise<{ userId: Id<"users">; email?: string; role: string }> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new Error("Unauthorized: No authentication");
  }

  const user = await ctx.db
    .query("users")
    .withIndex("by_subject", (q: any) => q.eq("subject", identity.subject))
    .first();

  if (!user) {
    throw new Error("Unauthorized: User not found");
  }

  if (!allowedRoles.includes(user.role)) {
    throw new Error(
      `Unauthorized: Requires ${allowedRoles.join(" or ")} role, but user has ${user.role}`
    );
  }

  return {
    userId: user._id,
    email: user.email,
    role: user.role,
  };
}
