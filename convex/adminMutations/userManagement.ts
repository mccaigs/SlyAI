import { v } from "convex/values";
import { mutation, query } from "../_generated/server";
import { requireAdminRole } from "../adminAuditLog";
import { internal } from "../_generated/api";

/**
 * Delete a user and all their owned data.
 *
 * Guardrails:
 * - Requires SUPERADMIN role
 * - Cannot delete yourself
 * - Cannot delete the last SUPERADMIN
 * - Cascades to owned data (sessions, messages, notes, agents, etc.)
 */
export const deleteUser = mutation({
  args: {
    targetUserId: v.id("users"),
    confirmDangerous: v.boolean(),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdminRole(ctx, ["SUPERADMIN"]);

    if (!args.confirmDangerous) {
      throw new Error("User deletion requires explicit confirmation (confirmDangerous: true)");
    }

    if (admin.userId === args.targetUserId) {
      throw new Error("Cannot delete your own account.");
    }

    const targetUser = await ctx.db.get(args.targetUserId);
    if (!targetUser) {
      throw new Error(`User not found: ${args.targetUserId}`);
    }

    // Prevent deleting the last SUPERADMIN
    if (targetUser.role === "SUPERADMIN") {
      const superAdmins = await ctx.db
        .query("users")
        .filter((q) => q.eq(q.field("role"), "SUPERADMIN"))
        .collect();
      if (superAdmins.length <= 1) {
        throw new Error("Cannot delete the last SUPERADMIN.");
      }
    }

    // Cascade delete owned data
    const chatSessions = await ctx.db
      .query("chatSessions")
      .withIndex("by_user", (q) => q.eq("userId", args.targetUserId))
      .collect();
    for (const session of chatSessions) {
      const messages = await ctx.db
        .query("chatMessages")
        .withIndex("by_session_createdAt", (q) => q.eq("sessionId", session._id))
        .collect();
      for (const msg of messages) {
        await ctx.db.delete(msg._id);
      }
      await ctx.db.delete(session._id);
    }

    const notes = await ctx.db
      .query("notes")
      .withIndex("by_user", (q) => q.eq("userId", args.targetUserId))
      .collect();
    for (const note of notes) {
      await ctx.db.delete(note._id);
    }

    const agents = await ctx.db
      .query("agents")
      .withIndex("by_user", (q) => q.eq("userId", args.targetUserId))
      .collect();
    for (const agent of agents) {
      await ctx.db.delete(agent._id);
    }

    const writerDocs = await ctx.db
      .query("writerDocuments")
      .withIndex("by_user", (q) => q.eq("userId", args.targetUserId))
      .collect();
    for (const doc of writerDocs) {
      if (doc.fileId) {
        const file = await ctx.db.get(doc.fileId);
        if (file) await ctx.db.delete(doc.fileId);
      }
      await ctx.db.delete(doc._id);
    }

    const files = await ctx.db
      .query("files")
      .withIndex("by_user", (q) => q.eq("userId", args.targetUserId))
      .collect();
    for (const file of files) {
      await ctx.db.delete(file._id);
    }

    const styleProfiles = await ctx.db
      .query("userStyleProfiles")
      .withIndex("by_user", (q) => q.eq("userId", args.targetUserId))
      .collect();
    for (const profile of styleProfiles) {
      await ctx.db.delete(profile._id);
    }

    // Delete the user record
    await ctx.db.delete(args.targetUserId);

    // Audit log
    await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "user.delete",
      targetType: "User",
      targetId: args.targetUserId,
      summary: `Deleted user ${targetUser.email || args.targetUserId} and all owned data`,
      metadata: {
        targetEmail: targetUser.email,
        targetRole: targetUser.role,
        deletedSessions: chatSessions.length,
        deletedNotes: notes.length,
        deletedAgents: agents.length,
        deletedDocs: writerDocs.length,
        deletedFiles: files.length,
      },
      success: true,
    });

    return {
      success: true,
      message: `Deleted user ${targetUser.email || args.targetUserId} and all owned data`,
    };
  },
});

/**
 * Admin-create a user by email with a pre-assigned role.
 *
 * If user already exists: update role if different.
 * If user does not exist: create with status PENDING_INVITE (no subject).
 * When the user later signs in via Clerk, upsertUserFromAuth links them.
 *
 * Requires SUPERADMIN.
 */
export const adminCreateUser = mutation({
  args: {
    email: v.string(),
    role: v.union(v.literal("USER"), v.literal("ADMIN"), v.literal("SUPERADMIN")),
  },
  handler: async (ctx, args) => {
    const normalisedEmail = args.email.toLowerCase().trim();
    if (!normalisedEmail || !normalisedEmail.includes("@")) {
      throw new Error("Invalid email address");
    }

    // BOOTSTRAP: Allows first SuperAdmin creation when none exist.
    // Safe because it is single-use and email-restricted.
    // Remove or lock after initial setup.
    const BOOTSTRAP_EMAIL = "mccaigsgroup@gmail.com";
    const allSuperAdmins = await ctx.db
      .query("users")
      .filter((q) => q.eq(q.field("role"), "SUPERADMIN"))
      .collect();
    const isBootstrap =
      allSuperAdmins.length === 0 && normalisedEmail === BOOTSTRAP_EMAIL;

    let admin: { userId: any; email?: string; role: string };

    if (isBootstrap) {
      // No SuperAdmin exists yet — allow unauthenticated bootstrap for the
      // predefined email only, forcing role to SUPERADMIN.
      admin = { userId: "bootstrap" as any, email: BOOTSTRAP_EMAIL, role: "SUPERADMIN" };
    } else {
      // Normal path — require authenticated SUPERADMIN
      admin = await requireAdminRole(ctx, ["SUPERADMIN"]);
    }

    // For bootstrap, force role to SUPERADMIN regardless of args
    const effectiveRole = isBootstrap ? "SUPERADMIN" as const : args.role;

    // Check for existing user by email
    const existing = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", normalisedEmail))
      .first();

    if (existing) {
      // User exists — update role if different
      if (existing.role === effectiveRole) {
        return {
          success: true,
          message: `User ${normalisedEmail} already exists with role ${effectiveRole}`,
          userId: existing._id,
          created: false,
        };
      }

      const previousRole = existing.role;
      await ctx.db.patch(existing._id, {
        role: effectiveRole,
        updatedAt: Date.now(),
      });

      await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: isBootstrap ? "user.bootstrap_promote" : "user.role_update_via_create",
        targetType: "User",
        targetId: existing._id,
        summary: isBootstrap
          ? `BOOTSTRAP: Promoted existing user ${normalisedEmail} to SUPERADMIN`
          : `Updated existing user ${normalisedEmail} role from ${previousRole} to ${effectiveRole}`,
        metadata: { email: normalisedEmail, previousRole, newRole: effectiveRole, isBootstrap },
        success: true,
      });

      return {
        success: true,
        message: isBootstrap
          ? `BOOTSTRAP: Promoted ${normalisedEmail} to SUPERADMIN`
          : `Updated ${normalisedEmail} role from ${previousRole} to ${effectiveRole}`,
        userId: existing._id,
        created: false,
      };
    }

    // Create new pre-invited user (no subject — will be linked on first Clerk login)
    const now = Date.now();
    const userId = await ctx.db.insert("users", {
      email: normalisedEmail,
      role: effectiveRole,
      status: "PENDING_INVITE",
      appKey: "studentlyai",
      createdAt: now,
      updatedAt: now,
    });

    await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: isBootstrap ? "user.bootstrap_create" : "user.admin_create",
      targetType: "User",
      targetId: userId,
      summary: isBootstrap
        ? `BOOTSTRAP: Created first SUPERADMIN ${normalisedEmail}`
        : `Pre-created user ${normalisedEmail} with role ${effectiveRole} (PENDING_INVITE)`,
      metadata: { email: normalisedEmail, role: effectiveRole, status: "PENDING_INVITE", isBootstrap },
      success: true,
    });

    return {
      success: true,
      message: isBootstrap
        ? `BOOTSTRAP: Created ${normalisedEmail} as first SUPERADMIN (pending invite)`
        : `Created ${normalisedEmail} as ${effectiveRole} (pending invite)`,
      userId,
      created: true,
    };
  },
});

/**
 * Find duplicate users by email.
 * Returns groups of users that share the same email address.
 */
export const findDuplicateUsers = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return { totalUsers: 0, duplicateGroups: 0, duplicates: [] };
    }

    const caller = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();

    if (!caller || (caller.role !== "ADMIN" && caller.role !== "SUPERADMIN")) {
      return { totalUsers: 0, duplicateGroups: 0, duplicates: [] };
    }

    const allUsers = await ctx.db.query("users").collect();

    // Group by normalised email
    const emailGroups: Record<string, typeof allUsers> = {};
    for (const user of allUsers) {
      const key = (user.email || "").toLowerCase().trim();
      if (!key) continue;
      if (!emailGroups[key]) emailGroups[key] = [];
      emailGroups[key].push(user);
    }

    // Also group by subject
    const subjectGroups: Record<string, typeof allUsers> = {};
    for (const user of allUsers) {
      const key = user.subject;
      if (!key) continue;
      if (!subjectGroups[key]) subjectGroups[key] = [];
      subjectGroups[key].push(user);
    }

    // Collect groups with more than 1 user
    const duplicates: Array<{
      key: string;
      keyType: "email" | "subject";
      users: Array<{
        _id: string;
        email?: string;
        name?: string;
        subject?: string;
        role: string;
        plan?: string;
        createdAt: number;
        updatedAt: number;
      }>;
    }> = [];

    const seenIds = new Set<string>();

    for (const [email, users] of Object.entries(emailGroups)) {
      if (users.length > 1) {
        duplicates.push({
          key: email,
          keyType: "email",
          users: users.map((u) => ({
            _id: u._id,
            email: u.email,
            name: u.name,
            subject: u.subject ?? undefined,
            role: u.role,
            plan: u.plan,
            createdAt: u.createdAt,
            updatedAt: u.updatedAt,
          })),
        });
        for (const u of users) seenIds.add(u._id.toString());
      }
    }

    for (const [subject, users] of Object.entries(subjectGroups)) {
      if (users.length > 1) {
        // Only add if not already covered by email duplicates
        const uncovered = users.filter((u) => !seenIds.has(u._id.toString()));
        if (uncovered.length > 0 || users.length > 1) {
          duplicates.push({
            key: subject,
            keyType: "subject",
            users: users.map((u) => ({
              _id: u._id,
              email: u.email,
              name: u.name,
              subject: u.subject ?? undefined,
              role: u.role,
              plan: u.plan,
              createdAt: u.createdAt,
              updatedAt: u.updatedAt,
            })),
          });
        }
      }
    }

    return {
      totalUsers: allUsers.length,
      duplicateGroups: duplicates.length,
      duplicates,
    };
  },
});

/**
 * Merge duplicate users: keep the canonical record, reassign owned data, delete duplicates.
 *
 * Canonical selection: highest role priority, then oldest createdAt.
 * All owned data from duplicates is reassigned to the canonical user.
 */
export const mergeDuplicateUsers = mutation({
  args: {
    userIds: v.array(v.id("users")),
    canonicalUserId: v.optional(v.id("users")),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdminRole(ctx, ["SUPERADMIN"]);

    if (args.userIds.length < 2) {
      throw new Error("Need at least 2 user IDs to merge");
    }

    // Fetch all users
    const users = [];
    for (const id of args.userIds) {
      const user = await ctx.db.get(id);
      if (!user) throw new Error(`User not found: ${id}`);
      users.push(user);
    }

    // Determine canonical user
    let canonical;
    if (args.canonicalUserId) {
      canonical = users.find((u) => u._id === args.canonicalUserId);
      if (!canonical) throw new Error("Canonical user must be in the userIds list");
    } else {
      const rolePriority: Record<string, number> = { SUPERADMIN: 3, ADMIN: 2, USER: 1 };
      users.sort((a, b) => {
        const rDiff = (rolePriority[b.role] ?? 0) - (rolePriority[a.role] ?? 0);
        if (rDiff !== 0) return rDiff;
        return a.createdAt - b.createdAt;
      });
      canonical = users[0];
    }

    const duplicates = users.filter((u) => u._id !== canonical!._id);
    let reassignedCount = 0;

    for (const dup of duplicates) {
      // Reassign chat sessions
      const sessions = await ctx.db
        .query("chatSessions")
        .withIndex("by_user", (q) => q.eq("userId", dup._id))
        .collect();
      for (const s of sessions) {
        await ctx.db.patch(s._id, { userId: canonical!._id });
        reassignedCount++;
      }

      // Reassign chat messages
      const messages = await ctx.db
        .query("chatMessages")
        .withIndex("by_user_createdAt", (q) => q.eq("userId", dup._id))
        .collect();
      for (const m of messages) {
        await ctx.db.patch(m._id, { userId: canonical!._id });
        reassignedCount++;
      }

      // Reassign notes
      const notes = await ctx.db
        .query("notes")
        .withIndex("by_user", (q) => q.eq("userId", dup._id))
        .collect();
      for (const n of notes) {
        await ctx.db.patch(n._id, { userId: canonical!._id });
        reassignedCount++;
      }

      // Reassign agents
      const agents = await ctx.db
        .query("agents")
        .withIndex("by_user", (q) => q.eq("userId", dup._id))
        .collect();
      for (const a of agents) {
        await ctx.db.patch(a._id, { userId: canonical!._id });
        reassignedCount++;
      }

      // Reassign files
      const files = await ctx.db
        .query("files")
        .withIndex("by_user", (q) => q.eq("userId", dup._id))
        .collect();
      for (const f of files) {
        await ctx.db.patch(f._id, { userId: canonical!._id });
        reassignedCount++;
      }

      // Reassign writer documents
      const docs = await ctx.db
        .query("writerDocuments")
        .withIndex("by_user", (q) => q.eq("userId", dup._id))
        .collect();
      for (const d of docs) {
        await ctx.db.patch(d._id, { userId: canonical!._id });
        reassignedCount++;
      }

      // Reassign style profiles
      const profiles = await ctx.db
        .query("userStyleProfiles")
        .withIndex("by_user", (q) => q.eq("userId", dup._id))
        .collect();
      for (const p of profiles) {
        // Only keep one style profile per user — delete extras
        const existingProfile = await ctx.db
          .query("userStyleProfiles")
          .withIndex("by_user", (q) => q.eq("userId", canonical!._id))
          .first();
        if (existingProfile) {
          await ctx.db.delete(p._id);
        } else {
          await ctx.db.patch(p._id, { userId: canonical!._id });
        }
      }

      // Delete the duplicate user record
      await ctx.db.delete(dup._id);
    }

    // Audit log
    await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "user.merge",
      targetType: "User",
      targetId: canonical!._id,
      summary: `Merged ${duplicates.length} duplicate(s) into ${canonical!.email || canonical!._id}. Reassigned ${reassignedCount} records.`,
      metadata: {
        canonicalId: canonical!._id,
        canonicalEmail: canonical!.email,
        mergedIds: duplicates.map((d) => d._id),
        mergedEmails: duplicates.map((d) => d.email),
        reassignedCount,
      },
      success: true,
    });

    return {
      success: true,
      message: `Merged ${duplicates.length} duplicate(s) into ${canonical!.email || canonical!._id}`,
      canonicalId: canonical!._id,
      deletedCount: duplicates.length,
      reassignedCount,
    };
  },
});

/**
 * Update a user's subscription plan.
 *
 * Requires SUPERADMIN role.
 * Updates plan, subscription status, and optionally expiration date.
 */
export const updateUserPlan = mutation({
  args: {
    userId: v.id("users"),
    plan: v.string(),
    subscriptionStatus: v.optional(v.string()),
    planExpiresAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdminRole(ctx, ["SUPERADMIN"]);

    const user = await ctx.db.get(args.userId);
    if (!user) {
      throw new Error(`User not found: ${args.userId}`);
    }

    const updates: any = {
      plan: args.plan,
      updatedAt: Date.now(),
    };

    if (args.subscriptionStatus !== undefined) {
      updates.subscriptionStatus = args.subscriptionStatus;
    }

    if (args.planExpiresAt !== undefined) {
      updates.planExpiresAt = args.planExpiresAt;
    }

    await ctx.db.patch(args.userId, updates);

    await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "user.plan_update",
      targetType: "User",
      targetId: args.userId,
      summary: `Updated ${user.email || args.userId} plan from ${user.plan || "none"} to ${args.plan}`,
      metadata: {
        userId: args.userId,
        email: user.email,
        previousPlan: user.plan,
        newPlan: args.plan,
        subscriptionStatus: args.subscriptionStatus,
        planExpiresAt: args.planExpiresAt,
      },
      success: true,
    });

    return {
      success: true,
      message: `Updated ${user.email || args.userId} to ${args.plan} plan`,
    };
  },
});

/**
 * One-time migration to update SUPERADMIN users to ultimate plan
 *
 * Can be run from Convex dashboard CLI:
 * npx convex run adminMutations/userManagement:updateSuperAdminToUltimate
 */
export const updateSuperAdminToUltimate = mutation({
  args: {},
  handler: async (ctx) => {
    // Find all SUPERADMIN users
    const superAdmins = await ctx.db
      .query("users")
      .filter((q) => q.eq(q.field("role"), "SUPERADMIN"))
      .collect();

    if (superAdmins.length === 0) {
      throw new Error("No SUPERADMIN users found");
    }

    const results = [];
    for (const admin of superAdmins) {
      await ctx.db.patch(admin._id, {
        plan: "ultimate",
        subscriptionStatus: "active",
        updatedAt: Date.now(),
      });

      results.push({
        userId: admin._id,
        email: admin.email,
        previousPlan: admin.plan,
        newPlan: "ultimate",
      });
    }

    return {
      success: true,
      message: `Updated ${superAdmins.length} SUPERADMIN user(s) to ultimate plan`,
      results,
    };
  },
});

/**
 * One-time deduplication migration.
 * Finds all duplicate users by email, merges them automatically.
 * Also promotes mccaigsgroup@gmail.com to SUPERADMIN.
 */
export const runDeduplicationMigration = mutation({
  args: {
    confirmDangerous: v.boolean(),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdminRole(ctx, ["SUPERADMIN"]);

    if (!args.confirmDangerous) {
      throw new Error("Migration requires explicit confirmation (confirmDangerous: true)");
    }

    const allUsers = await ctx.db.query("users").collect();

    // Group by normalised email
    const emailGroups: Record<string, typeof allUsers> = {};
    for (const user of allUsers) {
      const key = (user.email || "").toLowerCase().trim();
      if (!key) continue;
      if (!emailGroups[key]) emailGroups[key] = [];
      emailGroups[key].push(user);
    }

    let totalMerged = 0;
    let totalDeleted = 0;
    const rolePriority: Record<string, number> = { SUPERADMIN: 3, ADMIN: 2, USER: 1 };

    for (const [email, users] of Object.entries(emailGroups)) {
      if (users.length <= 1) continue;

      // Sort: highest role first, then oldest
      users.sort((a, b) => {
        const rDiff = (rolePriority[b.role] ?? 0) - (rolePriority[a.role] ?? 0);
        if (rDiff !== 0) return rDiff;
        return a.createdAt - b.createdAt;
      });

      const canonical = users[0];
      const duplicates = users.slice(1);

      for (const dup of duplicates) {
        // Reassign all owned data to canonical
        const tables = [
          { table: "chatSessions" as const, index: "by_user" as const },
          { table: "notes" as const, index: "by_user" as const },
          { table: "agents" as const, index: "by_user" as const },
          { table: "files" as const, index: "by_user" as const },
          { table: "writerDocuments" as const, index: "by_user" as const },
        ];

        for (const { table, index } of tables) {
          const records = await ctx.db
            .query(table)
            .withIndex(index, (q: any) => q.eq("userId", dup._id))
            .collect();
          for (const r of records) {
            await ctx.db.patch(r._id, { userId: canonical._id } as any);
          }
        }

        // Reassign chat messages
        const messages = await ctx.db
          .query("chatMessages")
          .withIndex("by_user_createdAt", (q) => q.eq("userId", dup._id))
          .collect();
        for (const m of messages) {
          await ctx.db.patch(m._id, { userId: canonical._id });
        }

        await ctx.db.delete(dup._id);
        totalDeleted++;
      }

      totalMerged++;
    }

    // Promote mccaigsgroup@gmail.com to SUPERADMIN
    const superAdminEmail = "mccaigsgroup@gmail.com";
    const superAdminUser = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", superAdminEmail))
      .first();

    let promotionResult = "not_found";
    if (superAdminUser) {
      if (superAdminUser.role !== "SUPERADMIN") {
        await ctx.db.patch(superAdminUser._id, {
          role: "SUPERADMIN",
          updatedAt: Date.now(),
        });
        promotionResult = "promoted";
      } else {
        promotionResult = "already_superadmin";
      }
    }

    // Audit log
    await ctx.scheduler.runAfter(0, internal.adminAuditLog.writeAuditLog, {
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "system.deduplication_migration",
      targetType: "System",
      targetId: "migration",
      summary: `Dedup migration: merged ${totalMerged} groups, deleted ${totalDeleted} duplicates. SuperAdmin promotion: ${promotionResult}`,
      metadata: {
        totalMerged,
        totalDeleted,
        superAdminEmail,
        promotionResult,
      },
      success: true,
    });

    return {
      success: true,
      totalMerged,
      totalDeleted,
      superAdminPromotion: promotionResult,
    };
  },
});
