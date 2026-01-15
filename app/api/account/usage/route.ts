import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getUserUsageStats } from "@/lib/entitlements";

/**
 * Usage Dashboard API
 * 
 * Returns comprehensive usage statistics for the current user.
 * Used by the dashboard to display remaining usage across all features.
 */
export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  try {
    const stats = await getUserUsageStats(session.user.id);
    return NextResponse.json(stats);
  } catch (error) {
    console.error("Failed to get usage stats:", error);
    return NextResponse.json(
      { error: "Failed to get usage statistics" },
      { status: 500 }
    );
  }
}
