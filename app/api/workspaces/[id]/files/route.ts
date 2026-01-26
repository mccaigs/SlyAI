import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import {
  addFileToWorkspace,
  removeFileFromWorkspace,
  hasWorkspaceAccess,
} from "@/lib/workspaces/workspace-service";
import { prisma } from "@/lib/prisma";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const access = await hasWorkspaceAccess(id, session.user.id);
    if (!access.hasAccess) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const workspaceFiles = await prisma.workspaceFile.findMany({
      where: { workspaceId: id },
      orderBy: { addedAt: "desc" },
    });

    const fileIds = workspaceFiles.map(wf => wf.fileId);
    const files = await prisma.userFile.findMany({
      where: { id: { in: fileIds } },
      select: {
        id: true,
        filename: true,
        originalName: true,
        mimeType: true,
        fileSize: true,
        isProcessed: true,
        uploadedAt: true,
      },
    });

    const filesWithMeta = workspaceFiles.map(wf => {
      const file = files.find(f => f.id === wf.fileId);
      return {
        ...file,
        addedAt: wf.addedAt,
      };
    }).filter(Boolean);

    return NextResponse.json({ files: filesWithMeta });
  } catch (error) {
    console.error("Failed to get workspace files:", error);
    return NextResponse.json(
      { error: "Failed to get files" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const body = await req.json();
    const { fileId } = body;

    if (!fileId) {
      return NextResponse.json({ error: "fileId is required" }, { status: 400 });
    }

    await addFileToWorkspace(id, fileId, session.user.id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to add file to workspace:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to add file" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const { searchParams } = new URL(req.url);
    const fileId = searchParams.get("fileId");

    if (!fileId) {
      return NextResponse.json({ error: "fileId is required" }, { status: 400 });
    }

    await removeFileFromWorkspace(id, fileId, session.user.id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to remove file from workspace:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to remove file" },
      { status: 400 }
    );
  }
}
