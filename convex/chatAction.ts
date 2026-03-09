"use node";

// convex/chatAction.ts
// Convex Action for AI Chat Execution with HARD enforcement
// PHASE 2: Added timeout and error handling resilience
import { action } from "./_generated/server";
import { v } from "convex/values";
import { api, internal } from "./_generated/api";
import OpenAI from "openai";
import { 
  getExecutionProfile, 
  routeAutoTool,
  type ExecutionProfile 
} from "../lib/execution/execution-profile";
import { 
  createUsageLog,
  logToolUsage,
  estimateProviderCostUsd,
  type UsageLoggerOptions 
} from "../lib/execution/usage-logger";
import { buildOnboardingContext } from "../lib/onboarding-context";
import { buildStyleContext, type StyleProfile } from "../lib/style-context";
import type { OnboardingData } from "../types/onboarding";

const DEFAULT_WRITING_MODE = "assist" as const;
type WritingMode = "assist" | "write_for_me_when_asked";
const MY_STYLE_TOOL_ID = "my_style";

function inferModelTypeFromTool(toolId: string): "text" | "image" | "code" | "embedding" | "tool" {
  if (toolId === "create_images") return "image";
  if (toolId === "code" || toolId === "analyse_data") return "code";
  if (toolId === "deep_search" || toolId === "research" || toolId === "auto") return "tool";
  return "text";
}

function getMyStyleInstruction(writingMode: WritingMode): string {
  const modeInstruction =
    writingMode === "write_for_me_when_asked"
      ? "The user has chosen \"Write for me when I ask.\" When the user explicitly asks for full passages or drafts, you may provide them."
      : "The user has chosen \"Assist my writing.\" Prioritise explanation, scaffolding, and improvement guidance over fully authored passages.";

  return `\n\nUse the user's writing style and tone as described above when available.\nMatch structure, voice, and pacing.\nWhether to assist or fully write is determined by the user's declared preference.\n${modeInstruction}\nDo not invent traits.\nDo not reduce accuracy or safety.`;
}

// ============================================================
// PHASE 2: RELIABILITY HELPERS
// ============================================================

/** Generate correlation ID for tracing */
function generateCorrelationId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
}

/** User-safe error messages - NEVER expose internal details */
function getUserSafeErrorMessage(errorType: string): string {
  const messages: Record<string, string> = {
    TIMEOUT: "The AI service is taking longer than expected. Please try again in a moment.",
    RATE_LIMIT: "We're experiencing high demand. Please wait a moment and try again.",
    PROVIDER_ERROR: "The AI service encountered an issue. Please try again.",
    NETWORK_ERROR: "Connection to AI service failed. Please check your connection and try again.",
    UNKNOWN: "Something went wrong with the AI service. Please try again.",
    AUTH_ERROR: "Unable to access AI service. Please contact support.",
  };
  return messages[errorType] || messages.UNKNOWN;
}

/** Classify error for appropriate handling */
function classifyError(error: unknown): string {
  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    if (message.includes("timeout") || message.includes("aborted")) return "TIMEOUT";
    if (message.includes("rate limit") || message.includes("429")) return "RATE_LIMIT";
    if (message.includes("auth") || message.includes("unauthorized") || message.includes("401") || message.includes("403")) return "AUTH_ERROR";
    if (message.includes("network") || message.includes("fetch") || message.includes("connect")) return "NETWORK_ERROR";
    if (message.includes("internal") || message.includes("500")) return "PROVIDER_ERROR";
  }
  return "UNKNOWN";
}

/** Structured error logging without sensitive data */
function logError(message: string, error: unknown, context: Record<string, unknown>): void {
  const errorInfo = error instanceof Error 
    ? { name: error.name, type: error.constructor.name }
    : { type: typeof error };
  
  console.error(JSON.stringify({
    timestamp: new Date().toISOString(),
    level: "ERROR",
    message,
    context: {
      ...context,
      // Sanitize - never log full user IDs
      userId: context.userId ? `${String(context.userId).substring(0, 8)}...` : undefined,
    },
    error: errorInfo,
  }));
}

/** Structured info logging for agent operational events (no PII). */
function logAgentEvent(event: string, context: Record<string, unknown>): void {
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    level: "INFO",
    event,
    context: {
      ...context,
      userId: context.userId ? `${String(context.userId).substring(0, 8)}...` : undefined,
    },
  }));
}

/** Execute AI call with timeout protection */
async function executeWithTimeout<T>(
  operation: () => Promise<T>,
  timeoutMs: number,
  operationName: string
): Promise<T> {
  return Promise.race([
    operation(),
    new Promise<never>((_, reject) => {
      setTimeout(() => {
        reject(new Error(`${operationName} timeout after ${timeoutMs}ms`));
      }, timeoutMs);
    }),
  ]);
}

/**
 * Helper: Check subscription status
 * Returns true ONLY if user has active subscription
 */
async function isSubscriptionValid(ctx: any): Promise<{ valid: boolean; reason?: string; message?: string }> {
  try {
    const result = await ctx.runQuery(api.subscriptions.checkSubscriptionAccess, {});
    if (!result.allowed) {
      return {
        valid: false,
        reason: result.reason,
        message: result.message
      };
    }
    return { valid: true };
  } catch (error) {
    console.error(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "ERROR",
      event: "enforcement_check_failed",
      check: "subscription",
      source: "chatAction",
      error: error instanceof Error ? { name: error.name, message: error.message } : { type: typeof error },
    }));
    return {
      valid: false,
      reason: "enforcement_error",
      message: "Unable to verify subscription status."
    };
  }
}

/**
 * Helper: Check feature flags (kill switch)
 */
async function isFeatureEnabled(ctx: any, feature: "chat" | "agents"): Promise<{ enabled: boolean; reason?: string; message?: string }> {
  try {
    const result = await ctx.runQuery(api.featureFlags.checkAIAccess, { feature });
    if (!result.allowed) {
      return {
        enabled: false,
        reason: result.reason,
        message: result.message
      };
    }
    return { enabled: true };
  } catch (error) {
    console.error(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "ERROR",
      event: "enforcement_check_failed",
      check: "feature_flag",
      source: "chatAction",
      error: error instanceof Error ? { name: error.name, message: error.message } : { type: typeof error },
    }));
    return {
      enabled: false,
      reason: "enforcement_error",
      message: "Unable to verify feature availability."
    };
  }
}

/**
 * Helper: Check usage limits
 */
async function checkUsageLimits(ctx: any): Promise<{ allowed: boolean; reason?: string; message?: string }> {
  try {
    const result = await ctx.runQuery(api.usageEnforcement.checkUsageLimits, {});
    if (!result.allowed) {
      return {
        allowed: false,
        reason: result.reason,
        message: result.message
      };
    }
    return { allowed: true };
  } catch (error) {
    console.error(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "ERROR",
      event: "enforcement_check_failed",
      check: "usage_limits",
      source: "chatAction",
      error: error instanceof Error ? { name: error.name, message: error.message } : { type: typeof error },
    }));
    return {
      allowed: false,
      reason: "enforcement_error",
      message: "Unable to verify usage limits."
    };
  }
}

/**
 * Convex Action for AI Chat Execution
 * 
 * With PHASE 1 HARD ENFORCEMENT:
 * 1. Kill switch check
 * 2. Subscription check  
 * 3. Usage limits check
 * 
 * All must pass before AI call is made.
 */
export const sendMessage = action({
  args: {
    sessionId: v.id("chatSessions"),
    content: v.string(),
    model: v.optional(v.string()),
    tierModels: v.optional(v.array(v.string())),
    multiplier: v.optional(v.number()),
    tool: v.string(),
    agentSlug: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<{
    response: string;
    model: string;
    latencyMs: number;
  }> => {
    const correlationId = generateCorrelationId();
    const normalizedAgentSlug = args.agentSlug?.trim() || undefined;

    // ============================================================
    // PHASE 1: HARD ENFORCEMENT - ALL CHECKS MUST PASS
    // ============================================================

    // 1. Check kill switch
    const featureCheck = await isFeatureEnabled(ctx, "chat");
    if (!featureCheck.enabled) {
      throw new Error(`Access Denied: ${featureCheck.message || "Chat is currently disabled."}`);
    }

    // 2. Check subscription
    const subscriptionCheck = await isSubscriptionValid(ctx);
    if (!subscriptionCheck.valid) {
      throw new Error(`Access Denied: ${subscriptionCheck.message || "Active subscription required."}`);
    }

    // 3. Check usage limits
    // This applies equally to default chat and agent chat.
    const usageCheck = await checkUsageLimits(ctx);
    if (!usageCheck.allowed) {
      throw new Error(`Access Denied: ${usageCheck.message || "Usage limit reached."}`);
    }

    // ============================================================
    // END ENFORCEMENT - AI CALL ONLY PROCEEDS IF ABOVE PASSES
    // ============================================================

    // ============================================================
    // PHASE 6: AGENT RESOLUTION (opt-in, only when agentSlug provided)
    // ============================================================
    let agentSystemPrompt: string | null = null;
    let agentAllowedTools: string[] | null = null;

    if (normalizedAgentSlug) {
      // Check agents feature flag
      const agentsFeatureCheck = await isFeatureEnabled(ctx, "agents");
      if (!agentsFeatureCheck.enabled) {
        logAgentEvent("agent_access_blocked", {
          correlationId,
          reason: agentsFeatureCheck.reason || "agents_disabled",
        });
        throw new Error("Agent access is currently unavailable. Continue in standard chat or try again later.");
      }

      // Resolve agent - getBySlugForUser enforces ownership (user can only access their own agents)
      let agent;
      try {
        agent = await ctx.runQuery(api.agents.getBySlugForUser, { slug: normalizedAgentSlug });
      } catch (error) {
        logError("Agent resolution failed", error, {
          correlationId,
          action: "agent_resolution",
        });
        throw new Error("Unable to load this agent right now. Continue in standard chat and try again.");
      }

      if (!agent) {
        logAgentEvent("agent_not_found", {
          correlationId,
        });
        throw new Error("This agent was not found. Continue in standard chat or choose another agent.");
      }

      if (agent.status !== "active") {
        logAgentEvent("agent_disabled", {
          correlationId,
        });
        throw new Error("This agent is currently disabled. Continue in standard chat or choose another agent.");
      }

      agentSystemPrompt = agent.systemPrompt;
      // Empty allowedTools is treated as chat-only for safe defaults.
      agentAllowedTools = agent.allowedTools.length > 0 ? agent.allowedTools : ["chat"];

      logAgentEvent("agent_resolved", {
        correlationId,
        allowedToolsCount: agentAllowedTools.length,
      });
    }
    // ============================================================
    // END AGENT RESOLUTION
    // ============================================================

    // ============================================================
    // EXECUTION PROFILE ENFORCEMENT - PHASE 3
    // ============================================================
    
    const requestedTool = args.tool?.trim() || "chat";
    const isMyStyleRequested = requestedTool === MY_STYLE_TOOL_ID;
    let selectedTool = requestedTool;
    let executionTool = requestedTool;
    let executionProfile: ExecutionProfile;

    // Handle auto routing
    if (requestedTool === 'auto') {
      executionTool = routeAutoTool(args.content, false); // Convex actions don't handle files directly
      selectedTool = executionTool;
      
      console.log(`[ChatAction] Auto routing: ${requestedTool} -> ${executionTool}`);
    } else if (isMyStyleRequested) {
      // My Style is a lens over baseline chat execution.
      executionTool = "chat";
    }

    // Get and validate execution profile
    try {
      executionProfile = getExecutionProfile(executionTool);
    } catch (error) {
      throw new Error(`Invalid tool: ${error instanceof Error ? error.message : "Unknown tool"}`);
    }

    // PHASE 6: Agent tool enforcement
    // If agent defines allowedTools, validate the selected tool is permitted
    if (agentAllowedTools) {
      // Map agent tool names to execution profile tool IDs
      // Agent tools: "chat", "files", "notes", "web", "citations", "plagiarism", "deep_search"
      // Execution tools: "chat", "think", "code", "research", "analyse_data", "deep_search", "create_images", "auto"
      const agentToExecutionMap: Record<string, string[]> = {
        chat: ["chat", "think"],
        web: ["research", "deep_search"],
        deep_search: ["deep_search"],
        files: ["analyse_data", "code"],
        notes: ["chat", "research"],
        citations: ["research"],
        plagiarism: ["chat"],
      };

      const allowedExecutionTools = new Set<string>();
      for (const agentTool of agentAllowedTools) {
        const mapped = agentToExecutionMap[agentTool];
        if (mapped) {
          for (const t of mapped) allowedExecutionTools.add(t);
        }
      }

      // Always allow "chat" as a baseline if agent has any tools
      allowedExecutionTools.add("chat");

      if (!allowedExecutionTools.has(executionTool)) {
        logAgentEvent("agent_tool_blocked", {
          correlationId,
          requestedTool: executionTool,
          fallbackTool: "chat",
        });
        executionTool = "chat";
        selectedTool = "chat";
        executionProfile = getExecutionProfile(executionTool);
      }
    }

    // Override model with execution profile selection
    const finalModelId = args.model || executionProfile.modelSelection;
    const modelType = inferModelTypeFromTool(selectedTool);
    const estimatedPromptTokens = Math.ceil(args.content.length / 4);
    const estimatedCompletionTokens = Math.ceil(executionProfile.maxTokens * 0.5);
    const estimatedTotalTokens = estimatedPromptTokens + estimatedCompletionTokens;
    const estimatedCostUsd = estimateProviderCostUsd(finalModelId, estimatedTotalTokens);

    const modelUsageCheck = await ctx.runQuery(api.usageEnforcement.checkUsageLimits, {
      modelId: finalModelId,
      modelType,
      estimatedTokens: estimatedTotalTokens,
      estimatedCostUsd,
      toolCalls: modelType === "tool" ? 1 : 0,
      imagesRequested: modelType === "image" ? 1 : 0,
      executionSeconds: 30,
    });

    if (!modelUsageCheck.allowed) {
      throw new Error(`Access Denied: ${modelUsageCheck.message || "Model usage limit reached."}`);
    }
    // ============================================================
    // END EXECUTION PROFILE ENFORCEMENT
    // ============================================================

    const startTime = Date.now();

    // 1. Write user message to Convex
    await ctx.runMutation(api.chat.appendChatMessage, {
      sessionId: args.sessionId,
      role: "user",
      content: args.content,
      appKey: "studentlyai",
    });

    // 2. Get session messages for context
    const sessionData = await ctx.runQuery(api.chat.getChatSession, {
      sessionId: args.sessionId,
    });

    if (!sessionData) {
      throw new Error("Session not found");
    }

    // 3. Build messages array for AI
    const messages: { role: "system" | "user" | "assistant"; content: string }[] =
      sessionData.messages.map((msg) => ({
        role: msg.role as "system" | "user" | "assistant",
        content: msg.content,
      }));

    // Build base prompt with additive onboarding context.
    const enrichmentEnabled = process.env.ENABLE_ONBOARDING_ENRICHMENT === "true";
    let onboardingContext = "";
    let writingMode: WritingMode = DEFAULT_WRITING_MODE;

    try {
      const userData = await ctx.runQuery(api.users.getMe, {});
      if (userData) {
        writingMode =
          userData.writingMode === "write_for_me_when_asked"
            ? "write_for_me_when_asked"
            : DEFAULT_WRITING_MODE;

        if (enrichmentEnabled) {
          onboardingContext = buildOnboardingContext(
            userData.onboardingData as OnboardingData | null,
            userData.onboardingCompleted ?? false
          );
        }
      }
    } catch (error) {
      logError("Failed to resolve user context in chatAction", error, {
        correlationId,
        action: "user_context_fetch",
      });
    }

    let styleContext = "";
    let myStyleInstruction = "";

    if (isMyStyleRequested) {
      try {
        const styleProfile = await ctx.runQuery(api.styleProfiles.getMyStyleProfile, {});
        if (styleProfile) {
          styleContext = buildStyleContext(styleProfile as unknown as StyleProfile);
        }
      } catch (error) {
        logError("Failed to fetch style profile in chatAction", error, {
          correlationId,
          action: "style_context_fetch",
        });
      }

      myStyleInstruction = getMyStyleInstruction(writingMode);
    }

    // Build system prompt: use agent prompt if available, otherwise execution profile
    const baseSystemPrompt =
      executionProfile.systemPrompt + onboardingContext + styleContext + myStyleInstruction;
    let finalSystemPrompt: string;

    if (agentSystemPrompt) {
      // Agent is active: prepend agent prompt, keep base safety/context prompt
      finalSystemPrompt = `${agentSystemPrompt}\n\n---\n\n${baseSystemPrompt}`;
    } else {
      finalSystemPrompt = baseSystemPrompt;
    }

    // Add system prompt
    if (messages.length === 0 || messages[0].role !== "system") {
      messages.unshift({
        role: "system",
        content: finalSystemPrompt,
      });
    } else {
      // Override existing system prompt
      messages[0] = {
        role: "system",
        content: finalSystemPrompt,
      };
    }

    // 4. Call AI provider (OpenRouter) with timeout and error handling
    const openrouterApiKey = process.env.OPENROUTER_API_KEY;
    if (!openrouterApiKey) {
      throw new Error("AI service not configured. Please contact support.");
    }

    const modelId = finalModelId;
    const isAgentChat = Boolean(normalizedAgentSlug && agentSystemPrompt);

    const openai = new OpenAI({
      apiKey: openrouterApiKey,
      baseURL: "https://openrouter.ai/api/v1",
      defaultHeaders: {
        "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "https://studentlyai.com",
        "X-Title": "StudentlyAI",
      },
      timeout: 25000, // 25s timeout
      maxRetries: 1,
    });

    // Build the model selection: use tier models array for fallback if provided
    const tierModelIds = args.tierModels && args.tierModels.length > 0
      ? args.tierModels
      : null;

    let completion;
    try {
      if (tierModelIds && tierModelIds.length > 1) {
        // Use OpenRouter's models array for automatic fallback
        const openrouterResponse = await executeWithTimeout(
          async () => {
            const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
              method: "POST",
              headers: {
                "Authorization": `Bearer ${openrouterApiKey}`,
                "Content-Type": "application/json",
                "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "https://studentlyai.com",
                "X-Title": "StudentlyAI",
              },
              body: JSON.stringify({
                models: tierModelIds,
                messages,
                max_tokens: executionProfile.maxTokens,
                temperature: executionProfile.temperature,
              }),
            });
            if (!res.ok) {
              const errorBody = await res.text().catch(() => "");
              throw new Error(`OpenRouter API error ${res.status}: ${errorBody}`);
            }
            return res.json();
          },
          30000,
          "AI chat completion (multi-model)"
        );
        completion = openrouterResponse;
      } else {
        completion = await executeWithTimeout(
          () => openai.chat.completions.create({
            model: modelId,
            messages: messages,
            max_tokens: executionProfile.maxTokens,
            temperature: executionProfile.temperature,
          }),
          30000, // 30s hard timeout
          "AI chat completion"
        );
      }
    } catch (error) {
      const errorType = classifyError(error);
      logError("AI call failed in chatAction", error, {
        correlationId,
        action: isAgentChat ? "agent_chat_completion" : "chat_completion",
        provider: "openrouter",
        model: modelId,
        errorType,
      });
      
      // Throw user-safe error
      throw new Error(getUserSafeErrorMessage(errorType));
    }

    // PHASE 8: Defensive guard — provider may return empty choices in production
    const assistantResponse = completion.choices?.[0]?.message?.content || "";
    const latencyMs = Date.now() - startTime;

    if (!assistantResponse) {
      console.warn(JSON.stringify({
        timestamp: new Date().toISOString(),
        level: "WARN",
        event: "empty_ai_response",
        source: "chatAction",
        correlationId,
        model: modelId,
        choicesLength: completion.choices?.length ?? 0,
        finishReason: completion.choices?.[0]?.finish_reason ?? "unknown",
      }));
    }

    // 5. Write assistant response to Convex
    await ctx.runMutation(api.chat.appendChatMessage, {
      sessionId: args.sessionId,
      role: "assistant",
      content: assistantResponse,
      model: modelId,
      provider: "openrouter",
      latencyMs,
      tokenCount: completion.usage?.total_tokens,
      appKey: "studentlyai",
    });

    // 6. Log usage for enforcement tracking
    const usageLog = createUsageLog(
      selectedTool,
      executionProfile.costTier,
      modelId,
      completion,
      startTime
    );

    try {
      // Prefix type for agent requests so ops can separate agent usage from baseline chat.
      const usageType = isAgentChat ? `agent_${selectedTool}` : selectedTool;
      const providerCostUsd = Number.parseFloat(usageLog.cost.usd);
      await ctx.runMutation(api.usageEnforcement.logUsage, {
        sessionId: args.sessionId.toString(),
        type: usageType,
        modelId: modelId,
        inputTokens: usageLog.tokens.input,
        outputTokens: usageLog.tokens.output,
        costCents: usageLog.cost.cents,
        costUsd: usageLog.cost.usd,
        providerCostUsd,
        modelType,
        imageCount: modelType === "image" ? 1 : 0,
        toolCallCount: modelType === "tool" ? 1 : 0,
        executionSeconds: Math.ceil(latencyMs / 1000),
        tokenCostUsd: providerCostUsd,
        imageCostUsd: 0,
        toolCostUsd: 0,
        executionCostUsd: 0,
      });
    } catch (err) {
      logError("Failed to log usage in chatAction", err, {
        correlationId,
        action: "log_usage",
        sessionId: args.sessionId,
      });
    }

    // Log detailed tool usage for analytics
    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "INFO",
      event: "tool_usage",
      data: {
        tool: selectedTool,
        usageType: isAgentChat ? `agent_${selectedTool}` : selectedTool,
        agentMode: isAgentChat,
        routedTool: requestedTool === "auto" ? selectedTool : undefined,
        originalTool: requestedTool === "auto" ? "auto" : selectedTool,
        plan: usageLog.plan,
        model: usageLog.model,
        tokens: usageLog.tokens,
        latency: usageLog.latency,
        cost: usageLog.cost,
        correlationId,
        sessionId: args.sessionId.toString(),
      }
    }));

    return {
      response: assistantResponse,
      model: modelId,
      latencyMs: usageLog.latency,
    };
  },
});

/**
 * Create a new chat session and optionally send the first message
 * Also includes HARD enforcement
 */
export const startChat = action({
  args: {
    title: v.optional(v.string()),
    initialMessage: v.optional(v.string()),
    model: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<{
    sessionId: string;
    response?: string;
    model?: string;
  }> => {
    // If initial message is provided, enforcement will be checked in sendMessage
    // But we should also check before creating the session if message is provided
    if (args.initialMessage) {
      // 1. Check kill switch
      const featureCheck = await isFeatureEnabled(ctx, "chat");
      if (!featureCheck.enabled) {
        throw new Error(`Access Denied: ${featureCheck.message || "Chat is currently disabled."}`);
      }

      // 2. Check subscription
      const subscriptionCheck = await isSubscriptionValid(ctx);
      if (!subscriptionCheck.valid) {
        throw new Error(`Access Denied: ${subscriptionCheck.message || "Active subscription required."}`);
      }

      // 3. Check usage limits
      const usageCheck = await checkUsageLimits(ctx);
      if (!usageCheck.allowed) {
        throw new Error(`Access Denied: ${usageCheck.message || "Usage limit reached."}`);
      }
    }

    // Create session
    const sessionId = await ctx.runMutation(api.chat.createChatSession, {
      title: args.title || "New Chat",
      client: "web",
      appKey: "studentlyai",
    });

    // If initial message provided, send it
    if (args.initialMessage) {
      const result = await ctx.runAction(api.chatAction.sendMessage, {
        sessionId,
        content: args.initialMessage,
        model: args.model,
        tool: "auto",
      });

      // Update session title based on first message
      const title = args.initialMessage.slice(0, 50) +
        (args.initialMessage.length > 50 ? "..." : "");

      await ctx.runMutation(api.chat.updateChatSessionTitle, {
        sessionId,
        title,
      });

      return {
        sessionId,
        response: result.response,
        model: result.model,
      };
    }

    return { sessionId };
  },
});
