import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { joinWorkspaceByCode, leaveWorkspace } from "@/lib/workspaces/workspace-service";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { inviteCode } = body;

    if (!inviteCode || typeof inviteCode !== "string") {
      return NextResponse.json({ error: "inviteCode is required" }, { status: 400 });
    }

    const workspace = await joinWorkspaceByCode(inviteCode, session.user.id);

    return NextResponse.json({
      workspace: {
        id: workspace.id,
        name: workspace.name,
        description: workspace.description,
      },
    });
  } catch (error) {
    console.error("Failed to join workspace:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to join workspace" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const workspaceId = searchParams.get("workspaceId");

    if (!workspaceId) {
      return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });
    }

    await leaveWorkspace(workspaceId, session.user.id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to leave workspace:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to leave workspace" },
      { status: 400 }
    );
  }
}
