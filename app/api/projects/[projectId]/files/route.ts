import { auth } from '@/lib/convex-auth-server';
import { prisma } from '@/lib/prisma';
import { NextResponse, NextRequest } from 'next/server';
import { getFileTypeLabel } from '@/lib/files/storage';

// GET /api/projects/[projectId]/files - Get files assigned to a project
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { projectId } = await params;

  // Verify project ownership
  const project = await prisma.folder.findFirst({
    where: {
      id: projectId,
      userId: session.user.id,
    },
  });

  if (!project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  // Get files assigned to this project
  const fileProjects = await prisma.fileProject.findMany({
    where: { projectId },
    include: {
      File: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  const files = fileProjects.map((fp) => ({
    id: fp.File.id,
    name: fp.File.name,
    mimeType: fp.File.mimeType,
    type: getFileTypeLabel(fp.File.mimeType),
    size: fp.File.size,
    createdAt: fp.File.createdAt,
    hasExtractedText: !!fp.File.extractedText,
    assignedAt: fp.createdAt,
  }));

  return NextResponse.json({
    project: {
      id: project.id,
      name: project.name,
      icon: project.icon,
      memoryScope: project.memoryScope,
    },
    files,
    count: files.length,
  });
}
