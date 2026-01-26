import { auth } from '@/lib/convex-auth-server';
import { prisma } from '@/lib/prisma';
import { generateId } from '@/lib/id-utils';
import { NextResponse } from 'next/server';

// GET /api/projects - List all projects for the user
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const projects = await prisma.folder.findMany({
    where: { userId: session.user.id },
    include: {
      _count: {
        select: { ChatSession: true },
      },
    },
    orderBy: [
      { isDefault: 'desc' },
      { updatedAt: 'desc' },
    ],
  });

  // Ensure user has a default project
  if (!projects.some(p => p.isDefault)) {
    const defaultProject = await prisma.folder.create({
      data: {
        id: generateId(),
        userId: session.user.id,
        name: 'General',
        icon: '💬',
        isDefault: true,
        updatedAt: new Date(),
      },
      include: {
        _count: {
          select: { ChatSession: true },
        },
      },
    });
    projects.unshift(defaultProject);
  }

  return NextResponse.json(projects);
}

// POST /api/projects - Create a new project
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();
  const { name, icon, color, systemPrompt, instructions, memoryScope } = body;

  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    return NextResponse.json({ error: 'Name is required' }, { status: 400 });
  }

  // Validate memoryScope - must be one of the allowed values
  const validMemoryScopes = ['PROJECT_ONLY', 'GLOBAL'];
  const scope = validMemoryScopes.includes(memoryScope) ? memoryScope : 'PROJECT_ONLY';

  const project = await prisma.folder.create({
    data: {
      id: generateId(),
      userId: session.user.id,
      name: name.trim(),
      icon: icon || null,
      color: color || null,
      systemPrompt: systemPrompt || null,
      instructions: instructions || null,
      memoryScope: scope,
      isDefault: false,
      updatedAt: new Date(),
    },
    include: {
      _count: {
        select: { ChatSession: true },
      },
    },
  });

  return NextResponse.json(project, { status: 201 });
}
