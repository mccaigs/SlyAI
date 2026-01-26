import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { Logger } from "@/lib/observability/logger";
import { generateId } from "@/lib/id-utils";

/**
 * Clone an agent (especially for cloning prebuilt agents)
 */

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const requestId = generateId();
  const logger = new Logger({
    requestId,
    route: "agent-clone",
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

    // Find the source agent
    const sourceAgent = await prisma.agent.findFirst({
      where: {
        id,
        OR: [
          { userId: user.id },
          { isPrebuilt: true },
          { isPublic: true },
        ],
      },
    });

    if (!sourceAgent) {
      return NextResponse.json({ error: "Agent not found" }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));

    // Generate unique slug for the clone
    const baseName = body.name || `${sourceAgent.name} (Copy)`;
    const baseSlug = baseName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    let slug = baseSlug;
    let counter = 1;

    while (await prisma.agent.findUnique({ where: { slug } })) {
      slug = `${baseSlug}-${counter}`;
      counter++;
    }

    logger.info("Cloning agent", { userId: user.id, sourceAgentId: id });

    const clonedAgent = await prisma.agent.create({
      data: {
        userId: user.id,
        name: baseName,
        slug,
        description: sourceAgent.description,
        icon: sourceAgent.icon,
        color: sourceAgent.color,
        systemPrompt: sourceAgent.systemPrompt,
        welcomeMessage: sourceAgent.welcomeMessage,
        tone: sourceAgent.tone,
        academicLevel: sourceAgent.academicLevel,
        allowedTools: sourceAgent.allowedTools,
        category: sourceAgent.category,
        tags: sourceAgent.tags,
        status: "active",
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

    logger.info("Agent cloned", { userId: user.id, newAgentId: clonedAgent.id, sourceAgentId: id });

    return NextResponse.json(clonedAgent, { status: 201 });
  } catch (error) {
    logger.error("Failed to clone agent", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to clone agent" }, { status: 500 });
  }
}
