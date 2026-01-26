import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { generateId } from "@/lib/id-utils";

interface SaveMessageRequest {
  sessionId: string;
  role: "user" | "assistant";
  content: string;
}

/**
 * POST /api/chat/messages - Save a message to a chat session
 */
export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }

    const body = (await req.json()) as SaveMessageRequest;
    const { sessionId, role, content } = body;

    if (!sessionId || !role || !content) {
      return NextResponse.json(
        { error: "sessionId, role, and content are required" },
        { status: 400 }
      );
    }

    // Verify the session belongs to the user
    const chatSession = await prisma.chatSession.findUnique({
      where: { id: sessionId },
      include: { User: { select: { email: true } } },
    });

    if (!chatSession) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    if (chatSession.User.email !== session.user.email) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 403 });
    }

    // Save the message
    const message = await prisma.chatMessage.create({
      data: {
        id: generateId(),
        sessionId,
        role,
        content,
      },
    });

    // Update session's updatedAt timestamp
    await prisma.chatSession.update({
      where: { id: sessionId },
      data: { updatedAt: new Date() },
    });

    return NextResponse.json({
      id: message.id,
      role: message.role,
      createdAt: message.createdAt,
    });
  } catch (error) {
    console.error("Save message error:", error);
    return NextResponse.json(
      { error: "Failed to save message" },
      { status: 500 }
    );
  }
}
