import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { Logger } from "@/lib/observability/logger";
import { generateId } from "@/lib/id-utils";
import { executeAiTaskStream } from "@/lib/ai/executor";
import { canUse, incrementUsage, formatEntitlementError } from "@/lib/entitlements";
import type { CoreMessage } from "ai";

/**
 * Agent Chat API - Streaming chat with a specific agent
 */

export async function POST(req: Request) {
  const requestId = generateId();
  const logger = new Logger({
    requestId,
    route: "agent-chat",
    method: "POST",
  });

  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { 
        id: true,
        Subscription: {
          select: { plan: true },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Check entitlement for agent invocations
    const entitlement = await canUse(user.id, "agent_invocation");
    if (!entitlement.allowed) {
      const errorMessage = formatEntitlementError(entitlement, "Agent Chat");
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
    const { agentId, message, systemPrompt, messages = [] } = body;

    if (!agentId || !message) {
      return NextResponse.json({ error: "Agent ID and message are required" }, { status: 400 });
    }

    // Verify agent access
    const agent = await prisma.agent.findFirst({
      where: {
        id: agentId,
        OR: [
          { userId: user.id },
          { isPrebuilt: true },
        ],
      },
    });

    if (!agent) {
      return NextResponse.json({ error: "Agent not found" }, { status: 404 });
    }

    // Get user's plan
    const planSlug = user.Subscription?.plan || "free";
    const plan = await prisma.plan.findUnique({
      where: { slug: planSlug },
      select: { id: true },
    });

    if (!plan) {
      return NextResponse.json({ error: "Plan not found" }, { status: 404 });
    }

    logger.info("Starting agent chat", { userId: user.id, agentId, messageLength: message.length });

    // Build conversation history
    const conversationMessages: CoreMessage[] = [
      ...messages.map((m: { role: string; content: string }) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
      { role: "user" as const, content: message },
    ];

    // Execute AI task using the central executor
    const result = await executeAiTaskStream({
      requestId,
      userId: user.id,
      planId: plan.id,
      taskType: "chat",
      messages: conversationMessages,
      options: {
        systemPrompt: systemPrompt || agent.systemPrompt,
        skipPersonalisation: true, // Agent has its own persona
      },
    });

    // Increment usage after successful stream initiation
    await incrementUsage(user.id, "agent_invocation");

    // Return streaming response
    return new Response(result.stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Transfer-Encoding": "chunked",
        "X-Remaining-Usage": String(entitlement.remaining - 1),
      },
    });
  } catch (error) {
    logger.error("Agent chat failed", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Chat failed" }, { status: 500 });
  }
}
