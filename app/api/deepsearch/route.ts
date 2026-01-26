/**
 * DeepSearch API Endpoint
 * 
 * POST /api/deepsearch
 * 
 * Execute a research-grade query with citations and structured analysis.
 * This is NOT a chat endpoint - it runs a multi-step research pipeline.
 */

import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { requireActiveSubscription, getUserSubscription, incrementSearchCredits } from "@/lib/subscription";
import { generateId } from "@/lib/id-utils";
import { Logger } from "@/lib/observability/logger";
import {
  executeDeepSearchPipeline,
  saveDeepSearchRun,
  type SearchDepth,
  type SourceType,
  type CitationStyle,
  type DeepSearchRequest,
} from "@/lib/deepsearch";

interface ApiRequest extends DeepSearchRequest {
  citationStyle?: CitationStyle;
}

export async function POST(req: Request) {
  const requestId = generateId();
  const logger = new Logger({
    requestId,
    route: "/api/deepsearch",
    method: "POST",
  });

  try {
    // Parse request body
    const body = (await req.json()) as ApiRequest | null;

    if (!body?.query?.trim()) {
      return NextResponse.json(
        { error: "Query is required" },
        { status: 400 }
      );
    }

    // Validate depth
    const validDepths: SearchDepth[] = ["quick", "standard", "exhaustive"];
    const depth: SearchDepth = validDepths.includes(body.depth as SearchDepth) 
      ? (body.depth as SearchDepth) 
      : "standard";

    // Validate sources
    const validSources: SourceType[] = ["web", "academic", "government", "mixed"];
    const sources: SourceType = validSources.includes(body.sources as SourceType)
      ? (body.sources as SourceType)
      : "mixed";

    // Validate citation style
    const validStyles: CitationStyle[] = ["apa", "harvard", "mla", "chicago"];
    const citationStyle: CitationStyle = validStyles.includes(body.citationStyle as CitationStyle)
      ? (body.citationStyle as CitationStyle)
      : "apa";

    // Authenticate user
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorised" },
        { status: 401 }
      );
    }

    const userId = session.user.id;

    // Check subscription status
    const subscription = await getUserSubscription(userId);
    if (subscription.status !== "active") {
      return NextResponse.json(
        { 
          error: "Active subscription required",
          code: "SUBSCRIPTION_REQUIRED",
        },
        { status: 402 }
      );
    }

    // Check DeepSearch credits
    if (!subscription.canUseSearch) {
      return NextResponse.json(
        {
          error: "DeepSearch credit limit reached",
          code: "CREDIT_LIMIT_REACHED",
          creditsUsed: subscription.searchCreditsUsed,
          creditsLimit: subscription.searchCreditsLimit,
        },
        { status: 429 }
      );
    }

    // Get user's plan ID for model routing
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { Subscription: true },
    });

    const planSlug = user?.Subscription?.plan || "free";
    const plan = await prisma.plan.findUnique({
      where: { slug: planSlug },
    });

    if (!plan) {
      logger.error("Plan not found for user", undefined, { planSlug });
      return NextResponse.json(
        { error: "Plan configuration error" },
        { status: 500 }
      );
    }

    logger.info("DeepSearch request started", {
      depth,
      sources,
      citationStyle,
      queryLength: body.query.length,
    });

    const startTime = Date.now();

    // Execute the DeepSearch pipeline
    const response = await executeDeepSearchPipeline({
      requestId,
      userId,
      planId: plan.id,
      query: body.query.trim(),
      depth,
      sources,
      citationStyle,
      logger,
    });

    const durationMs = Date.now() - startTime;

    // Increment search credits used
    await incrementSearchCredits(userId);

    // Save the run to database (fire-and-forget)
    saveDeepSearchRun(
      userId,
      body.query.trim(),
      depth,
      sources,
      citationStyle,
      response,
      durationMs
    ).catch(err => logger.error("Failed to save DeepSearch run", err instanceof Error ? err : undefined));

    logger.info("DeepSearch completed", { durationMs });

    return NextResponse.json({
      ...response,
      durationMs,
    });

  } catch (error) {
    logger.error("DeepSearch request failed", error instanceof Error ? error : undefined);
    
    return NextResponse.json(
      { 
        error: "An error occurred while processing your research request",
        code: "INTERNAL_ERROR",
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/deepsearch
 * 
 * Get user's DeepSearch history
 */
export async function GET(req: Request) {
  const requestId = generateId();
  const logger = new Logger({
    requestId,
    route: "/api/deepsearch",
    method: "GET",
  });

  try {
    // Authenticate user
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorised" },
        { status: 401 }
      );
    }

    const userId = session.user.id;
    const url = new URL(req.url);
    const limit = parseInt(url.searchParams.get("limit") || "10", 10);
    const runId = url.searchParams.get("id");

    // If specific run ID requested
    if (runId) {
      const run = await prisma.deepSearchRun.findFirst({
        where: {
          id: runId,
          userId,
        },
      });

      if (!run) {
        return NextResponse.json(
          { error: "DeepSearch run not found" },
          { status: 404 }
        );
      }

      return NextResponse.json(run);
    }

    // Get history
    const history = await prisma.deepSearchRun.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: Math.min(limit, 50),
      select: {
        id: true,
        query: true,
        depth: true,
        sources: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ history });

  } catch (error) {
    logger.error("Failed to fetch DeepSearch history", error instanceof Error ? error : undefined);
    
    return NextResponse.json(
      { error: "Failed to fetch history" },
      { status: 500 }
    );
  }
}
