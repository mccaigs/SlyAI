import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import {
  getWorkspaceMessages,
  addWorkspaceMessage,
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
    const { searchParams } = new URL(req.url);
    const limit = searchParams.get("limit");
    const before = searchParams.get("before");

    const messages = await getWorkspaceMessages(id, session.user.id, {
      limit: limit ? parseInt(limit, 10) : undefined,
      before: before || undefined,
    });

    return NextResponse.json({ messages });
  } catch (error) {
    console.error("Failed to get workspace messages:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to get messages" },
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
    const { content, role } = body;

    if (!content || typeof content !== "string") {
      return NextResponse.json({ error: "content is required" }, { status: 400 });
    }

    if (role !== "user" && role !== "assistant") {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    }

    const message = await addWorkspaceMessage({
      workspaceId: id,
      userId: session.user.id,
      role,
      content,
    });

    return NextResponse.json({ message });
  } catch (error) {
    console.error("Failed to add workspace message:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to add message" },
      { status: 400 }
    );
  }
}
