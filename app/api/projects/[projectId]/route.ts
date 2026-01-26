import { auth } from '@/lib/convex-auth-server';
import { prisma } from '@/lib/prisma';
import { NextResponse, NextRequest } from 'next/server';

// GET /api/projects/[projectId] - Get a single project with its chats
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { projectId } = await params;

  const project = await prisma.folder.findFirst({
    where: {
      id: projectId,
      userId: session.user.id,
    },
    include: {
      ChatSession: {
        orderBy: { updatedAt: 'desc' },
        take: 50,
      },
    },
  });

  if (!project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  return NextResponse.json(project);
}

// PATCH /api/projects/[projectId] - Update a project
// NOTE: memoryScope is IMMUTABLE and cannot be changed after creation
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { projectId } = await params;
  const body = await req.json();
  const { name, icon, color, systemPrompt, instructions, memoryScope } = body;

  // SECURITY: Reject any attempt to modify memoryScope
  if (memoryScope !== undefined) {
    return NextResponse.json(
      { error: 'Memory scope cannot be changed after project creation' },
      { status: 400 }
    );
  }

  // Verify ownership
  const existing = await prisma.folder.findFirst({
    where: {
      id: projectId,
      userId: session.user.id,
    },
  });

  if (!existing) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  const project = await prisma.folder.update({
    where: { id: projectId },
    data: {
      ...(name !== undefined && { name: name.trim() }),
      ...(icon !== undefined && { icon }),
      ...(color !== undefined && { color }),
      ...(systemPrompt !== undefined && { systemPrompt }),
      ...(instructions !== undefined && { instructions }),
      updatedAt: new Date(),
    },
  });

  return NextResponse.json(project);
}

// DELETE /api/projects/[projectId] - Delete a project
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { projectId } = await params;

  // Verify ownership and check if default
  const existing = await prisma.folder.findFirst({
    where: {
      id: projectId,
      userId: session.user.id,
    },
  });

  if (!existing) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  if (existing.isDefault) {
    return NextResponse.json({ error: 'Cannot delete the default project' }, { status: 400 });
  }

  // Move chats to default project or unassign them
  const defaultProject = await prisma.folder.findFirst({
    where: {
      userId: session.user.id,
      isDefault: true,
    },
  });

  // Update chats to move to default project
  await prisma.chatSession.updateMany({
    where: { folderId: projectId },
    data: { folderId: defaultProject?.id || null },
  });

  // Delete the project
  await prisma.folder.delete({
    where: { id: projectId },
  });

  return NextResponse.json({ success: true });
}
