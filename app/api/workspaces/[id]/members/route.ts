import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import {
  getWorkspaceMembers,
  generateInviteCode,
  revokeInviteCode,
  removeMember,
} from "@/lib/workspaces/workspace-service";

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
    const members = await getWorkspaceMembers(id, session.user.id);
    return NextResponse.json(members);
  } catch (error) {
    console.error("Failed to get workspace members:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to get members" },
      { status: 400 }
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
    const { action } = body;

    if (action === "generate_invite") {
      const inviteCode = await generateInviteCode(id, session.user.id);
      return NextResponse.json({ inviteCode });
    }

    if (action === "revoke_invite") {
      await revokeInviteCode(id, session.user.id);
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Failed to manage invite:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to manage invite" },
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
    const memberUserId = searchParams.get("userId");

    if (!memberUserId) {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }

    await removeMember(id, memberUserId, session.user.id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to remove member:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to remove member" },
      { status: 400 }
    );
  }
}
