/**
 * Admin Endpoint: Latency Metrics
 * 
 * GET /api/admin/metrics/latency
 * Returns latency statistics (P50, P95, P99) for all routes and AI execution
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { getAllLatencyStats, getAiLatencyStats } from "@/lib/observability/metrics";
import { Logger } from "@/lib/observability/logger";
import { getRequestId } from "@/lib/observability/request-context";

export async function GET(request: NextRequest) {
  const requestId = await getRequestId();
  const logger = new Logger({ requestId, route: "/api/admin/metrics/latency", method: "GET" });
  
  try {
    // Check authentication
    const session = await auth();
    
    if (!session?.user) {
      logger.warn("Unauthorized access attempt to metrics endpoint");
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // TODO: Add role check when RBAC is fully implemented
    // For now, any authenticated user can access (will be restricted in Phase 3)
    
    logger.info("Fetching latency metrics", { userId: session.user.id });

    // Get filter from query params
    const { searchParams } = new URL(request.url);
    const filter = searchParams.get("filter"); // "all" or "ai"

    let stats;
    if (filter === "ai") {
      stats = getAiLatencyStats();
    } else {
      stats = getAllLatencyStats();
    }

    return NextResponse.json({
      success: true,
      data: {
        metrics: stats,
        timestamp: Date.now(),
        filter: filter || "all",
      },
    });
  } catch (error) {
    logger.error("Failed to fetch latency metrics", error);
    
    return NextResponse.json(
      { 
        error: "Internal server error",
        message: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    );
  }
}
