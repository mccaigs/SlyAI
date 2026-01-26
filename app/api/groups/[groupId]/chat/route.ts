import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { canUse, incrementUsage, formatEntitlementError } from "@/lib/entitlements";
import { executeAiTaskStream } from "@/lib/ai/executor";
import { getUserAIContext, generateStyleDirective } from "@/lib/onboarding/profile-fetcher";
import { checkGroupPermission } from "@/lib/groups/group-service";
import { generateId } from "@/lib/id-utils";
import type { CoreMessage } from "ai";

/**
 * Group Chat AI Endpoint
 * 
 * CRITICAL: AI responses adapt to EACH USER's individual style profile.
 * Usage is counted against the individual user, not the group.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ groupId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  const userId = session.user.id;
  const { groupId } = await params;

  // Verify user is a member of the group
  const hasAccess = await checkGroupPermission(groupId, userId, "viewer");
  if (!hasAccess) {
    return NextResponse.json(
      { error: "You are not a member of this group" },
      { status: 403 }
    );
  }

  // Check entitlement for group AI interactions (per-user)
  const entitlement = await canUse(userId, "group_ai_interaction");
  if (!entitlement.allowed) {
    const errorMessage = formatEntitlementError(entitlement, "Group AI Chat");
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

  try {
    const body = await req.json();
    const { messages } = body;

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json({ error: "Messages are required" }, { status: 400 });
    }

    // Get user's subscription for plan routing
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        Subscription: true,
        userProfile: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Get plan for routing
    const plan = await prisma.plan.findFirst({
      where: {
        slug: user.Subscription?.plan ?? "free",
        isActive: true,
      },
      select: { id: true },
    });

    if (!plan) {
      return NextResponse.json({ error: "Plan not found" }, { status: 400 });
    }

    // Get group context for the AI
    const group = await prisma.group.findUnique({
      where: { id: groupId },
      select: {
        name: true,
        description: true,
      },
    });

    // Load user's AI context for personalisation
    const userContext = await getUserAIContext(userId);
    const styleDirective = userContext ? generateStyleDirective(userContext) : "";

    // Build system prompt with group context and user style
    let systemPrompt = `You are an AI study assistant helping students in a study group called "${group?.name || 'Study Group'}".
${group?.description ? `Group description: ${group.description}` : ""}

Your role is to:
- Help answer academic questions
- Facilitate group discussions
- Provide explanations tailored to the student asking
- Encourage collaborative learning

Be supportive, educational, and adapt your responses to the student's level and style.`;

    // Add ASN/SEND adaptations if user has accessibility needs
    if (user.userProfile) {
      const profile = user.userProfile;
      if (profile.simplifiedLanguageEnabled) {
        systemPrompt += "\n\nIMPORTANT: Use simplified language. Break down complex concepts into smaller, easier-to-understand parts.";
      }
      if (profile.reducedCognitiveLoadEnabled) {
        systemPrompt += "\n\nIMPORTANT: Reduce cognitive load. Use bullet points, short paragraphs, and clear structure. Avoid overwhelming the user with too much information at once.";
      }
    }

    // Add user's writing style directive
    systemPrompt += styleDirective;

    // Execute AI with streaming
    const requestId = generateId();
    const streamResult = await executeAiTaskStream({
      requestId,
      userId,
      planId: plan.id,
      taskType: "chat",
      messages: messages as CoreMessage[],
      options: {
        systemPrompt,
        temperature: 0.7,
      },
    });

    // Increment usage after successful stream initiation
    // Note: We increment here because the stream has started successfully
    // In a production system, you might want to increment after stream completion
    await incrementUsage(userId, "group_ai_interaction");

    // Return streaming response
    return new Response(streamResult.stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
        "X-Remaining-Usage": String(entitlement.remaining - 1),
      },
    });
  } catch (error) {
    console.error("Group chat error:", error);
    return NextResponse.json(
      { error: "Failed to process chat message" },
      { status: 500 }
    );
  }
}
