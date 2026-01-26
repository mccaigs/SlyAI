import { auth } from '@/lib/convex-auth-server';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getFileTypeLabel } from '@/lib/files/storage';

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const files = await prisma.file.findMany({
    where: { userId: session.user.id },
    include: {
      projects: {
        include: {
          Folder: {
            select: {
              id: true,
              name: true,
              icon: true,
            },
          },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  const formattedFiles = files.map((file) => ({
    id: file.id,
    name: file.name,
    mimeType: file.mimeType,
    type: getFileTypeLabel(file.mimeType),
    size: file.size,
    createdAt: file.createdAt,
    hasExtractedText: !!file.extractedText,
    projects: file.projects.map((fp) => ({
      id: fp.Folder.id,
      name: fp.Folder.name,
      icon: fp.Folder.icon,
    })),
  }));

  return NextResponse.json(formattedFiles);
}
