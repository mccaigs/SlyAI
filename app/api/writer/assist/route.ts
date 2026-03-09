/**
 * Phase 13 — Writer AI Assistance API
 * 
 * Handles explicit AI actions: rewrite, expand, simplify, cite
 * Uses existing execution pipeline with onboarding + style context.
 * Non-streaming: returns complete result for preview before apply.
 */
import { auth } from "@clerk/nextjs/server";
import { fetchMutation, fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { NextResponse } from "next/server";
import OpenAI from "openai";
import { generateCorrelationId, logError } from "@/lib/error-tracking";
import { executeAIWithGuardrails } from "@/lib/ai-reliability";
import { getExecutionProfile } from "@/lib/execution/execution-profile";
import { estimateProviderCostUsd } from "@/lib/execution/usage-logger";
import { checkRequestRateLimit, getRequestIpAddress } from "@/lib/request-rate-limit";
import { buildOnboardingContext } from "@/lib/onboarding-context";
import { buildStyleContext, type StyleProfile } from "@/lib/style-context";
import type { OnboardingData } from "@/types/onboarding";

const VALID_ACTIONS = ["rewrite", "expand", "simplify", "cite"] as const;
type WriterAction = (typeof VALID_ACTIONS)[number];
const WRITER_ASSIST_RATE_LIMIT = { maxRequests: 6, windowMs: 60_000 };

function buildActionPrompt(action: WriterAction, selectedText: string): string {
  const actionInstructions: Record<WriterAction, string> = {
    rewrite: `Rewrite the following text. Preserve the original meaning but improve clarity, flow, and academic quality. Return ONLY the rewritten text.`,
    expand: `Expand the following text. Add depth, detail, supporting points, or examples while maintaining the original argument. Return ONLY the expanded text.`,
    simplify: `Simplify the following text. Make it clearer and more concise without losing the core meaning. Return ONLY the simplified text.`,
    cite: `Review the following text and suggest where citations would strengthen it. For each suggestion, indicate what TYPE of source would be appropriate (e.g., "a peer-reviewed study on X", "a primary source from Y period"). Do NOT invent specific authors, titles, or URLs. Return the text with citation suggestions integrated as inline notes in square brackets.`,
  };

  return `${actionInstructions[action]}\n\n---\n${selectedText}\n---`;
}

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Please sign in." },
      { status: 401 }
    );
  }

  const rateLimit = checkRequestRateLimit({
    bucket: "api_writer_assist",
    maxRequests: WRITER_ASSIST_RATE_LIMIT.maxRequests,
    windowMs: WRITER_ASSIST_RATE_LIMIT.windowMs,
    userId,
    ipAddress: getRequestIpAddress(req),
  });

  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: "Too Many Requests",
        reason: "rate_limited",
        message: "You're sending requests too quickly. Please wait a moment and try again.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      }
    );
  }

  // Parse request body
  let action: string, selectedText: string;
  try {
    const body = await req.json();
    action = body.action;
    selectedText = body.selectedText;
  } catch {
    return NextResponse.json(
      { error: "Bad Request", message: "Invalid JSON body." },
      { status: 400 }
    );
  }

  // Validate action
  if (!action || !VALID_ACTIONS.includes(action as WriterAction)) {
    return NextResponse.json(
      { error: "Bad Request", message: `Invalid action. Must be one of: ${VALID_ACTIONS.join(", ")}` },
      { status: 400 }
    );
  }

  // Validate selected text
  if (!selectedText || typeof selectedText !== "string" || selectedText.trim().length === 0) {
    return NextResponse.json(
      { error: "Bad Request", message: "Selected text is required." },
      { status: 400 }
    );
  }

  if (selectedText.length > 10000) {
    return NextResponse.json(
      { error: "Bad Request", message: "Selected text is too long (max 10,000 characters)." },
      { status: 400 }
    );
  }

  // Check API key
  const openrouterApiKey = process.env.OPENROUTER_API_KEY;
  if (!openrouterApiKey) {
    return NextResponse.json(
      { error: "Configuration Error", message: "AI service is temporarily unavailable." },
      { status: 503 }
    );
  }

  const correlationId = generateCorrelationId();
  const startTime = Date.now();
  const executionProfile = getExecutionProfile("writer");
  const estimatedInputTokens = Math.ceil(selectedText.length / 4);
  const estimatedOutputTokens = Math.ceil(executionProfile.maxTokens * 0.5);
  const estimatedTokens = estimatedInputTokens + estimatedOutputTokens;
  const estimatedCostUsd = estimateProviderCostUsd(
    executionProfile.modelSelection,
    estimatedTokens
  );

  // Access control (kill switch + subscription + usage/model policy)
  try {
    const aiAccess = await fetchQuery(api.featureFlags.checkAIAccess, {
      feature: "chat",
    });
    if (!aiAccess.allowed) {
      return NextResponse.json(
        {
          error: "Access Denied",
          reason: aiAccess.reason,
          message: aiAccess.message || "AI features are currently disabled.",
        },
        { status: 403 }
      );
    }

    const subscriptionAccess = await fetchQuery(
      api.subscriptions.checkSubscriptionAccess,
      {}
    );
    if (!subscriptionAccess.allowed) {
      return NextResponse.json(
        {
          error: "Access Denied",
          reason: subscriptionAccess.reason,
          message: subscriptionAccess.message || "An active subscription is required.",
        },
        { status: 403 }
      );
    }

    const usageAccess = await fetchQuery(api.usageEnforcement.checkUsageLimits, {
      modelId: executionProfile.modelSelection,
      modelType: "text",
      estimatedTokens,
      estimatedCostUsd,
      executionSeconds: 30,
    });

    if (!usageAccess.allowed) {
      return NextResponse.json(
        {
          error: "Access Denied",
          reason: usageAccess.reason,
          message: usageAccess.message || "Usage limit reached.",
        },
        { status: 403 }
      );
    }
  } catch (accessError) {
    logError("Writer access control failed", accessError, {
      correlationId,
      userId,
      path: "/api/writer/assist",
      action: `writer_${action}_access_check`,
    });

    return NextResponse.json(
      {
        error: "Access Denied",
        reason: "enforcement_error",
        message: "Unable to verify access. Please try again.",
      },
      { status: 403 }
    );
  }

  // Build context: onboarding + style (fail-open on both)
  let onboardingContext = "";
  let styleContext = "";

  try {
    const userData = await fetchQuery(api.users.getMe, {});
    if (userData) {
      onboardingContext = buildOnboardingContext(
        userData.onboardingData as OnboardingData | null,
        userData.onboardingCompleted ?? false
      );
    }
  } catch {
    // Fail open
  }

  try {
    const styleProfile = await fetchQuery(api.styleProfiles.getMyStyleProfile, {});
    if (styleProfile) {
      styleContext = buildStyleContext(styleProfile as unknown as StyleProfile);
    }
  } catch {
    // Fail open
  }

  const systemPrompt = executionProfile.systemPrompt + onboardingContext + styleContext;
  const userPrompt = buildActionPrompt(action as WriterAction, selectedText);

  const openai = new OpenAI({
    apiKey: openrouterApiKey,
    baseURL: "https://openrouter.ai/api/v1",
    defaultHeaders: {
      "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "https://studentlyai.com",
      "X-Title": "StudentlyAI",
    },
    timeout: 25000,
    maxRetries: 0,
  });

  const aiResult = await executeAIWithGuardrails(
    "openrouter-writer",
    async () => {
      return await openai.chat.completions.create({
        model: executionProfile.modelSelection,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        max_tokens: executionProfile.maxTokens,
        temperature: executionProfile.temperature,
        stream: false,
      });
    },
    {
      correlationId,
      userId,
      path: "/api/writer/assist",
      action: `writer_${action}`,
      provider: "openrouter",
      model: executionProfile.modelSelection,
    },
    {
      timeoutMs: 30000,
      maxRetries: 1,
      retryDelayMs: 1000,
    }
  );

  if (!aiResult.success) {
    logError("Writer AI request failed", new Error(aiResult.errorType), {
      correlationId,
      userId,
      path: "/api/writer/assist",
      action: `writer_${action}`,
      provider: "openrouter",
      model: executionProfile.modelSelection,
      durationMs: Date.now() - startTime,
      errorType: aiResult.errorType,
    });

    return NextResponse.json(
      {
        error: "AI Service Error",
        message: aiResult.userMessage,
        correlationId,
      },
      { status: 503 }
    );
  }

  const response = aiResult.data as OpenAI.Chat.Completions.ChatCompletion;
  const result = response.choices?.[0]?.message?.content ?? "";
  const inputTokens =
    response.usage?.prompt_tokens ?? Math.ceil(userPrompt.length / 4);
  const outputTokens =
    response.usage?.completion_tokens ?? Math.ceil(result.length / 4);
  const totalTokens = inputTokens + outputTokens;
  const providerCostUsd = estimateProviderCostUsd(
    executionProfile.modelSelection,
    totalTokens
  );
  const costCents = Math.ceil(providerCostUsd * 100);

  try {
    await fetchMutation(api.usageEnforcement.logUsage, {
      type: `writer_${action}`,
      modelId: executionProfile.modelSelection,
      inputTokens,
      outputTokens,
      costCents,
      costUsd: providerCostUsd.toFixed(6),
      providerCostUsd,
      modelType: "text",
      executionSeconds: Math.ceil((Date.now() - startTime) / 1000),
      tokenCostUsd: providerCostUsd,
      imageCostUsd: 0,
      toolCostUsd: 0,
      executionCostUsd: 0,
    });
  } catch (logUsageError) {
    logError("Writer usage log failed", logUsageError, {
      correlationId,
      userId,
      path: "/api/writer/assist",
      action: `writer_${action}_log_usage`,
    });
  }

  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    level: "INFO",
    event: "writer_assist_complete",
    correlationId,
    action,
    inputLength: selectedText.length,
    outputLength: result.length,
    durationMs: Date.now() - startTime,
  }));

  return NextResponse.json({
    result,
    action,
    correlationId,
  });
}
