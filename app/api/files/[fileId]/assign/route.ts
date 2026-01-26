import { auth } from '@/lib/convex-auth-server';
import { prisma } from '@/lib/prisma';
import { NextResponse, NextRequest } from 'next/server';

// POST /api/files/[fileId]/assign - Assign file to project(s)
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ fileId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { fileId } = await params;
  const body = await req.json();
  const { projectId, projectIds } = body;

  // Support both single projectId and array of projectIds
  const idsToAssign: string[] = projectIds || (projectId ? [projectId] : []);

  if (idsToAssign.length === 0) {
    return NextResponse.json({ error: 'No project IDs provided' }, { status: 400 });
  }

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

  // Verify project ownership for all projects
  const projects = await prisma.folder.findMany({
    where: {
      id: { in: idsToAssign },
      userId: session.user.id,
    },
  });

  if (projects.length !== idsToAssign.length) {
    return NextResponse.json({ error: 'One or more projects not found' }, { status: 404 });
  }

  // Create associations (upsert to avoid duplicates)
  await prisma.fileProject.createMany({
    data: idsToAssign.map((pid) => ({
      fileId,
      projectId: pid,
    })),
    skipDuplicates: true,
  });

  return NextResponse.json({ success: true, assignedTo: idsToAssign });
}
