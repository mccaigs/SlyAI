import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { canUse, incrementUsage, formatEntitlementError } from "@/lib/entitlements";
import { createGroup, listGroups, GroupLimitError } from "@/lib/groups/group-service";
import { Logger } from "@/lib/observability/logger";
import { generateId } from "@/lib/id-utils";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function GET(_req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  try {
    const groups = await listGroups(session.user.id);
    return NextResponse.json({ groups });
  } catch (error) {
    console.error("Failed to list groups:", error);
    return NextResponse.json(
      { error: "Failed to list groups" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const requestId = generateId();
  const logger = new Logger({
    requestId,
    route: "/api/groups",
    method: "POST",
  });

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  const userId = session.user.id;

  // Check entitlement for study groups
  const entitlement = await canUse(userId, "study_groups");
  if (!entitlement.allowed) {
    const errorMessage = formatEntitlementError(entitlement, "Study Groups");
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
    const { name, description, isPublic } = body;

    if (!name || typeof name !== "string") {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    const group = await createGroup({
      userId,
      name,
      description,
      isPublic,
      logger,
    });

    return NextResponse.json({
      group,
      remaining: entitlement.remaining - 1,
    });
  } catch (error) {
    if (error instanceof GroupLimitError) {
      return NextResponse.json(
        { error: error.message, code: "LIMIT_REACHED" },
        { status: 402 }
      );
    }

    console.error("Failed to create group:", error);
    return NextResponse.json(
      { error: "Failed to create group" },
      { status: 500 }
    );
  }
}
