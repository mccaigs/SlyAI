// app/api/chat/route.ts
// AI Chat endpoint with HARD subscription, usage, and kill switch enforcement
// PHASE 2: Added timeout, circuit breaker, and observability
// PHASE 3: Added execution profile enforcement
// PHASE 3.6: Feature-flagged onboarding context enrichment
// PHASE 12: Style Intelligence v1 — additive style context injection
import { auth } from "@clerk/nextjs/server";
import { fetchMutation, fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { NextResponse } from "next/server";
import { OpenAIStream, StreamingTextResponse } from "ai";
import OpenAI from "openai";
import { 
  generateCorrelationId, 
  logError 
} from "@/lib/error-tracking";
import { 
  executeAIWithGuardrails, 
  getUserSafeErrorMessage 
} from "@/lib/ai-reliability";
import { 
  getExecutionProfile, 
  routeAutoTool,
  type ExecutionProfile 
} from "@/lib/execution/execution-profile";
import { 
  createUsageLog,
  estimateProviderCostUsd,
  type UsageLoggerOptions
} from "@/lib/execution/usage-logger";
import { checkRequestRateLimit, getRequestIpAddress } from "@/lib/request-rate-limit";
import { buildOnboardingContext } from "@/lib/onboarding-context";
import { buildStyleContext, type StyleProfile } from "@/lib/style-context";
import type { OnboardingData } from "@/types/onboarding";

const DEFAULT_WRITING_MODE = "assist" as const;
type WritingMode = "assist" | "write_for_me_when_asked";
const MY_STYLE_TOOL_ID = "my_style";
const CHAT_RATE_LIMIT = { maxRequests: 10, windowMs: 60_000 };

function getMyStyleInstruction(writingMode: WritingMode): string {
  const modeInstruction =
    writingMode === "write_for_me_when_asked"
      ? "The user has chosen \"Write for me when I ask.\" When the user explicitly asks for full passages or drafts, you may provide them."
      : "The user has chosen \"Assist my writing.\" Prioritise explanation, scaffolding, and improvement guidance over fully authored passages.";

  return `\n\nUse the user's writing style and tone as described above when available.\nMatch structure, voice, and pacing.\nWhether to assist or fully write is determined by the user's declared preference.\n${modeInstruction}\nDo not invent traits.\nDo not reduce accuracy or safety.`;
}

/**
 * Subscription enforcement result type
 */
interface EnforcementCheck {
  allowed: boolean;
  reason?: string;
  message?: string;
}

function inferModelTypeFromTool(toolId: string): "text" | "image" | "code" | "embedding" | "tool" {
  if (toolId === "create_images") return "image";
  if (toolId === "code" || toolId === "analyse_data") return "code";
  if (
    toolId === "deep_search" ||
    toolId === "research" ||
    toolId === "auto"
  ) {
    return "tool";
  }
  return "text";
}

/**
 * PHASE 1: HARD ENFORCEMENT
 * Core checks that must pass before ANY AI call:
 * 1. Kill switch check (feature flags)
 * 2. Subscription check (active subscription required)
 * 
 * If any check fails, return immediately with a clear error.
 * NO EXCEPTIONS. NO SOFT WARNINGS.
 */
async function enforceAccessControl(): Promise<EnforcementCheck> {
  // 1. Check kill switch first (fastest check)
  try {
    const aiAccess = await fetchQuery(api.featureFlags.checkAIAccess, {
      feature: "chat"
    });

    if (!aiAccess.allowed) {
      return {
        allowed: false,
        reason: aiAccess.reason,
        message: aiAccess.message || "AI features are currently disabled.",
      };
    }
  } catch (error) {
    console.error(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "ERROR",
      event: "enforcement_check_failed",
      check: "kill_switch",
      route: "/api/chat",
      error: error instanceof Error ? { name: error.name, message: error.message } : { type: typeof error },
    }));
    // Fail closed - if we can't check, deny access
    return {
      allowed: false,
      reason: "enforcement_error",
      message: "Unable to verify access. Please try again.",
    };
  }

  // 2. Check subscription status
  try {
    const subscriptionAccess = await fetchQuery(api.subscriptions.checkSubscriptionAccess, {});

    if (!subscriptionAccess.allowed) {
      return {
        allowed: false,
        reason: subscriptionAccess.reason,
        message: subscriptionAccess.message || "An active subscription is required.",
      };
    }
  } catch (error) {
    console.error(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "ERROR",
      event: "enforcement_check_failed",
      check: "subscription",
      route: "/api/chat",
      error: error instanceof Error ? { name: error.name, message: error.message } : { type: typeof error },
    }));
    // Fail closed - if we can't check, deny access
    return {
      allowed: false,
      reason: "enforcement_error",
      message: "Unable to verify subscription. Please try again.",
    };
  }

  return { allowed: true };
}

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return new Response(
      JSON.stringify({
        error: "Unauthorized",
        reason: "not_authenticated",
        message: "Please sign in to use AI features."
      }),
      {
        status: 401,
        headers: { "Content-Type": "application/json" }
      }
    );
  }

  const rateLimit = checkRequestRateLimit({
    bucket: "api_chat",
    maxRequests: CHAT_RATE_LIMIT.maxRequests,
    windowMs: CHAT_RATE_LIMIT.windowMs,
    userId,
    ipAddress: getRequestIpAddress(req),
  });

  if (!rateLimit.allowed) {
    return new Response(
      JSON.stringify({
        error: "Too Many Requests",
        reason: "rate_limited",
        message: "You're sending requests too quickly. Please wait a moment and try again."
      }),
      {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "Retry-After": String(rateLimit.retryAfterSeconds)
        }
      }
    );
  }

  // ============================================================
  // PHASE 1: HARD ENFORCEMENT - ALL CHECKS MUST PASS
  // ============================================================
  const accessCheck = await enforceAccessControl();

  if (!accessCheck.allowed) {
    console.warn(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "WARN",
      event: "access_denied",
      route: "/api/chat",
      reason: accessCheck.reason,
      userId: userId ? `${userId.substring(0, 8)}...` : undefined,
    }));
    return new Response(
      JSON.stringify({
        error: "Access Denied",
        reason: accessCheck.reason,
        message: accessCheck.message,
      }),
      {
        status: 403,
        headers: { "Content-Type": "application/json" }
      }
    );
  }
  // ============================================================
  // END ENFORCEMENT - AI CALL ONLY PROCEEDS IF ABOVE PASSES
  // ============================================================

  // PHASE 8: Defensive guard — malformed JSON body crashes in production
  let messages: any[], sessionId: string | undefined, modelId: string | undefined, tool: string | undefined, tierModels: string[] | undefined;
  try {
    const body = await req.json();
    messages = body.messages;
    sessionId = body.sessionId;
    modelId = body.modelId;
    tool = body.tool;
    tierModels = Array.isArray(body.tierModels) ? body.tierModels : undefined;
  } catch {
    return new Response(
      JSON.stringify({
        error: "Bad Request",
        reason: "invalid_json",
        message: "Request body must be valid JSON.",
      }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  if (!Array.isArray(messages) || messages.length === 0) {
    return new Response(
      JSON.stringify({
        error: "Bad Request",
        reason: "messages_required",
        message: "A non-empty messages array is required.",
      }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  // ============================================================
  // EXECUTION PROFILE ENFORCEMENT - PHASE 3
  // ============================================================
  
  const requestedTool = (tool ?? "chat").trim() || "chat";
  const isMyStyleRequested = requestedTool === MY_STYLE_TOOL_ID;
  let selectedTool = requestedTool;
  let executionTool = requestedTool;
  let executionProfile: ExecutionProfile;

  // Handle auto routing
  if (requestedTool === "auto") {
    const lastMessage = messages[messages.length - 1];
    const hasFiles = lastMessage?.content?.includes('[file]') || false;
    executionTool = routeAutoTool(lastMessage?.content || '', hasFiles);
    selectedTool = executionTool;
    
    console.log(`[Chat] Auto routing: ${requestedTool} -> ${executionTool} (hasFiles: ${hasFiles})`);
  } else if (isMyStyleRequested) {
    // My Style is a lens over baseline chat execution.
    executionTool = "chat";
  }

  // Get and validate execution profile
  try {
    executionProfile = getExecutionProfile(executionTool);
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: "Bad Request", 
        reason: "invalid_tool",
        message: error instanceof Error ? error.message : "Invalid tool selection"
      }),
      {
        status: 400,
        headers: { "Content-Type": "application/json" }
      }
    );
  }

  // Override model with execution profile selection
  const finalModelId = modelId || executionProfile.modelSelection;
  // ============================================================
  // END EXECUTION PROFILE ENFORCEMENT
  // ============================================================

  const estimatedPromptTokens = Math.ceil(JSON.stringify(messages).length / 4);
  const estimatedCompletionTokens = Math.ceil(executionProfile.maxTokens * 0.5);
  const estimatedTotalTokens = estimatedPromptTokens + estimatedCompletionTokens;
  const estimatedCostUsd = estimateProviderCostUsd(finalModelId, estimatedTotalTokens);
  const modelType = inferModelTypeFromTool(selectedTool);

  try {
    const usageAccess = await fetchQuery(api.usageEnforcement.checkUsageLimits, {
      modelId: finalModelId,
      modelType,
      estimatedTokens: estimatedTotalTokens,
      estimatedCostUsd,
      toolCalls: modelType === "tool" ? 1 : 0,
      imagesRequested: modelType === "image" ? 1 : 0,
      executionSeconds: 30,
    });

    if (!usageAccess.allowed) {
      return new Response(
        JSON.stringify({
          error: "Access Denied",
          reason: usageAccess.reason,
          message: usageAccess.message || "Usage limit reached.",
        }),
        {
          status: 403,
          headers: { "Content-Type": "application/json" }
        }
      );
    }
  } catch (error) {
    console.error(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "ERROR",
      event: "enforcement_check_failed",
      check: "usage_limits",
      route: "/api/chat",
      error: error instanceof Error ? { name: error.name, message: error.message } : { type: typeof error },
    }));
    return new Response(
      JSON.stringify({
        error: "Access Denied",
        reason: "enforcement_error",
        message: "Unable to verify usage limits. Please try again.",
      }),
      {
        status: 403,
        headers: { "Content-Type": "application/json" }
      }
    );
  }

  const openrouterApiKey = process.env.OPENROUTER_API_KEY;
  if (!openrouterApiKey) {
    return NextResponse.json(
      { 
        error: "Configuration Error",
        reason: "provider_not_configured", 
        message: "AI service is temporarily unavailable. Please try again later."
      }, 
      { status: 503 }
    );
  }

  const model = finalModelId;

  // ============================================================
  // PHASE 2: RELIABILITY - Timeout, Circuit Breaker, Observability
  // ============================================================
  const correlationId = generateCorrelationId();
  const startTime = Date.now();
  
  const openai = new OpenAI({
    apiKey: openrouterApiKey,
    baseURL: "https://openrouter.ai/api/v1",
    defaultHeaders: {
      "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "https://studentlyai.com",
      "X-Title": "StudentlyAI",
    },
    timeout: 25000, // 25s OpenAI client timeout (under our 30s guardrail)
    maxRetries: 0,  // We handle retries in executeAIWithGuardrails
  });

  // ============================================================
  // PHASE 3.6: Onboarding context enrichment (feature-flagged)
  // Flag: ENABLE_ONBOARDING_ENRICHMENT (default OFF)
  // ============================================================
  const enrichmentEnabled = process.env.ENABLE_ONBOARDING_ENRICHMENT === "true";
  let onboardingContext = "";
  let writingMode: WritingMode = DEFAULT_WRITING_MODE;
  let userData:
    | {
        onboardingCompleted?: boolean;
        onboardingData?: unknown;
        writingMode?: string;
      }
    | null = null;

  try {
    userData = await fetchQuery(api.users.getMe, {});
    if (userData?.writingMode === "write_for_me_when_asked") {
      writingMode = "write_for_me_when_asked";
    }
  } catch {
    // Fail open - defaults remain.
  }

  if (enrichmentEnabled) {
    try {
      if (userData) {
        const onboardingCompleted = userData.onboardingCompleted ?? false;
        onboardingContext = buildOnboardingContext(
          userData.onboardingData as OnboardingData | null,
          onboardingCompleted
        );

        // PHASE 8: Onboarding quality verification hook (server-side, non-identifying)
        console.log(JSON.stringify({
          timestamp: new Date().toISOString(),
          level: "INFO",
          event: "onboarding_context_check",
          correlationId,
          enrichmentEnabled: true,
          onboardingCompleted,
          contextInjected: onboardingContext.length > 0,
          contextLength: onboardingContext.length,
        }));
      } else {
        console.log(JSON.stringify({
          timestamp: new Date().toISOString(),
          level: "INFO",
          event: "onboarding_context_check",
          correlationId,
          enrichmentEnabled: true,
          onboardingCompleted: false,
          contextInjected: false,
          detail: "no_user_data",
        }));
      }
    } catch (onboardingErr) {
      // Fail open — use generic prompt if onboarding data unavailable
      console.warn(JSON.stringify({
        timestamp: new Date().toISOString(),
        level: "WARN",
        event: "onboarding_context_check",
        correlationId,
        enrichmentEnabled: true,
        contextInjected: false,
        detail: "fetch_failed",
        error: onboardingErr instanceof Error ? { name: onboardingErr.name, message: onboardingErr.message } : { type: typeof onboardingErr },
      }));
    }
  } else {
    // PHASE 8: Log when enrichment is disabled so we can correlate quality
    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "INFO",
      event: "onboarding_context_check",
      correlationId,
      enrichmentEnabled: false,
      contextInjected: false,
    }));
  }

  // ============================================================
  // PHASE 12: Style Intelligence v1 — additive context injection
  // Fail-open: if style profile is missing or fetch fails, ignore silently.
  // Explicitly EXCLUDED from: plagiarism/AI writing check, safety/refusal logic.
  // ============================================================
  let styleContext = "";
  let myStyleInstruction = "";
  if (isMyStyleRequested) {
    try {
      const styleProfile = await fetchQuery(api.styleProfiles.getMyStyleProfile, {});
      if (styleProfile) {
        styleContext = buildStyleContext(styleProfile as unknown as StyleProfile);
      }
    } catch (styleErr) {
      // Fail open - ignore silently
      console.warn(JSON.stringify({
        timestamp: new Date().toISOString(),
        level: "WARN",
        event: "style_context_fetch_failed",
        correlationId,
        detail: styleErr instanceof Error ? styleErr.message : "unknown",
      }));
    }

    myStyleInstruction = getMyStyleInstruction(writingMode);
  }

  // Build messages with execution profile system prompt (+ onboarding context + optional My Style lens)
  const messagesWithProfile = [
    {
      role: "system" as const,
      content:
        executionProfile.systemPrompt +
        onboardingContext +
        styleContext +
        myStyleInstruction
    },
    ...messages.map((msg: any) => ({
      role: msg.role as "user" | "assistant",
      content: msg.content
    }))
  ];

  // Build OpenRouter request body — use models array for tier fallback when available
  const useMultiModel = tierModels && tierModels.length > 1;

  // Execute AI call with guardrails
  const aiResult = await executeAIWithGuardrails(
    "openrouter-chat",
    async () => {
      if (useMultiModel) {
        // Use direct fetch for OpenRouter's models array (not supported by OpenAI SDK)
        const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${openrouterApiKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "https://studentlyai.com",
            "X-Title": "StudentlyAI",
          },
          body: JSON.stringify({
            models: tierModels,
            messages: messagesWithProfile,
            stream: true,
            max_tokens: executionProfile.maxTokens,
            temperature: executionProfile.temperature,
          }),
        });
        if (!res.ok) {
          throw new Error(`OpenRouter API error ${res.status}`);
        }
        return res;
      }
      return await openai.chat.completions.create({
        model: model,
        messages: messagesWithProfile,
        stream: true,
        max_tokens: executionProfile.maxTokens,
        temperature: executionProfile.temperature,
      });
    },
    {
      correlationId,
      userId,
      path: "/api/chat",
      action: `chat_completion_${selectedTool}`,
      provider: "openrouter",
      model: model,
    },
    {
      timeoutMs: 30000, // 30s hard timeout
      maxRetries: 1,
      retryDelayMs: 1000,
    }
  );

  if (!aiResult.success) {
    logError(
      "AI chat request failed",
      new Error(aiResult.errorType),
      {
        correlationId,
        userId,
        path: "/api/chat",
        action: "chat_completion",
        provider: "openrouter",
        model: model,
        durationMs: Date.now() - startTime,
        errorType: aiResult.errorType,
      }
    );
    
    return NextResponse.json(
      {
        error: "AI Service Error",
        reason: aiResult.errorType.toLowerCase(),
        message: aiResult.userMessage,
        correlationId, // Include for support reference
      },
      { status: 503 }
    );
  }

  const response = aiResult.data;
  let inputTokens = 0;
  let outputTokens = 0;

    const stream = OpenAIStream(response, {
      async onCompletion(completion) {
        const latencyMs = Date.now() - startTime;

        // Save to Convex if we have a sessionId
        if (sessionId) {
          try {
            await fetchMutation(
              api.chat.appendChatMessage,
              {
                sessionId: sessionId as any,
                role: "assistant",
                content: completion,
                model: model,
                provider: "openrouter",
                latencyMs,
                appKey: "studentlyai",
              }
            );
          } catch (err) {
            logError(
              "Failed to save assistant message to Convex",
              err,
              {
                correlationId,
                userId,
                action: "save_message",
                provider: "convex",
              }
            );
          }
        }

        // Create usage log with execution profile
        const usageLog = createUsageLog(
          selectedTool,
          executionProfile.costTier, // Use cost tier as plan
          model,
          {
            usage: {
              prompt_tokens: inputTokens || Math.ceil(JSON.stringify(messagesWithProfile).length / 4),
              completion_tokens: outputTokens || Math.ceil(completion.length / 4),
              total_tokens: (inputTokens || Math.ceil(JSON.stringify(messagesWithProfile).length / 4)) + 
                           (outputTokens || Math.ceil(completion.length / 4))
            }
          },
          startTime,
          inputTokens || Math.ceil(JSON.stringify(messagesWithProfile).length / 4)
        );

        // Log tool usage
        const logOptions: UsageLoggerOptions = {
          sessionId,
          userId,
          correlationId,
        };

        // Log to existing usage enforcement system
        try {
          await fetchMutation(api.usageEnforcement.logUsage, {
            sessionId: sessionId?.toString(),
            type: selectedTool,
            modelId: model,
            inputTokens: usageLog.tokens.input,
            outputTokens: usageLog.tokens.output,
            costCents: usageLog.cost.cents,
            costUsd: usageLog.cost.usd,
            providerCostUsd: Number.parseFloat(usageLog.cost.usd),
            modelType,
            imageCount: modelType === "image" ? 1 : 0,
            toolCallCount: modelType === "tool" ? 1 : 0,
            executionSeconds: Math.ceil(latencyMs / 1000),
            tokenCostUsd: Number.parseFloat(usageLog.cost.usd),
            imageCostUsd: 0,
            toolCostUsd: 0,
            executionCostUsd: 0,
          });
        } catch (err) {
          logError(
            "Failed to log usage",
            err,
            {
              correlationId,
              userId,
              action: "log_usage",
              provider: "convex",
            }
          );
        }

        // Log detailed tool usage for analytics
        console.log(JSON.stringify({
          timestamp: new Date().toISOString(),
          level: "INFO",
          event: "tool_usage",
	          data: {
	            tool: selectedTool,
	            routedTool: requestedTool === "auto" ? selectedTool : undefined,
	            originalTool: requestedTool === "auto" ? "auto" : selectedTool,
	            plan: usageLog.plan,
            model: usageLog.model,
            tokens: usageLog.tokens,
            latency: usageLog.latency,
            cost: usageLog.cost,
            correlationId,
            userId: userId ? `${userId.substring(0, 8)}...` : undefined,
            sessionId: sessionId?.toString(),
          }
        }));
      },
    });

    // Add correlation ID header for tracing
    return new StreamingTextResponse(stream, {
      headers: {
        "X-Request-ID": correlationId,
      },
    });
}

