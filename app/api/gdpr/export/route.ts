/**
 * GDPR Data Export Endpoint
 * GET /api/gdpr/export
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { exportUserDataAsJson } from "@/lib/gdpr/data-export";
import { createRequestLogger, logRequest, trackRequestTiming } from "@/lib/observability/logger";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function GET(_request: NextRequest) {
  const timer = trackRequestTiming();
  const logger = createRequestLogger({
    route: "/api/gdpr/export",
    method: "GET",
  });

  try {
    const session = await auth();

    if (!session?.user?.id) {
      await logRequest({
        correlationId: logger.getCorrelationId(),
        endpoint: "/api/gdpr/export",
        method: "GET",
        statusCode: 401,
        durationMs: timer.end(),
      });

      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    logger.info("Exporting user data", { userId: session.user.id });

    const jsonData = await exportUserDataAsJson(session.user.id);

    await logRequest({
      correlationId: logger.getCorrelationId(),
      userId: session.user.id,
      endpoint: "/api/gdpr/export",
      method: "GET",
      statusCode: 200,
      durationMs: timer.end(),
    });

    return new NextResponse(jsonData, {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="my-data-${session.user.id}.json"`,
      },
    });
  } catch (error) {
    logger.error("Failed to export user data", error);

    await logRequest({
      correlationId: logger.getCorrelationId(),
      endpoint: "/api/gdpr/export",
      method: "GET",
      statusCode: 500,
      durationMs: timer.end(),
      errorMessage: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined,
    });

    return NextResponse.json(
      { error: "Failed to export data" },
      { status: 500 }
    );
  }
}
