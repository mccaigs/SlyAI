import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

/**
 * List workspaces the current user owns or is a member of.
 */
export const listMyWorkspaces = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();
    if (!user) return [];

    // Get all memberships for this user
    const memberships = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect();

    // Fetch each workspace
    const workspaces = await Promise.all(
      memberships.map(async (m) => {
        const ws = await ctx.db.get(m.workspaceId);
        if (!ws) return null;
        return { ...ws, userRole: m.role };
      })
    );

    return workspaces
      .filter((ws): ws is NonNullable<typeof ws> => ws !== null)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  },
});

/**
 * Get a single workspace by ID (must be owner or member).
 */
export const getWorkspace = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();
    if (!user) return null;

    const membership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_user", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("userId", user._id)
      )
      .first();
    if (!membership) return null;

    const ws = await ctx.db.get(args.workspaceId);
    if (!ws) return null;

    // Get member count
    const members = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .collect();

    return {
      ...ws,
      userRole: membership.role,
      memberCount: members.length,
    };
  },
});

/**
 * Create a new workspace. Creator becomes the owner.
 */
export const createWorkspace = mutation({
  args: {
    name: v.string(),
    description: v.optional(v.string()),
    color: v.optional(v.string()),
    icon: v.optional(v.string()),
    memoryScope: v.optional(v.union(v.literal("PROJECT_ONLY"), v.literal("GLOBAL"))),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");

    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();
    if (!user) throw new Error("User not found");

    const name = args.name.trim();
    if (!name) throw new Error("Name is required");

    const now = Date.now();
    const workspaceId = await ctx.db.insert("workspaces", {
      ownerId: user._id,
      name,
      description: args.description?.trim() || undefined,
      color: args.color || undefined,
      icon: args.icon || undefined,
      memoryScope: args.memoryScope || "PROJECT_ONLY",
      createdAt: now,
      updatedAt: now,
    });

    // Add creator as owner member
    await ctx.db.insert("workspaceMembers", {
      workspaceId,
      userId: user._id,
      role: "owner",
      joinedAt: now,
    });

    return workspaceId;
  },
});

/**
 * Delete a workspace (owner only). Removes all memberships.
 */
export const deleteWorkspace = mutation({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");

    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();
    if (!user) throw new Error("User not found");

    const ws = await ctx.db.get(args.workspaceId);
    if (!ws || ws.ownerId !== user._id) {
      throw new Error("Workspace not found or not owner");
    }

    // Delete all memberships
    const members = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .collect();

    for (const m of members) {
      await ctx.db.delete(m._id);
    }

    await ctx.db.delete(args.workspaceId);
  },
});

/**
 * Update workspace details (owner only).
 */
export const updateWorkspace = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    color: v.optional(v.string()),
    icon: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");

    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();
    if (!user) throw new Error("User not found");

    const ws = await ctx.db.get(args.workspaceId);
    if (!ws || ws.ownerId !== user._id) {
      throw new Error("Workspace not found or not owner");
    }

    const updates: Record<string, unknown> = { updatedAt: Date.now() };
    if (args.name !== undefined) updates.name = args.name.trim();
    if (args.description !== undefined) updates.description = args.description.trim();
    if (args.color !== undefined) updates.color = args.color;
    if (args.icon !== undefined) updates.icon = args.icon;

    await ctx.db.patch(args.workspaceId, updates);
  },
});
