import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface CreateSessionRequest {
  title?: string;
  folderId?: string;
  /** Initial message to start the conversation */
  initialMessage?: string;
}

/**
 * POST /api/chat/sessions - Create a new chat session
 */
export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }

    const body = (await req.json()) as CreateSessionRequest;
    const { title, folderId, initialMessage } = body;

    // Get user
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Generate a title from the initial message if not provided
    const sessionTitle = title || (initialMessage
      ? initialMessage.slice(0, 50) + (initialMessage.length > 50 ? "..." : "")
      : "New Chat");

    // Create the session
    const chatSession = await prisma.chatSession.create({
      data: {
        userId: user.id,
        title: sessionTitle,
        folderId: folderId || null,
      },
    });

    // If there's an initial message, save it
    if (initialMessage) {
      await prisma.chatMessage.create({
        data: {
          sessionId: chatSession.id,
          role: "user",
          content: initialMessage,
        },
      });
    }

    return NextResponse.json({
      id: chatSession.id,
      title: chatSession.title,
      createdAt: chatSession.createdAt,
    });
  } catch (error) {
    console.error("Create session error:", error);
    return NextResponse.json(
      { error: "Failed to create session" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/chat/sessions - List user's chat sessions
 */
export async function GET(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const limit = parseInt(searchParams.get("limit") || "20", 10);
    const cursor = searchParams.get("cursor");

    // Get user
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Fetch sessions with pagination
    const sessions = await prisma.chatSession.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
      take: limit + 1, // Fetch one extra to check if there are more
      ...(cursor && {
        cursor: { id: cursor },
        skip: 1,
      }),
      select: {
        id: true,
        title: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: { messages: true },
        },
      },
    });

    // Check if there are more results
    const hasMore = sessions.length > limit;
    const results = hasMore ? sessions.slice(0, -1) : sessions;
    const nextCursor = hasMore ? results[results.length - 1]?.id : null;

    return NextResponse.json({
      sessions: results.map((s) => ({
        id: s.id,
        title: s.title,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
        messageCount: s._count.messages,
      })),
      nextCursor,
    });
  } catch (error) {
    console.error("List sessions error:", error);
    return NextResponse.json(
      { error: "Failed to list sessions" },
      { status: 500 }
    );
  }
}
