import { auth } from '@/lib/convex-auth-server';
import { prisma } from '@/lib/prisma';
import { NextResponse, NextRequest } from 'next/server';

// DELETE /api/files/[fileId]/assign/[projectId] - Remove file from project
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ fileId: string; projectId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { fileId, projectId } = await params;

  // Verify file ownership
  const file = await prisma.file.findFirst({
    where: {
      id: fileId,
      userId: session.user.id,
    },
  });

  if (!file) {
    return NextResponse.json({ error: 'File not found' }, { status: 404 });
  }

  // Delete the association
  await prisma.fileProject.delete({
    where: {
      fileId_projectId: {
        fileId,
        projectId,
      },
    },
  }).catch(() => {
    // Association might not exist, that's okay
  });

  return NextResponse.json({ success: true });
}
