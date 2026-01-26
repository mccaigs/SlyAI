import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { canUse, formatEntitlementError } from "@/lib/entitlements";
import { createWorkspace, listWorkspaces, WorkspaceLimitError } from "@/lib/workspaces/workspace-service";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { generateId } from "@/lib/id-utils";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function GET(_req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  try {
    const workspaces = await listWorkspaces(session.user.id);
    return NextResponse.json({ workspaces });
  } catch (error) {
    console.error("Failed to list workspaces:", error);
    return NextResponse.json(
      { error: "Failed to list workspaces" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  const userId = session.user.id;

  // Check entitlement for workspaces
  const entitlement = await canUse(userId, "workspaces");
  if (!entitlement.allowed) {
    const errorMessage = formatEntitlementError(entitlement, "Workspaces");
    return NextResponse.json(
      {
        error: errorMessage,
        code: entitlement.reason === "no_subscription" ? "SUBSCRIPTION_REQUIRED" : "LIMIT_REACHED",
        remaining: entitlement.remaining,
        limit: entitlement.limit,
      },
      { status: 402 }
    );
  }

  try {
    const body = await req.json();
    const { name, description, color, icon } = body;

    if (!name || typeof name !== "string") {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    const workspace = await createWorkspace({
      userId,
      name,
      description,
      color,
      icon,
    });

    return NextResponse.json({
      workspace,
      remaining: entitlement.remaining - 1,
    });
  } catch (error) {
    if (error instanceof WorkspaceLimitError) {
      return NextResponse.json(
        { error: error.message, code: "LIMIT_REACHED" },
        { status: 402 }
      );
    }

    console.error("Failed to create workspace:", error);
    return NextResponse.json(
      { error: "Failed to create workspace" },
      { status: 500 }
    );
  }
}
