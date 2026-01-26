import { auth } from '@/lib/convex-auth-server';
import { prisma } from '@/lib/prisma';
import { NextResponse, NextRequest } from 'next/server';

// GET /api/chat/sessions/[sessionId] - Get a chat session with messages
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { sessionId } = await params;

  const chatSession = await prisma.chatSession.findFirst({
    where: {
      id: sessionId,
      userId: session.user.id,
    },
    include: {
      ChatMessage: {
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  if (!chatSession) {
    return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  }

  return NextResponse.json(chatSession);
}

// DELETE /api/chat/sessions/[sessionId] - Delete a chat session
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { sessionId } = await params;

  // Verify ownership
  const chatSession = await prisma.chatSession.findFirst({
    where: {
      id: sessionId,
      userId: session.user.id,
    },
  });

  if (!chatSession) {
    return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  }

  // Delete messages first (cascade should handle this, but be explicit)
  await prisma.chatMessage.deleteMany({
    where: { sessionId },
  });

  // Delete the session
  await prisma.chatSession.delete({
    where: { id: sessionId },
  });

  return NextResponse.json({ success: true });
}

// PATCH /api/chat/sessions/[sessionId] - Update a chat session (rename)
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { sessionId } = await params;
  const body = await req.json();
  const { title } = body;

  // Verify ownership
  const chatSession = await prisma.chatSession.findFirst({
    where: {
      id: sessionId,
      userId: session.user.id,
    },
  });

  if (!chatSession) {
    return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  }

  const updated = await prisma.chatSession.update({
    where: { id: sessionId },
    data: {
      ...(title !== undefined && { title: title.trim() }),
      updatedAt: new Date(),
    },
  });

  return NextResponse.json(updated);
}
