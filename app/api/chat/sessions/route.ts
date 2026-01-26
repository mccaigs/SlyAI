import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { generateId } from "@/lib/id-utils";

interface CreateSessionRequest {
  title?: string;
  folderId?: string;
  /** Initial message to start the conversation */
  initialMessage?: string;
  /** Explicit scope - defaults based on folderId if not provided */
  scope?: 'GLOBAL' | 'PROJECT';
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
    const { title, folderId, initialMessage, scope: requestedScope } = body;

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

    // Determine scope: use explicit scope if provided, otherwise infer from folderId
    const scope = requestedScope || (folderId ? 'PROJECT' : 'GLOBAL');

    // Create the session
    const chatSession = await prisma.chatSession.create({
      data: {
        id: generateId(),
        userId: user.id,
        title: sessionTitle,
        folderId: folderId || null,
        scope,
        memoryEnabled: false, // Default to false for now
        updatedAt: new Date(),
      },
    });

    // If there's an initial message, save it
    if (initialMessage) {
      await prisma.chatMessage.create({
        data: {
          id: generateId(),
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
 * Query params:
 * - standalone: "true" to get only standalone chats (folderId = null)
 * - projectId: filter by specific project/folder
 * - limit: pagination limit (default 20)
 * - cursor: pagination cursor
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
    const standalone = searchParams.get("standalone") === "true";
    const projectId = searchParams.get("projectId");

    // Get user
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Build where clause based on filters
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const whereClause: any = { userId: user.id };
    
    if (standalone) {
      // Only standalone/global chats - use scope field (preferred) with folderId fallback
      whereClause.scope = 'GLOBAL';
    } else if (projectId) {
      // Only chats for specific project
      whereClause.folderId = projectId;
    }
    // If neither, return all chats

    // Fetch sessions with pagination
    const sessions = await prisma.chatSession.findMany({
      where: whereClause,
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
        folderId: true,
        scope: true,
        memoryEnabled: true,
        _count: {
          select: { ChatMessage: true },
        },
      },
    });

    // Check if there are more results
    const hasMore = sessions.length > limit;
    const results = hasMore ? sessions.slice(0, -1) : sessions;
    const nextCursor = hasMore ? results[results.length - 1]?.id : null;

    return NextResponse.json({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      sessions: results.map((s: any) => ({
        id: s.id,
        title: s.title,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
        folderId: s.folderId,
        scope: s.scope,
        memoryEnabled: s.memoryEnabled,
        messageCount: s._count.ChatMessage,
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
