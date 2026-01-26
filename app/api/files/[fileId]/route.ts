import { auth } from '@/lib/convex-auth-server';
import { prisma } from '@/lib/prisma';
import { NextResponse, NextRequest } from 'next/server';
import { fileStorage } from '@/lib/files/storage';

// GET /api/files/[fileId] - Get file details with preview
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ fileId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { fileId } = await params;

  const file = await prisma.file.findFirst({
    where: {
      id: fileId,
      userId: session.user.id,
    },
    include: {
      projects: {
        include: {
          Folder: {
            select: { id: true, name: true, icon: true },
          },
        },
      },
    },
  });

  if (!file) {
    return NextResponse.json({ error: 'File not found' }, { status: 404 });
  }

  // Return file with preview (first 5000 chars of extracted text)
  return NextResponse.json({
    id: file.id,
    name: file.name,
    mimeType: file.mimeType,
    size: file.size,
    createdAt: file.createdAt,
    hasExtractedText: !!file.extractedText,
    preview: file.extractedText?.slice(0, 5000) || null,
    projects: file.projects.map((fp) => ({
      id: fp.Folder.id,
      name: fp.Folder.name,
      icon: fp.Folder.icon,
    })),
  });
}

// DELETE /api/files/[fileId] - Delete a file
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ fileId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { fileId } = await params;

  const file = await prisma.file.findFirst({
    where: {
      id: fileId,
      userId: session.user.id,
    },
  });

  if (!file) {
    return NextResponse.json({ error: 'File not found' }, { status: 404 });
  }

  // Delete from storage
  await fileStorage.delete(file.storageKey);

  // Delete from database (cascades to FileProject)
  await prisma.file.delete({
    where: { id: fileId },
  });

  return NextResponse.json({ success: true });
}
