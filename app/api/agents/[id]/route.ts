import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { Logger } from "@/lib/observability/logger";
import { generateId } from "@/lib/id-utils";

/**
 * Agent API - Get, Update, Delete single agent
 */

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const requestId = generateId();
  const logger = new Logger({
    requestId,
    route: "agent-get",
    method: "GET",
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

    logger.info("Fetching agent", { userId: user.id, agentId: id });

    // Try to find by ID or slug
    const agent = await prisma.agent.findFirst({
      where: {
        OR: [{ id }, { slug: id }],
        AND: {
          OR: [
            { userId: user.id },
            { isPrebuilt: true },
          ],
        },
      },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        icon: true,
        color: true,
        systemPrompt: true,
        welcomeMessage: true,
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
    });

    if (!agent) {
      return NextResponse.json({ error: "Agent not found" }, { status: 404 });
    }

    logger.info("Agent fetched", { userId: user.id, agentId: agent.id });

    return NextResponse.json({
      ...agent,
      isOwner: agent.userId === user.id,
    });
  } catch (error) {
    logger.error("Failed to fetch agent", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to fetch agent" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const requestId = generateId();
  const logger = new Logger({
    requestId,
    route: "agent-update",
    method: "PATCH",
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

    // Check ownership
    const existingAgent = await prisma.agent.findFirst({
      where: { id, userId: user.id },
    });

    if (!existingAgent) {
      return NextResponse.json({ error: "Agent not found or you don't have permission" }, { status: 404 });
    }

    if (existingAgent.isPrebuilt) {
      return NextResponse.json({ error: "Cannot edit prebuilt agents" }, { status: 403 });
    }

    const body = await req.json();

    // Validate fields if provided
    if (body.name !== undefined) {
      if (typeof body.name !== "string" || body.name.trim().length === 0) {
        return NextResponse.json({ error: "Name cannot be empty" }, { status: 400 });
      }
      if (body.name.length > 100) {
        return NextResponse.json({ error: "Name must be 100 characters or less" }, { status: 400 });
      }
    }

    if (body.systemPrompt !== undefined) {
      if (typeof body.systemPrompt !== "string" || body.systemPrompt.trim().length === 0) {
        return NextResponse.json({ error: "System prompt cannot be empty" }, { status: 400 });
      }
      if (body.systemPrompt.length > 10000) {
        return NextResponse.json({ error: "System prompt must be 10000 characters or less" }, { status: 400 });
      }
    }

    logger.info("Updating agent", { userId: user.id, agentId: id });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const updateData: any = {};
    
    const allowedFields = [
      "name", "description", "icon", "color", "systemPrompt", "welcomeMessage",
      "tone", "academicLevel", "allowedTools", "category", "tags", "status"
    ];

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updateData[field] = typeof body[field] === "string" ? body[field].trim() : body[field];
      }
    }

    const agent = await prisma.agent.update({
      where: { id },
      data: updateData,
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
        updatedAt: true,
      },
    });

    logger.info("Agent updated", { userId: user.id, agentId: agent.id });

    return NextResponse.json(agent);
  } catch (error) {
    logger.error("Failed to update agent", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to update agent" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const requestId = generateId();
  const logger = new Logger({
    requestId,
    route: "agent-delete",
    method: "DELETE",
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

    // Check ownership
    const existingAgent = await prisma.agent.findFirst({
      where: { id, userId: user.id },
    });

    if (!existingAgent) {
      return NextResponse.json({ error: "Agent not found or you don't have permission" }, { status: 404 });
    }

    if (existingAgent.isPrebuilt) {
      return NextResponse.json({ error: "Cannot delete prebuilt agents" }, { status: 403 });
    }

    logger.info("Deleting agent", { userId: user.id, agentId: id });

    await prisma.agent.delete({ where: { id } });

    logger.info("Agent deleted", { userId: user.id, agentId: id });

    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error("Failed to delete agent", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to delete agent" }, { status: 500 });
  }
}
