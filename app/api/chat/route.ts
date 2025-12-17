import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createChatResponse, getSystemPrompt, type ChatMode } from "@/lib/ai/router";
import type { SubscriptionPlan } from "@/lib/ai/models";
import type { CoreMessage } from "ai";

interface ChatRequestBody {
  messages: Array<{ role: string; content: string }>;
  sessionId?: string;
  modelId?: string;
  mode?: ChatMode;
}

export async function POST(req: Request) {
  try {
    // Authenticate user
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }

    // Parse request body
    const body = (await req.json()) as ChatRequestBody;
    const { messages, sessionId, modelId, mode = "default" } = body;

    if (!messages?.length) {
      return NextResponse.json({ error: "Messages array is required" }, { status: 400 });
    }

    // Get user and their subscription plan
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { subscription: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const userPlan = (user.subscription?.plan ?? "free") as SubscriptionPlan;

    // Guard: Require active subscription
    if (user.subscription?.status !== "active") {
      return NextResponse.json(
        { error: "Active subscription required", code: "SUBSCRIPTION_REQUIRED" },
        { status: 402 }
      );
    }

    // Convert messages to CoreMessage format
    const coreMessages: CoreMessage[] = messages.map((msg) => ({
      role: msg.role as "user" | "assistant" | "system",
      content: msg.content,
    }));

    // Get the appropriate system prompt for the mode
    const systemPrompt = getSystemPrompt(mode);

    // Create streaming response
    const response = await createChatResponse({
      messages: coreMessages,
      modelId,
      userPlan,
      userId: user.id,
      sessionId,
      systemPrompt,
    });

    // Optionally save messages to database (async, don't block response)
    if (sessionId) {
      saveMessagesToSession(sessionId, messages).catch(console.error);
    }

    return response;
  } catch (error) {
    console.error("Chat API error:", error);
    return NextResponse.json(
      { error: "Failed to process chat request" },
      { status: 500 }
    );
  }
}

/**
 * Save messages to a chat session (fire-and-forget)
 */
async function saveMessagesToSession(
  sessionId: string,
  messages: Array<{ role: string; content: string }>
) {
  // Only save the last user message (assistant response will be saved client-side after streaming)
  const lastUserMessage = [...messages].reverse().find((m) => m.role === "user");
  if (!lastUserMessage) return;

  try {
    await prisma.chatMessage.create({
      data: {
        sessionId,
        role: lastUserMessage.role,
        content: lastUserMessage.content,
      },
    });
  } catch (error) {
    console.error("Failed to save message:", error);
  }
}
