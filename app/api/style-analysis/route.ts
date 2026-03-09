// app/api/style-analysis/route.ts
// Phase 12 — Style Intelligence v1: Writing style analysis endpoint
// User-triggered only. Uses existing AI execution pipeline.
// Raw writing sample is NEVER stored. Only inferred traits are persisted.
import { auth } from "@clerk/nextjs/server";
import { fetchMutation, fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { NextResponse } from "next/server";
import OpenAI from "openai";
import { ApiErrors } from "@/lib/api-error";
import {
  generateCorrelationId,
  logError,
} from "@/lib/error-tracking";
import {
  executeAIWithGuardrails,
} from "@/lib/ai-reliability";
import { estimateProviderCostUsd } from "@/lib/execution/usage-logger";
import { checkRequestRateLimit, getRequestIpAddress } from "@/lib/request-rate-limit";

// --- Constants ---
const MIN_SAMPLE_LENGTH = 200;
const MAX_SAMPLE_LENGTH = 10_000;
const ANALYSIS_MODEL = "anthropic/claude-3.5-sonnet";
const ANALYSIS_TIMEOUT_MS = 30_000;
const STYLE_ANALYSIS_RATE_LIMIT = { maxRequests: 3, windowMs: 60_000 };

// --- Types ---
interface StyleAnalysisResult {
  writingTone: "formal" | "semi-formal" | "informal";
  academicVoice: "descriptive" | "analytical" | "argumentative";
  sentenceLengthBias: "short" | "balanced" | "long";
  vocabularyComplexity: "basic" | "intermediate" | "advanced";
  formalityLevel: number;
  referencingStyle: "harvard" | "apa" | "mla" | "chicago" | "none" | "unknown";
  accessibilityHints?: {
    prefersBullets?: boolean;
    prefersShortParagraphs?: boolean;
    avoidsDenseText?: boolean;
  };
}

// --- Analysis prompt ---
function buildStyleAnalysisPrompt(sample: string): string {
  return `You are a writing style analyst. Your ONLY task is to observe the writing tendencies in the provided text and infer descriptive style traits.

STRICT RULES:
- You MUST NOT critique the writing quality
- You MUST NOT suggest improvements
- You MUST NOT rewrite any text
- You MUST NOT judge academic merit
- You MUST NOT score or grade the writing
- You MUST NOT provide recommendations
- You MUST return ONLY valid JSON — no markdown, no code fences, no prose, no explanation

Analyse the following writing sample and return a JSON object with these exact fields:

{
  "writingTone": "<one of: formal, semi-formal, informal>",
  "academicVoice": "<one of: descriptive, analytical, argumentative>",
  "sentenceLengthBias": "<one of: short, balanced, long>",
  "vocabularyComplexity": "<one of: basic, intermediate, advanced>",
  "formalityLevel": <integer 1-5, where 1=very informal, 5=very formal>,
  "referencingStyle": "<one of: harvard, apa, mla, chicago, none, unknown>",
  "accessibilityHints": {
    "prefersBullets": <boolean — true if the writer frequently uses bullet points or lists>,
    "prefersShortParagraphs": <boolean — true if paragraphs are typically under 4 sentences>,
    "avoidsDenseText": <boolean — true if the writer uses spacing, headers, or breaks frequently>
  }
}

Observe tendencies only. Do not invent traits that are not evidenced in the text.
If a trait cannot be determined from the sample, use the most neutral option.

Writing sample:
---
${sample}
---`;
}

// --- Response parser ---
function parseStyleAnalysisResponse(raw: string): StyleAnalysisResult {
  // Strip markdown code fences if present
  let cleaned = raw.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");
  }

  const parsed = JSON.parse(cleaned);

  // Validate writingTone
  const validTones = ["formal", "semi-formal", "informal"] as const;
  const writingTone = validTones.includes(parsed.writingTone)
    ? parsed.writingTone as typeof validTones[number]
    : "semi-formal";

  // Validate academicVoice
  const validVoices = ["descriptive", "analytical", "argumentative"] as const;
  const academicVoice = validVoices.includes(parsed.academicVoice)
    ? parsed.academicVoice as typeof validVoices[number]
    : "descriptive";

  // Validate sentenceLengthBias
  const validLengths = ["short", "balanced", "long"] as const;
  const sentenceLengthBias = validLengths.includes(parsed.sentenceLengthBias)
    ? parsed.sentenceLengthBias as typeof validLengths[number]
    : "balanced";

  // Validate vocabularyComplexity
  const validComplexity = ["basic", "intermediate", "advanced"] as const;
  const vocabularyComplexity = validComplexity.includes(parsed.vocabularyComplexity)
    ? parsed.vocabularyComplexity as typeof validComplexity[number]
    : "intermediate";

  // Validate formalityLevel (clamp 1–5)
  const formalityLevel = Math.max(1, Math.min(5, Math.round(Number(parsed.formalityLevel) || 3)));

  // Validate referencingStyle
  const validRefStyles = ["harvard", "apa", "mla", "chicago", "none", "unknown"] as const;
  const referencingStyle = validRefStyles.includes(parsed.referencingStyle)
    ? parsed.referencingStyle as typeof validRefStyles[number]
    : "unknown";

  // Validate accessibilityHints
  let accessibilityHints: StyleAnalysisResult["accessibilityHints"] | undefined;
  if (parsed.accessibilityHints && typeof parsed.accessibilityHints === "object") {
    accessibilityHints = {
      prefersBullets: parsed.accessibilityHints.prefersBullets === true,
      prefersShortParagraphs: parsed.accessibilityHints.prefersShortParagraphs === true,
      avoidsDenseText: parsed.accessibilityHints.avoidsDenseText === true,
    };
  }

  return {
    writingTone,
    academicVoice,
    sentenceLengthBias,
    vocabularyComplexity,
    formalityLevel,
    referencingStyle,
    accessibilityHints,
  };
}

// --- Access control (mirrors chat route pattern) ---
interface EnforcementCheck {
  allowed: boolean;
  reason?: string;
  message?: string;
}

async function enforceAccessControl(usageEstimate: {
  estimatedTokens: number;
  estimatedCostUsd: number;
}): Promise<EnforcementCheck> {
  // 1. Kill switch
  try {
    const aiAccess = await fetchQuery(api.featureFlags.checkAIAccess, {
      feature: "chat",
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
      route: "/api/style-analysis",
      error: error instanceof Error ? { name: error.name, message: error.message } : { type: typeof error },
    }));
    return {
      allowed: false,
      reason: "enforcement_error",
      message: "Unable to verify access. Please try again.",
    };
  }

  // 2. Subscription check
  try {
    const subscriptionAccess = await fetchQuery(
      api.subscriptions.checkSubscriptionAccess,
      {}
    );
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
      route: "/api/style-analysis",
      error: error instanceof Error ? { name: error.name, message: error.message } : { type: typeof error },
    }));
    return {
      allowed: false,
      reason: "enforcement_error",
      message: "Unable to verify subscription. Please try again.",
    };
  }

  // 3. Usage limits
  try {
    const usageAccess = await fetchQuery(
      api.usageEnforcement.checkUsageLimits,
      {
        modelId: ANALYSIS_MODEL,
        modelType: "text",
        estimatedTokens: usageEstimate.estimatedTokens,
        estimatedCostUsd: usageEstimate.estimatedCostUsd,
      }
    );
    if (!usageAccess.allowed) {
      return {
        allowed: false,
        reason: usageAccess.reason,
        message: usageAccess.message || "Usage limit reached.",
      };
    }
  } catch (error) {
    console.error(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "ERROR",
      event: "enforcement_check_failed",
      check: "usage_limits",
      route: "/api/style-analysis",
      error: error instanceof Error ? { name: error.name, message: error.message } : { type: typeof error },
    }));
    return {
      allowed: false,
      reason: "enforcement_error",
      message: "Unable to verify usage limits. Please try again.",
    };
  }

  return { allowed: true };
}

// --- Main handler ---
export async function POST(req: Request) {
  const correlationId = generateCorrelationId();
  const startTime = Date.now();

  // 1. Auth
  const { userId } = await auth();
  if (!userId) {
    return ApiErrors.unauthorized();
  }

  const rateLimit = checkRequestRateLimit({
    bucket: "api_style_analysis",
    maxRequests: STYLE_ANALYSIS_RATE_LIMIT.maxRequests,
    windowMs: STYLE_ANALYSIS_RATE_LIMIT.windowMs,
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

  // 2. Parse & validate input
  let writingSample: string;
  try {
    const body = await req.json();
    writingSample = body.writingSample;
  } catch {
    return ApiErrors.badRequest("Invalid JSON body.");
  }

  if (typeof writingSample !== "string" || writingSample.trim().length === 0) {
    return ApiErrors.badRequest("A writing sample is required.");
  }

  writingSample = writingSample.trim();

  if (writingSample.length < MIN_SAMPLE_LENGTH) {
    return ApiErrors.badRequest(
      `Writing sample must be at least ${MIN_SAMPLE_LENGTH} characters (currently ${writingSample.length}).`
    );
  }

  if (writingSample.length > MAX_SAMPLE_LENGTH) {
    return ApiErrors.badRequest(
      `Writing sample must not exceed ${MAX_SAMPLE_LENGTH.toLocaleString()} characters (currently ${writingSample.length.toLocaleString()}).`
    );
  }

  // 3. Access control
  const estimatedInputTokens = Math.ceil(writingSample.length / 4);
  const estimatedOutputTokens = 1024;
  const estimatedTokens = estimatedInputTokens + estimatedOutputTokens;
  const estimatedCostUsd = estimateProviderCostUsd(ANALYSIS_MODEL, estimatedTokens);

  const accessCheck = await enforceAccessControl({
    estimatedTokens,
    estimatedCostUsd,
  });
  if (!accessCheck.allowed) {
    console.warn(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "WARN",
      event: "access_denied",
      route: "/api/style-analysis",
      reason: accessCheck.reason,
      userId: userId ? `${userId.substring(0, 8)}...` : undefined,
    }));
    return NextResponse.json(
      {
        error: {
          code: "ACCESS_DENIED",
          message: accessCheck.message,
          status: 403,
        },
      },
      { status: 403 }
    );
  }

  // 4. Call AI for style analysis
  const openrouterApiKey = process.env.OPENROUTER_API_KEY;
  if (!openrouterApiKey) {
    return ApiErrors.serviceUnavailable(
      "AI analysis service is temporarily unavailable."
    );
  }

  const openai = new OpenAI({
    apiKey: openrouterApiKey,
    baseURL: "https://openrouter.ai/api/v1",
    defaultHeaders: {
      "HTTP-Referer":
        process.env.NEXT_PUBLIC_APP_URL || "https://studentlyai.com",
      "X-Title": "StudentlyAI",
    },
    timeout: 25_000,
    maxRetries: 0,
  });

  const prompt = buildStyleAnalysisPrompt(writingSample);

  const aiResult = await executeAIWithGuardrails(
    "openrouter-style-analysis",
    async () => {
      return await openai.chat.completions.create({
        model: ANALYSIS_MODEL,
        messages: [{ role: "user", content: prompt }],
        temperature: 0,
        max_tokens: 1024,
        stream: false,
      });
    },
    {
      correlationId,
      userId,
      path: "/api/style-analysis",
      action: "style_analysis",
      provider: "openrouter",
      model: ANALYSIS_MODEL,
    },
    {
      timeoutMs: ANALYSIS_TIMEOUT_MS,
      maxRetries: 1,
      retryDelayMs: 2000,
    }
  );

  if (!aiResult.success) {
    logError("Style analysis AI call failed", new Error(aiResult.errorType), {
      correlationId,
      userId,
      path: "/api/style-analysis",
      action: "style_analysis",
      provider: "openrouter",
      model: ANALYSIS_MODEL,
      durationMs: Date.now() - startTime,
      errorType: aiResult.errorType,
    });
    // Fail open — do nothing, return error to client
    return ApiErrors.serviceUnavailable(
      "Style analysis is temporarily unavailable. Please try again."
    );
  }

  // 5. Parse structured response
  const rawContent = aiResult.data.choices?.[0]?.message?.content ?? "";

  let analysisResult: StyleAnalysisResult;
  try {
    analysisResult = parseStyleAnalysisResponse(rawContent);
  } catch (error) {
    logError("Failed to parse style analysis response", error, {
      correlationId,
      userId,
      action: "parse_style_analysis",
      provider: "openrouter",
    });
    // Fail open — do nothing
    return ApiErrors.internal(
      "Style analysis completed but the result could not be processed. Please try again."
    );
  }

  // 6. Persist to Convex (upsert — overwrites any existing profile)
  try {
    await fetchMutation(api.styleProfiles.upsertStyleProfile, {
      writingTone: analysisResult.writingTone,
      academicVoice: analysisResult.academicVoice,
      sentenceLengthBias: analysisResult.sentenceLengthBias,
      vocabularyComplexity: analysisResult.vocabularyComplexity,
      formalityLevel: analysisResult.formalityLevel,
      referencingStyle: analysisResult.referencingStyle,
      accessibilityHints: analysisResult.accessibilityHints,
    });
  } catch (error) {
    logError("Failed to save style profile", error, {
      correlationId,
      userId,
      action: "save_style_profile",
      provider: "convex",
    });
    return ApiErrors.internal(
      "Style analysis succeeded but could not be saved. Please try again."
    );
  }

  // 7. Log usage
  const inputTokens =
    aiResult.data.usage?.prompt_tokens ??
    Math.ceil(prompt.length / 4);
  const outputTokens =
    aiResult.data.usage?.completion_tokens ??
    Math.ceil(rawContent.length / 4);
  const totalTokens = inputTokens + outputTokens;
  const providerCostUsd = estimateProviderCostUsd(ANALYSIS_MODEL, totalTokens);
  const costCents = Math.ceil(providerCostUsd * 100);

  try {
    await fetchMutation(api.usageEnforcement.logUsage, {
      type: "style_analysis",
      modelId: ANALYSIS_MODEL,
      inputTokens,
      outputTokens,
      costCents,
      costUsd: providerCostUsd.toFixed(6),
      providerCostUsd,
      modelType: "text",
      tokenCostUsd: providerCostUsd,
      imageCostUsd: 0,
      toolCostUsd: 0,
      executionCostUsd: 0,
    });
  } catch (error) {
    logError("Failed to log style analysis usage", error, {
      correlationId,
      userId,
      action: "log_usage",
      provider: "convex",
    });
  }

  // 8. Return result (writing sample is NOT included)
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    level: "INFO",
    event: "style_analysis_complete",
    correlationId,
    userId: userId.substring(0, 8) + "...",
    durationMs: Date.now() - startTime,
    traits: {
      writingTone: analysisResult.writingTone,
      academicVoice: analysisResult.academicVoice,
      formalityLevel: analysisResult.formalityLevel,
    },
  }));

  return NextResponse.json(
    {
      success: true,
      profile: {
        ...analysisResult,
        languageVariant: "en-GB",
        analysedAt: new Date().toISOString(),
      },
    },
    {
      headers: { "X-Request-ID": correlationId },
    }
  );
}
