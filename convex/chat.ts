import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { Id } from "./_generated/dataModel";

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
 * Create a new chat session.
 * Optionally inserts a system prompt message at the start.
 */
export const createChatSession = mutation({
  args: {
    title: v.optional(v.string()),
    client: v.optional(v.union(v.literal("web"), v.literal("mobile"))),
    appKey: v.optional(v.string()),
    workspaceId: v.optional(v.string()),
    systemPrompt: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx);
    const now = Date.now();

    const sessionId = await ctx.db.insert("chatSessions", {
      userId: user._id,
      appKey: args.appKey ?? "studentlyai",
      title: args.title,
      status: "active",
      client: args.client ?? "web",
      workspaceId: args.workspaceId,
      createdAt: now,
      updatedAt: now,
    });

    // Insert system prompt if provided
    if (args.systemPrompt) {
      await ctx.db.insert("chatMessages", {
        sessionId,
        userId: user._id,
        appKey: args.appKey ?? "studentlyai",
        role: "system",
        content: args.systemPrompt,
        createdAt: now,
      });
    }

    return sessionId;
  },
});

/**
 * Append a message to an existing chat session.
 * Fast write path - no blocking operations.
 */
export const appendChatMessage = mutation({
  args: {
    sessionId: v.id("chatSessions"),
    role: v.union(v.literal("system"), v.literal("user"), v.literal("assistant")),
    content: v.string(),
    model: v.optional(v.string()),
    provider: v.optional(v.string()),
    latencyMs: v.optional(v.number()),
    tokenCount: v.optional(v.number()),
    appKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx);
    const now = Date.now();

    // Verify session exists and belongs to user
    const session = await ctx.db.get(args.sessionId);
    if (!session) {
      throw new Error("Chat session not found");
    }
    if (session.userId !== user._id) {
      throw new Error("Unauthorized: Session does not belong to you");
    }

    // Insert message
    const messageId = await ctx.db.insert("chatMessages", {
      sessionId: args.sessionId,
      userId: user._id,
      appKey: args.appKey ?? session.appKey ?? "studentlyai",
      role: args.role,
      content: args.content,
      model: args.model,
      provider: args.provider,
      latencyMs: args.latencyMs,
      tokenCount: args.tokenCount,
      createdAt: now,
    });

    // Update session's updatedAt (non-blocking for the caller)
    await ctx.db.patch(args.sessionId, {
      updatedAt: now,
    });

    return messageId;
  },
});

/**
 * List chat sessions for the current user.
 * Ordered by createdAt descending (most recent first).
 */
export const listChatSessions = query({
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

    const limit = args.limit ?? 50;

    let sessionsQuery = ctx.db
      .query("chatSessions")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .order("desc");

    const sessions = await sessionsQuery.take(limit);

    // Filter by appKey if provided
    if (args.appKey) {
      return sessions.filter((s) => s.appKey === args.appKey);
    }

    return sessions.map((session) => ({
      _id: session._id,
      title: session.title,
      status: session.status,
      client: session.client,
      workspaceId: session.workspaceId,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
      endedAt: session.endedAt,
    }));
  },
});

/**
 * Get a single chat session with all its messages.
 * Only returns if the session belongs to the current user.
 */
export const getChatSession = query({
  args: {
    sessionId: v.id("chatSessions"),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthorized: Must be authenticated");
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

    const session = await ctx.db.get(args.sessionId);
    if (!session) {
      throw new Error("Chat session not found");
    }

    if (session.userId !== user._id) {
      throw new Error("Unauthorized: Session does not belong to you");
    }

    // Get messages ordered by createdAt ascending
    const messages = await ctx.db
      .query("chatMessages")
      .withIndex("by_session_createdAt", (q) => q.eq("sessionId", args.sessionId))
      .order("asc")
      .collect();

    return {
      session: {
        _id: session._id,
        title: session.title,
        status: session.status,
        client: session.client,
        workspaceId: session.workspaceId,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
        endedAt: session.endedAt,
      },
      messages: messages.map((msg) => ({
        _id: msg._id,
        role: msg.role,
        content: msg.content,
        model: msg.model,
        provider: msg.provider,
        latencyMs: msg.latencyMs,
        tokenCount: msg.tokenCount,
        createdAt: msg.createdAt,
      })),
    };
  },
});

/**
 * End a chat session.
 */
export const endChatSession = mutation({
  args: {
    sessionId: v.id("chatSessions"),
  },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx);
    const now = Date.now();

    const session = await ctx.db.get(args.sessionId);
    if (!session) {
      throw new Error("Chat session not found");
    }

    if (session.userId !== user._id) {
      throw new Error("Unauthorized: Session does not belong to you");
    }

    await ctx.db.patch(args.sessionId, {
      status: "ended",
      endedAt: now,
      updatedAt: now,
    });

    return { success: true };
  },
});

/**
 * Update chat session title.
 */
export const updateChatSessionTitle = mutation({
  args: {
    sessionId: v.id("chatSessions"),
    title: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx);
    const now = Date.now();

    const session = await ctx.db.get(args.sessionId);
    if (!session) {
      throw new Error("Chat session not found");
    }

    if (session.userId !== user._id) {
      throw new Error("Unauthorized: Session does not belong to you");
    }

    await ctx.db.patch(args.sessionId, {
      title: args.title,
      updatedAt: now,
    });

    return { success: true };
  },
});

/**
 * Delete a chat session and all its messages.
 */
export const deleteChatSession = mutation({
  args: {
    sessionId: v.id("chatSessions"),
  },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx);

    const session = await ctx.db.get(args.sessionId);
    if (!session) {
      throw new Error("Chat session not found");
    }

    if (session.userId !== user._id) {
      throw new Error("Unauthorized: Session does not belong to you");
    }

    // Delete all messages in the session
    const messages = await ctx.db
      .query("chatMessages")
      .withIndex("by_session_createdAt", (q) => q.eq("sessionId", args.sessionId))
      .collect();

    for (const msg of messages) {
      await ctx.db.delete(msg._id);
    }

    // Delete the session
    await ctx.db.delete(args.sessionId);

    return { success: true };
  },
});
