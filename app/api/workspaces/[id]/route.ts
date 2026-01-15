import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  getWorkspace,
  updateWorkspace,
  deleteWorkspace,
} from "@/lib/workspaces/workspace-service";

export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  try {
    const workspace = await getWorkspace(params.id, session.user.id);
    return NextResponse.json({ workspace });
  } catch (error) {
    console.error("Failed to get workspace:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to get workspace" },
      { status: 404 }
    );
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { name, description, color, icon } = body;

    const workspace = await updateWorkspace({
      workspaceId: params.id,
      userId: session.user.id,
      name,
      description,
      color,
      icon,
    });

    return NextResponse.json({ workspace });
  } catch (error) {
    console.error("Failed to update workspace:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update workspace" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  try {
    await deleteWorkspace(params.id, session.user.id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete workspace:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to delete workspace" },
      { status: 400 }
    );
  }
}
