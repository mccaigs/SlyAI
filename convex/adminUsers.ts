import { query } from "./_generated/server";
import { v } from "convex/values";

/**
 * Shared admin auth check for read-only queries.
 * Returns the caller user, or null if auth is not yet available.
 *
 * Note: The server-side admin layout (app/admin/layout.tsx) is the primary
 * security gate. This is a defense-in-depth check that gracefully handles
 * the brief window where the Convex auth token is not yet available on
 * initial page load.
 */
async function requireAdminRead(ctx: { auth: any; db: any }) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;

  const caller = await ctx.db
    .query("users")
    .withIndex("by_subject", (q: any) => q.eq("subject", identity.subject))
    .first();

  if (!caller || (caller.role !== "ADMIN" && caller.role !== "SUPERADMIN")) {
    return null;
  }
  return caller;
}

/**
 * Get users for admin view with pagination
 * Auth-checked: requires ADMIN or SUPERADMIN
 */
export const getAdminUsers = query({
  args: {
    limit: v.optional(v.number()),
    cursor: v.optional(v.string()),
    search: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    if (!(await requireAdminRead(ctx))) {
      return { users: [], nextCursor: null, hasMore: false };
    }

    const limit = args.limit ?? 50;
    
    // Query users ordered by creation date (newest first)
    let usersQuery = ctx.db.query("users").order("desc");
    
    // Apply cursor for pagination if provided
    if (args.cursor) {
      const cursorTime = parseInt(args.cursor);
      usersQuery = usersQuery.filter((q) => q.lt(q.field("_creationTime"), cursorTime));
    }
    
    // Fetch all matching users (we filter in-memory for search)
    let users = await usersQuery.take(500);

    // Apply search filter if provided
    if (args.search) {
      const term = args.search.toLowerCase();
      users = users.filter(
        (u) =>
          (u.email || "").toLowerCase().includes(term) ||
          (u.name || "").toLowerCase().includes(term) ||
          (u.subject || "").toLowerCase().includes(term)
      );
    }

    // Paginate
    const hasMore = users.length > limit;
    const displayUsers = hasMore ? users.slice(0, limit) : users;
    
    const nextCursor = hasMore && displayUsers.length > 0
      ? displayUsers[displayUsers.length - 1]._creationTime.toString()
      : null;
    
    // Map users to admin view format
    const adminUsers = displayUsers.map((user) => ({
      _id: user._id,
      subject: user.subject ?? "",
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status ?? "ACTIVE",
      plan: user.plan,
      planExpiresAt: user.planExpiresAt,
      stripeCustomerId: user.stripeCustomerId,
      subscriptionStatus: user.subscriptionStatus,
      appKey: user.appKey,
      onboardingCompleted: user.onboardingCompleted ?? false,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    }));
    
    return {
      users: adminUsers,
      nextCursor,
      hasMore,
    };
  },
});

/**
 * Get total user count for admin dashboard
 * Auth-checked: requires ADMIN or SUPERADMIN
 */
export const getUserCount = query({
  args: {},
  handler: async (ctx) => {
    if (!(await requireAdminRead(ctx))) {
      return { total: 0, byRole: { USER: 0, ADMIN: 0, SUPERADMIN: 0 }, byPlan: {} };
    }

    const users = await ctx.db.query("users").collect();
    
    const byRole = {
      USER: 0,
      ADMIN: 0,
      SUPERADMIN: 0,
    };
    
    const byPlan: Record<string, number> = {};
    
    for (const user of users) {
      byRole[user.role]++;
      
      if (user.plan) {
        byPlan[user.plan] = (byPlan[user.plan] || 0) + 1;
      }
    }
    
    return {
      total: users.length,
      byRole,
      byPlan,
    };
  },
});

/**
 * Get single user details by ID
 * Auth-checked: requires ADMIN or SUPERADMIN
 */
export const getAdminUser = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    if (!(await requireAdminRead(ctx))) return null;

    const user = await ctx.db.get(args.userId);
    
    if (!user) {
      return null;
    }
    
    return {
      _id: user._id,
      subject: user.subject ?? "",
      email: user.email,
      name: user.name,
      imageUrl: user.imageUrl,
      role: user.role,
      status: user.status ?? "ACTIVE",
      plan: user.plan,
      planExpiresAt: user.planExpiresAt,
      stripeCustomerId: user.stripeCustomerId,
      subscriptionStatus: user.subscriptionStatus,
      appKey: user.appKey,
      onboardingCompleted: user.onboardingCompleted ?? false,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  },
});
