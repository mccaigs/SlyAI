import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasWorkspaceAccess, getWorkspaceAIContext, getWorkspaceMessages } from "@/lib/workspaces/workspace-service";
import { executeAiTaskStream } from "@/lib/ai/executor";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { generateId } from "@/lib/id-utils";
import { prisma } from "@/lib/prisma";
import type { CoreMessage } from "ai";

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  const userId = session.user.id;
  const workspaceId = params.id;

  // Check access
  const access = await hasWorkspaceAccess(workspaceId, userId);
  if (!access.hasAccess) {
    return NextResponse.json({ error: "Access denied" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { message } = body;

    if (!message || typeof message !== "string") {
      return NextResponse.json({ error: "message is required" }, { status: 400 });
    }

    // Get workspace context (files, notes)
    const workspaceContext = await getWorkspaceAIContext(workspaceId, userId);

    // Get recent messages for conversation history
    const recentMessages = await getWorkspaceMessages(workspaceId, userId, { limit: 20 });

    // Build conversation history
    const conversationHistory: CoreMessage[] = recentMessages.map((msg: { role: string; content: string }) => ({
      role: msg.role as "user" | "assistant",
      content: msg.content,
    }));

    // Add current message
    conversationHistory.push({
      role: "user",
      content: message,
    });

    // Build workspace-scoped system prompt
    const systemPrompt = `You are an AI assistant helping with the "${workspaceContext.workspace.name}" workspace.

## Your Role
You are a helpful academic assistant. Use ONLY the context provided below when answering questions. Do not reference information outside this workspace.

## Workspace Context
${workspaceContext.contextText}

## Guidelines
- Answer questions based on the files and notes in this workspace
- If asked about something not in the workspace, say so clearly
- Be concise and helpful
- Use academic language appropriate for students
- Reference specific files or notes when relevant`;

    // Get user's plan
    const subscription = await prisma.subscription.findUnique({
      where: { userId },
      select: { plan: true },
    });

    const plan = await prisma.plan.findUnique({
      where: { slug: subscription?.plan || "free" },
      select: { id: true },
    });

    if (!plan) {
      return NextResponse.json({ error: "Plan not found" }, { status: 500 });
    }

    // Execute AI with streaming
    const result = await executeAiTaskStream({
      requestId: generateId(),
      userId,
      planId: plan.id,
      taskType: "chat",
      messages: conversationHistory,
      options: {
        systemPrompt,
        temperature: 0.7,
        stream: true,
      },
    });

    // Return streaming response
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const reader = result.stream.getReader();
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            controller.enqueue(value);
          }
        } finally {
          // Finalize usage tracking
          await result.finalizeUsage();
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Transfer-Encoding": "chunked",
      },
    });
  } catch (error) {
    console.error("Workspace chat error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to process chat" },
      { status: 500 }
    );
  }
}
