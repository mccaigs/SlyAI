import { v } from "convex/values";
import { mutation } from "../_generated/server";
import { requireAdminRole } from "../adminAuditLog";
import { internal } from "../_generated/api";

/**
 * Promote user from USER to ADMIN
 * 
 * Guardrails:
 * - Requires SUPERADMIN role only
 * - Cannot modify own role (lockout prevention)
 * - Target user must exist
 * - Idempotent (no-op doesn't spam audit log)
 * 
 * Phase 4.4 - User role management (highest risk)
 */
export const promoteUserToAdmin = mutation({
  args: {
    targetUserId: v.id("users"),
  },
  handler: async (ctx, args) => {
    // Step 1: Authorization check - SUPERADMIN ONLY
    let admin;
    try {
      admin = await requireAdminRole(ctx, ["SUPERADMIN"]);
    } catch (error) {
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: "unknown" as any,
        adminEmail: undefined,
        action: "user.promoteRole",
        targetType: "User",
        targetId: args.targetUserId,
        summary: `Unauthorized attempt to promote user ${args.targetUserId} to ADMIN`,
        metadata: { targetUserId: args.targetUserId, fromRole: "USER", toRole: "ADMIN" },
        success: false,
        errorMessage: error instanceof Error ? error.message : "Unauthorized",
      });
      throw error;
    }

    // Step 2: GUARDRAIL - Prevent self-modification
    if (admin.userId === args.targetUserId) {
      const errorMessage = "Cannot modify your own role. This prevents accidental lockout.";
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "user.promoteRole",
        targetType: "User",
        targetId: args.targetUserId,
        summary: `Failed to promote user: ${errorMessage}`,
        metadata: { targetUserId: args.targetUserId, fromRole: "USER", toRole: "ADMIN" },
        success: false,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    // Step 3: Find the target user
    const targetUser = await ctx.db.get(args.targetUserId);

    if (!targetUser) {
      const errorMessage = `User not found: ${args.targetUserId}`;
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "user.promoteRole",
        targetType: "User",
        targetId: args.targetUserId,
        summary: `Failed to promote user: ${errorMessage}`,
        metadata: { targetUserId: args.targetUserId },
        success: false,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    // Step 4: Check for no-op (idempotency)
    if (targetUser.role === "ADMIN") {
      return {
        success: true,
        message: `User ${targetUser.email || targetUser._id} is already an ADMIN`,
        noChange: true,
      };
    }

    // Step 5: Validate current role is USER
    if (targetUser.role !== "USER") {
      const errorMessage = `Cannot promote ${targetUser.role} to ADMIN. User must be USER role.`;
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "user.promoteRole",
        targetType: "User",
        targetId: args.targetUserId,
        summary: `Failed to promote user ${targetUser.email || args.targetUserId}: ${errorMessage}`,
        metadata: {
          targetUserId: args.targetUserId,
          targetEmail: targetUser.email,
          currentRole: targetUser.role,
        },
        success: false,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    // Step 6: Perform the mutation
    const previousRole = targetUser.role;
    await ctx.db.patch(args.targetUserId, {
      role: "ADMIN",
      updatedAt: Date.now(),
    });

    // Step 7: Write success audit log
    const summary = `Promoted user ${targetUser.email || args.targetUserId} from USER to ADMIN`;

    await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "user.promoteRole",
      targetType: "User",
      targetId: args.targetUserId,
      summary,
      metadata: {
        targetUserId: args.targetUserId,
        targetEmail: targetUser.email,
        fromRole: previousRole,
        toRole: "ADMIN",
      },
      success: true,
      errorMessage: undefined,
    });

    return {
      success: true,
      message: summary,
      noChange: false,
    };
  },
});

/**
 * Demote admin from ADMIN to USER
 * 
 * Guardrails:
 * - Requires SUPERADMIN role only
 * - Cannot modify own role (lockout prevention)
 * - Target user must exist
 * - Idempotent (no-op doesn't spam audit log)
 * 
 * Phase 4.4 - User role management (highest risk)
 */
export const demoteAdminToUser = mutation({
  args: {
    targetUserId: v.id("users"),
  },
  handler: async (ctx, args) => {
    // Step 1: Authorization check - SUPERADMIN ONLY
    let admin;
    try {
      admin = await requireAdminRole(ctx, ["SUPERADMIN"]);
    } catch (error) {
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: "unknown" as any,
        adminEmail: undefined,
        action: "user.demoteRole",
        targetType: "User",
        targetId: args.targetUserId,
        summary: `Unauthorized attempt to demote user ${args.targetUserId} to USER`,
        metadata: { targetUserId: args.targetUserId, fromRole: "ADMIN", toRole: "USER" },
        success: false,
        errorMessage: error instanceof Error ? error.message : "Unauthorized",
      });
      throw error;
    }

    // Step 2: GUARDRAIL - Prevent self-modification
    if (admin.userId === args.targetUserId) {
      const errorMessage = "Cannot modify your own role. This prevents accidental lockout.";
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "user.demoteRole",
        targetType: "User",
        targetId: args.targetUserId,
        summary: `Failed to demote user: ${errorMessage}`,
        metadata: { targetUserId: args.targetUserId, fromRole: "ADMIN", toRole: "USER" },
        success: false,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    // Step 3: Find the target user
    const targetUser = await ctx.db.get(args.targetUserId);

    if (!targetUser) {
      const errorMessage = `User not found: ${args.targetUserId}`;
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "user.demoteRole",
        targetType: "User",
        targetId: args.targetUserId,
        summary: `Failed to demote user: ${errorMessage}`,
        metadata: { targetUserId: args.targetUserId },
        success: false,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    // Step 4: Check for no-op (idempotency)
    if (targetUser.role === "USER") {
      return {
        success: true,
        message: `User ${targetUser.email || targetUser._id} is already a USER`,
        noChange: true,
      };
    }

    // Step 5: Validate current role is ADMIN
    if (targetUser.role !== "ADMIN") {
      const errorMessage = `Cannot demote ${targetUser.role} to USER. User must be ADMIN role.`;
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "user.demoteRole",
        targetType: "User",
        targetId: args.targetUserId,
        summary: `Failed to demote user ${targetUser.email || args.targetUserId}: ${errorMessage}`,
        metadata: {
          targetUserId: args.targetUserId,
          targetEmail: targetUser.email,
          currentRole: targetUser.role,
        },
        success: false,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    // Step 6: Perform the mutation
    const previousRole = targetUser.role;
    await ctx.db.patch(args.targetUserId, {
      role: "USER",
      updatedAt: Date.now(),
    });

    // Step 7: Write success audit log
    const summary = `Demoted user ${targetUser.email || args.targetUserId} from ADMIN to USER`;

    await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "user.demoteRole",
      targetType: "User",
      targetId: args.targetUserId,
      summary,
      metadata: {
        targetUserId: args.targetUserId,
        targetEmail: targetUser.email,
        fromRole: previousRole,
        toRole: "USER",
      },
      success: true,
      errorMessage: undefined,
    });

    return {
      success: true,
      message: summary,
      noChange: false,
    };
  },
});

/**
 * Promote admin from ADMIN to SUPERADMIN
 * 
 * Guardrails:
 * - Requires SUPERADMIN role only
 * - Cannot modify own role (lockout prevention)
 * - Requires explicit confirmDangerous flag
 * - Target user must exist
 * - Idempotent (no-op doesn't spam audit log)
 * 
 * Phase 4.4 - User role management (highest risk)
 */
export const promoteAdminToSuperAdmin = mutation({
  args: {
    targetUserId: v.id("users"),
    confirmDangerous: v.boolean(),
  },
  handler: async (ctx, args) => {
    // Step 1: Authorization check - SUPERADMIN ONLY
    let admin;
    try {
      admin = await requireAdminRole(ctx, ["SUPERADMIN"]);
    } catch (error) {
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: "unknown" as any,
        adminEmail: undefined,
        action: "user.promoteSuperAdmin",
        targetType: "User",
        targetId: args.targetUserId,
        summary: `Unauthorized attempt to promote user ${args.targetUserId} to SUPERADMIN`,
        metadata: { targetUserId: args.targetUserId, fromRole: "ADMIN", toRole: "SUPERADMIN" },
        success: false,
        errorMessage: error instanceof Error ? error.message : "Unauthorized",
      });
      throw error;
    }

    // Step 2: GUARDRAIL - Require explicit confirmation
    if (!args.confirmDangerous) {
      const errorMessage = "SUPERADMIN promotion requires explicit confirmation (confirmDangerous: true)";
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "user.promoteSuperAdmin",
        targetType: "User",
        targetId: args.targetUserId,
        summary: `Failed to promote user to SUPERADMIN: ${errorMessage}`,
        metadata: { targetUserId: args.targetUserId, confirmDangerous: args.confirmDangerous },
        success: false,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    // Step 3: GUARDRAIL - Prevent self-modification
    if (admin.userId === args.targetUserId) {
      const errorMessage = "Cannot modify your own role. This prevents accidental lockout.";
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "user.promoteSuperAdmin",
        targetType: "User",
        targetId: args.targetUserId,
        summary: `Failed to promote user to SUPERADMIN: ${errorMessage}`,
        metadata: { targetUserId: args.targetUserId, fromRole: "ADMIN", toRole: "SUPERADMIN" },
        success: false,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    // Step 4: Find the target user
    const targetUser = await ctx.db.get(args.targetUserId);

    if (!targetUser) {
      const errorMessage = `User not found: ${args.targetUserId}`;
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "user.promoteSuperAdmin",
        targetType: "User",
        targetId: args.targetUserId,
        summary: `Failed to promote user to SUPERADMIN: ${errorMessage}`,
        metadata: { targetUserId: args.targetUserId },
        success: false,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    // Step 5: Check for no-op (idempotency)
    if (targetUser.role === "SUPERADMIN") {
      return {
        success: true,
        message: `User ${targetUser.email || targetUser._id} is already a SUPERADMIN`,
        noChange: true,
      };
    }

    // Step 6: Validate current role is ADMIN
    if (targetUser.role !== "ADMIN") {
      const errorMessage = `Cannot promote ${targetUser.role} to SUPERADMIN. User must be ADMIN role.`;
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "user.promoteSuperAdmin",
        targetType: "User",
        targetId: args.targetUserId,
        summary: `Failed to promote user ${targetUser.email || args.targetUserId} to SUPERADMIN: ${errorMessage}`,
        metadata: {
          targetUserId: args.targetUserId,
          targetEmail: targetUser.email,
          currentRole: targetUser.role,
        },
        success: false,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    // Step 7: Perform the mutation
    const previousRole = targetUser.role;
    await ctx.db.patch(args.targetUserId, {
      role: "SUPERADMIN",
      updatedAt: Date.now(),
    });

    // Step 8: Write success audit log
    const summary = `Promoted admin ${targetUser.email || args.targetUserId} to SUPERADMIN`;

    await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "user.promoteSuperAdmin",
      targetType: "User",
      targetId: args.targetUserId,
      summary,
      metadata: {
        targetUserId: args.targetUserId,
        targetEmail: targetUser.email,
        fromRole: previousRole,
        toRole: "SUPERADMIN",
        confirmDangerous: args.confirmDangerous,
      },
      success: true,
      errorMessage: undefined,
    });

    return {
      success: true,
      message: summary,
      noChange: false,
    };
  },
});

/**
 * Demote SUPERADMIN to ADMIN
 * 
 * Guardrails:
 * - Requires SUPERADMIN role only
 * - Cannot modify own role (lockout prevention)
 * - Must not demote the last SUPERADMIN
 * - Target user must exist
 * - Idempotent (no-op doesn't spam audit log)
 * 
 * Phase 4.4 - User role management (highest risk)
 */
export const demoteSuperAdminToAdmin = mutation({
  args: {
    targetUserId: v.id("users"),
  },
  handler: async (ctx, args) => {
    // Step 1: Authorization check - SUPERADMIN ONLY
    let admin;
    try {
      admin = await requireAdminRole(ctx, ["SUPERADMIN"]);
    } catch (error) {
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: "unknown" as any,
        adminEmail: undefined,
        action: "user.demoteRole",
        targetType: "User",
        targetId: args.targetUserId,
        summary: `Unauthorized attempt to demote SUPERADMIN ${args.targetUserId} to ADMIN`,
        metadata: { targetUserId: args.targetUserId, fromRole: "SUPERADMIN", toRole: "ADMIN" },
        success: false,
        errorMessage: error instanceof Error ? error.message : "Unauthorized",
      });
      throw error;
    }

    // Step 2: GUARDRAIL - Prevent self-modification
    if (admin.userId === args.targetUserId) {
      const errorMessage = "Cannot modify your own role. This prevents accidental lockout.";
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "user.demoteRole",
        targetType: "User",
        targetId: args.targetUserId,
        summary: `Failed to demote SUPERADMIN: ${errorMessage}`,
        metadata: { targetUserId: args.targetUserId, fromRole: "SUPERADMIN", toRole: "ADMIN" },
        success: false,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    // Step 3: Find the target user
    const targetUser = await ctx.db.get(args.targetUserId);

    if (!targetUser) {
      const errorMessage = `User not found: ${args.targetUserId}`;
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "user.demoteRole",
        targetType: "User",
        targetId: args.targetUserId,
        summary: `Failed to demote SUPERADMIN: ${errorMessage}`,
        metadata: { targetUserId: args.targetUserId },
        success: false,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    // Step 4: Check for no-op (idempotency)
    if (targetUser.role === "ADMIN") {
      return {
        success: true,
        message: `User ${targetUser.email || targetUser._id} is already an ADMIN`,
        noChange: true,
      };
    }

    // Step 5: Validate current role is SUPERADMIN
    if (targetUser.role !== "SUPERADMIN") {
      const errorMessage = `Cannot demote ${targetUser.role} to ADMIN. User must be SUPERADMIN role.`;
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "user.demoteRole",
        targetType: "User",
        targetId: args.targetUserId,
        summary: `Failed to demote user ${targetUser.email || args.targetUserId}: ${errorMessage}`,
        metadata: {
          targetUserId: args.targetUserId,
          targetEmail: targetUser.email,
          currentRole: targetUser.role,
        },
        success: false,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    // Step 6: GUARDRAIL - Prevent demoting the last SUPERADMIN
    const superAdmins = await ctx.db
      .query("users")
      .filter((q) => q.eq(q.field("role"), "SUPERADMIN"))
      .collect();

    if (superAdmins.length <= 1) {
      const errorMessage = "Cannot demote the last SUPERADMIN. At least one SUPERADMIN must exist to prevent lockout.";
      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "user.demoteRole",
        targetType: "User",
        targetId: args.targetUserId,
        summary: `Failed to demote SUPERADMIN ${targetUser.email || args.targetUserId}: ${errorMessage}`,
        metadata: {
          targetUserId: args.targetUserId,
          targetEmail: targetUser.email,
          superAdminCount: superAdmins.length,
        },
        success: false,
        errorMessage,
      });
      throw new Error(errorMessage);
    }

    // Step 7: Perform the mutation
    const previousRole = targetUser.role;
    await ctx.db.patch(args.targetUserId, {
      role: "ADMIN",
      updatedAt: Date.now(),
    });

    // Step 8: Write success audit log
    const summary = `Demoted SUPERADMIN ${targetUser.email || args.targetUserId} to ADMIN`;

    await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "user.demoteRole",
      targetType: "User",
      targetId: args.targetUserId,
      summary,
      metadata: {
        targetUserId: args.targetUserId,
        targetEmail: targetUser.email,
        fromRole: previousRole,
        toRole: "ADMIN",
      },
      success: true,
      errorMessage: undefined,
    });

    return {
      success: true,
      message: summary,
      noChange: false,
    };
  },
});
