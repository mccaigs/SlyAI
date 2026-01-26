/**
 * GDPR Data Deletion Endpoint
 * POST /api/gdpr/delete
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { requestDataDeletion, getDeletionRequestStatus } from "@/lib/gdpr/data-deletion";
import { createRequestLogger, logRequest, trackRequestTiming } from "@/lib/observability/logger";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function POST(_request: NextRequest) {
  const timer = trackRequestTiming();
  const logger = createRequestLogger({
    route: "/api/gdpr/delete",
    method: "POST",
  });

  try {
    const session = await auth();

    if (!session?.user?.id) {
      await logRequest({
        correlationId: logger.getCorrelationId(),
        endpoint: "/api/gdpr/delete",
        method: "POST",
        statusCode: 401,
        durationMs: timer.end(),
      });

      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    logger.info("Requesting data deletion", { userId: session.user.id });

    const requestId = await requestDataDeletion(
      session.user.id,
      session.user.id,
      "full"
    );

    await logRequest({
      correlationId: logger.getCorrelationId(),
      userId: session.user.id,
      endpoint: "/api/gdpr/delete",
      method: "POST",
      statusCode: 200,
      durationMs: timer.end(),
      metadata: { requestId },
    });

    return NextResponse.json({
      success: true,
      requestId,
      message: "Data deletion request submitted. You will be logged out shortly.",
    });
  } catch (error) {
    logger.error("Failed to request data deletion", error);

    await logRequest({
      correlationId: logger.getCorrelationId(),
      endpoint: "/api/gdpr/delete",
      method: "POST",
      statusCode: 500,
      durationMs: timer.end(),
      errorMessage: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined,
    });

    return NextResponse.json(
      { error: "Failed to request data deletion" },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const timer = trackRequestTiming();
  const logger = createRequestLogger({
    route: "/api/gdpr/delete",
    method: "GET",
  });

  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const requestId = searchParams.get("requestId");

    if (!requestId) {
      return NextResponse.json(
        { error: "requestId required" },
        { status: 400 }
      );
    }

    const status = await getDeletionRequestStatus(requestId);

    await logRequest({
      correlationId: logger.getCorrelationId(),
      userId: session.user.id,
      endpoint: "/api/gdpr/delete",
      method: "GET",
      statusCode: 200,
      durationMs: timer.end(),
    });

    return NextResponse.json(status);
  } catch (error) {
    logger.error("Failed to get deletion status", error);

    await logRequest({
      correlationId: logger.getCorrelationId(),
      endpoint: "/api/gdpr/delete",
      method: "GET",
      statusCode: 500,
      durationMs: timer.end(),
      errorMessage: error instanceof Error ? error.message : String(error),
    });

    return NextResponse.json(
      { error: "Failed to get deletion status" },
      { status: 500 }
    );
  }
}
