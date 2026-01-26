import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { Logger } from "@/lib/observability/logger";
import { generateId } from "@/lib/id-utils";
import { canUse, formatEntitlementError } from "@/lib/entitlements";

/**
 * Agents API - List and Create
 * 
 * GET  /api/agents - List user's agents + prebuilt agents
 * POST /api/agents - Create new agent
 */

export async function GET(req: Request) {
  const requestId = generateId();
  const logger = new Logger({
    requestId,
    route: "agents-list",
    method: "GET",
  });

  try {
    const session = await auth();
    const { searchParams } = new URL(req.url);
    const filter = searchParams.get("filter") || "all"; // all, my, prebuilt, shared
    const category = searchParams.get("category");
    const status = searchParams.get("status");

    let userId: string | null = null;

    // Get user ID if authenticated
    if (session?.user?.email) {
      const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { id: true },
      });
      userId = user?.id || null;
    }

    // If requesting "my" agents without auth, return empty list
    if (filter === "my" && !userId) {
      return NextResponse.json({
        agents: [],
        total: 0,
      });
    }

    logger.info("Fetching agents list", { userId, filter, category });

    // Build where clause
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const whereClause: any = {};

    if (filter === "my") {
      whereClause.userId = userId;
    } else if (filter === "prebuilt") {
      whereClause.isPrebuilt = true;
    } else {
      // "all" - show prebuilt + user's own agents (if authenticated)
      if (userId) {
        whereClause.OR = [
          { userId: userId }, // User's own agents
          { isPrebuilt: true }, // System prebuilt agents
        ];
      } else {
        // Not authenticated - only show prebuilt agents
        whereClause.isPrebuilt = true;
      }
    }

    if (category) {
      whereClause.category = category;
    }

    if (status) {
      whereClause.status = status;
    } else {
      // By default, don't show archived agents
      whereClause.status = { not: "archived" };
    }

    const agents = await prisma.agent.findMany({
      where: whereClause,
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        icon: true,
        color: true,
        category: true,
        tags: true,
        tone: true,
        academicLevel: true,
        allowedTools: true,
        status: true,
        isPrebuilt: true,
        isPublic: true,
        isFeatured: true,
        usageCount: true,
        userId: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: [
        { isFeatured: "desc" },
        { usageCount: "desc" },
        { createdAt: "desc" },
      ],
    });

    // Mark which agents belong to the current user
    const enrichedAgents = agents.map((agent) => ({
      ...agent,
      isOwner: userId ? agent.userId === userId : false,
    }));

    logger.info("Agents list fetched", { userId, count: agents.length });

    return NextResponse.json({
      agents: enrichedAgents,
      total: agents.length,
    });
  } catch (error) {
    logger.error("Failed to fetch agents list", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to fetch agents" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const requestId = generateId();
  const logger = new Logger({
    requestId,
    route: "agents-create",
    method: "POST",
  });

  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Check entitlement for creating custom agents
    const entitlement = await canUse(user.id, "custom_agent_create");
    if (!entitlement.allowed) {
      const errorMessage = formatEntitlementError(entitlement, "Custom Agents");
      return NextResponse.json(
        {
          error: errorMessage,
          code: entitlement.reason === "no_subscription" ? "SUBSCRIPTION_REQUIRED" : "LIMIT_REACHED",
          remaining: entitlement.remaining,
          limit: entitlement.limit,
          used: entitlement.used,
        },
        { status: 402 }
      );
    }

    const body = await req.json();

    // Validate required fields
    if (!body.name || typeof body.name !== "string" || body.name.trim().length === 0) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    if (body.name.length > 100) {
      return NextResponse.json({ error: "Name must be 100 characters or less" }, { status: 400 });
    }

    if (!body.systemPrompt || typeof body.systemPrompt !== "string" || body.systemPrompt.trim().length === 0) {
      return NextResponse.json({ error: "System prompt is required" }, { status: 400 });
    }

    if (body.systemPrompt.length > 10000) {
      return NextResponse.json({ error: "System prompt must be 10000 characters or less" }, { status: 400 });
    }

    // Generate unique slug
    const baseSlug = body.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    
    let slug = baseSlug;
    let counter = 1;
    
    while (await prisma.agent.findUnique({ where: { slug } })) {
      slug = `${baseSlug}-${counter}`;
      counter++;
    }

    logger.info("Creating new agent", { userId: user.id, name: body.name });

    const agent = await prisma.agent.create({
      data: {
        userId: user.id,
        name: body.name.trim(),
        slug,
        description: body.description?.trim() || null,
        icon: body.icon || "🤖",
        color: body.color || "#f97316",
        systemPrompt: body.systemPrompt.trim(),
        welcomeMessage: body.welcomeMessage?.trim() || null,
        tone: body.tone || "friendly",
        academicLevel: body.academicLevel || "undergraduate",
        allowedTools: body.allowedTools || ["chat"],
        category: body.category || "general",
        tags: body.tags || [],
        status: body.status || "active",
        isPrebuilt: false,
        isPublic: false,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        icon: true,
        color: true,
        category: true,
        tags: true,
        tone: true,
        academicLevel: true,
        allowedTools: true,
        status: true,
        isPrebuilt: true,
        createdAt: true,
      },
    });

    logger.info("Agent created", { userId: user.id, agentId: agent.id, slug: agent.slug });

    return NextResponse.json(agent, { status: 201 });
  } catch (error) {
    logger.error("Failed to create agent", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to create agent" }, { status: 500 });
  }
}
