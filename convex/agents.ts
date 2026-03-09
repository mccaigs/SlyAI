import { v } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { requireCurrentUser } from "./users";

type AgentStatus = "active" | "disabled";

function normalizeSlug(input: string): string {
  return input.trim().toLowerCase();
}

function normalizeTools(tools: string[] | undefined): string[] {
  if (!tools) return [];

  const cleaned = tools
    .map((tool) => tool.trim())
    .filter((tool) => tool.length > 0);

  return [...new Set(cleaned)];
}

async function ensureSlugIsUniqueForUser(
  ctx: QueryCtx | MutationCtx,
  userId: Id<"users">,
  slug: string,
  excludeAgentId?: Id<"agents">
) {
  const existing = await ctx.db
    .query("agents")
    .withIndex("by_user_slug", (q) => q.eq("userId", userId).eq("slug", slug))
    .first();

  if (existing && existing._id !== excludeAgentId) {
    throw new Error("Slug already exists");
  }
}

export const listMyAgents = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return [];
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .first();

    if (!user) {
      return [];
    }

    const agents = await ctx.db
      .query("agents")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect();

    return agents.sort((a, b) => b.updatedAt - a.updatedAt);
  },
});

export const getBySlugForUser = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const slug = normalizeSlug(args.slug);

    if (!slug) {
      throw new Error("Slug is required");
    }

    return await ctx.db
      .query("agents")
      .withIndex("by_user_slug", (q) => q.eq("userId", user._id).eq("slug", slug))
      .first();
  },
});

export const createAgent = mutation({
  args: {
    slug: v.string(),
    name: v.string(),
    description: v.optional(v.string()),
    systemPrompt: v.string(),
    allowedTools: v.optional(v.array(v.string())),
    status: v.optional(v.union(v.literal("active"), v.literal("disabled"))),
  },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);

    const slug = normalizeSlug(args.slug);
    const name = args.name.trim();
    const systemPrompt = args.systemPrompt.trim();

    if (!slug) throw new Error("Slug is required");
    if (!name) throw new Error("Name is required");
    if (!systemPrompt) throw new Error("System prompt is required");

    await ensureSlugIsUniqueForUser(ctx, user._id, slug);

    const now = Date.now();
    const agentId = await ctx.db.insert("agents", {
      userId: user._id,
      slug,
      name,
      description: args.description?.trim(),
      systemPrompt,
      allowedTools: normalizeTools(args.allowedTools),
      status: (args.status ?? "active") as AgentStatus,
      isPrebuilt: false,
      createdAt: now,
      updatedAt: now,
    });

    return await ctx.db.get(agentId);
  },
});

export const updateAgent = mutation({
  args: {
    agentId: v.id("agents"),
    slug: v.optional(v.string()),
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    systemPrompt: v.optional(v.string()),
    allowedTools: v.optional(v.array(v.string())),
    status: v.optional(v.union(v.literal("active"), v.literal("disabled"))),
  },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const existing = await ctx.db.get(args.agentId);

    if (!existing || existing.userId !== user._id) {
      throw new Error("Agent not found");
    }

    const patch: {
      slug?: string;
      name?: string;
      description?: string;
      systemPrompt?: string;
      allowedTools?: string[];
      status?: AgentStatus;
      updatedAt: number;
    } = {
      updatedAt: Date.now(),
    };

    if (args.slug !== undefined) {
      const slug = normalizeSlug(args.slug);
      if (!slug) throw new Error("Slug is required");

      if (slug !== existing.slug) {
        await ensureSlugIsUniqueForUser(ctx, user._id, slug, existing._id);
      }

      patch.slug = slug;
    }

    if (args.name !== undefined) {
      const name = args.name.trim();
      if (!name) throw new Error("Name is required");
      patch.name = name;
    }

    if (args.systemPrompt !== undefined) {
      const systemPrompt = args.systemPrompt.trim();
      if (!systemPrompt) throw new Error("System prompt is required");
      patch.systemPrompt = systemPrompt;
    }

    if (args.description !== undefined) {
      patch.description = args.description.trim();
    }

    if (args.allowedTools !== undefined) {
      patch.allowedTools = normalizeTools(args.allowedTools);
    }

    if (args.status !== undefined) {
      patch.status = args.status;
    }

    await ctx.db.patch(args.agentId, patch);
    return await ctx.db.get(args.agentId);
  },
});

export const deleteAgent = mutation({
  args: {
    agentId: v.id("agents"),
  },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const existing = await ctx.db.get(args.agentId);

    if (!existing || existing.userId !== user._id) {
      throw new Error("Agent not found");
    }

    await ctx.db.delete(args.agentId);
    return { success: true };
  },
});

/**
 * Phase 9: Duplicate an existing user-owned agent.
 * Creates a new agent owned by the current user with a unique slug.
 * The duplicated agent is fully editable and independent.
 */
export const duplicateAgent = mutation({
  args: {
    agentId: v.id("agents"),
  },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const source = await ctx.db.get(args.agentId);

    if (!source || source.userId !== user._id) {
      throw new Error("Agent not found");
    }

    // Generate a unique slug by appending -copy (and incrementing if needed)
    let candidateSlug = `${source.slug}-copy`;
    let suffix = 1;
    while (true) {
      const conflict = await ctx.db
        .query("agents")
        .withIndex("by_user_slug", (q) => q.eq("userId", user._id).eq("slug", candidateSlug))
        .first();
      if (!conflict) break;
      suffix++;
      candidateSlug = `${source.slug}-copy-${suffix}`;
    }

    const now = Date.now();
    const agentId = await ctx.db.insert("agents", {
      userId: user._id,
      slug: candidateSlug,
      name: `${source.name} (Copy)`,
      description: source.description,
      systemPrompt: source.systemPrompt,
      allowedTools: [...source.allowedTools],
      status: "active" as AgentStatus,
      isPrebuilt: false,
      createdAt: now,
      updatedAt: now,
    });

    return await ctx.db.get(agentId);
  },
});

/**
 * Phase 9: Create a user-owned agent from a prebuilt template.
 * Templates are passed as data from the client (from PREBUILT_AGENTS).
 * The created agent belongs to the user, is fully editable, and gets a unique slug.
 */
export const createFromTemplate = mutation({
  args: {
    slug: v.string(),
    name: v.string(),
    description: v.optional(v.string()),
    systemPrompt: v.string(),
    allowedTools: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);

    const baseSlug = normalizeSlug(args.slug);
    if (!baseSlug) throw new Error("Slug is required");

    const name = args.name.trim();
    if (!name) throw new Error("Name is required");

    const systemPrompt = args.systemPrompt.trim();
    if (!systemPrompt) throw new Error("System prompt is required");

    // Generate a unique slug — the template slug may already be taken
    let candidateSlug = baseSlug;
    let suffix = 0;
    while (true) {
      const conflict = await ctx.db
        .query("agents")
        .withIndex("by_user_slug", (q) => q.eq("userId", user._id).eq("slug", candidateSlug))
        .first();
      if (!conflict) break;
      suffix++;
      candidateSlug = `${baseSlug}-${suffix}`;
    }

    const now = Date.now();
    const agentId = await ctx.db.insert("agents", {
      userId: user._id,
      slug: candidateSlug,
      name,
      description: args.description?.trim(),
      systemPrompt,
      allowedTools: normalizeTools(args.allowedTools),
      status: "active" as AgentStatus,
      isPrebuilt: false,
      createdAt: now,
      updatedAt: now,
    });

    return await ctx.db.get(agentId);
  },
});
