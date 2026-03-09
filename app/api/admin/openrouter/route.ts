import { NextResponse } from "next/server";
import { logError, generateCorrelationId } from "@/lib/error-tracking";

const FETCH_TIMEOUT_MS = 10000; // 10s timeout for admin calls

async function fetchWithTimeout(url: string, options: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    return response;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function GET() {
  const correlationId = generateCorrelationId();
  
  try {
    const key = process.env.OPENROUTER_API_KEY;
    if (!key) {
      return NextResponse.json(
        { 
          error: "Configuration Error",
          message: "API key not configured" 
        },
        { status: 503 }
      );
    }

    // Fetch credits and models in parallel with timeout
    const [creditsRes, modelsRes] = await Promise.all([
      fetchWithTimeout("https://openrouter.ai/api/v1/credits", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }, FETCH_TIMEOUT_MS),
      fetchWithTimeout("https://openrouter.ai/api/v1/models", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }, FETCH_TIMEOUT_MS),
    ]);

    if (!creditsRes.ok) {
      throw new Error(`OpenRouter /credits failed: ${creditsRes.status}`);
    }
    if (!modelsRes.ok) {
      throw new Error(`OpenRouter /models failed: ${modelsRes.status}`);
    }

    const creditsJson = await creditsRes.json();
    const modelsJson = await modelsRes.json();

    // OpenRouter /api/v1/credits response shape:
    // { data: { total_credits, total_usage } }
    // Calculate remaining as total - usage
    const d = creditsJson?.data ?? {};
    
    const totalUsd = Number(d.total_credits);
    const usedUsd = Number(d.total_usage);
    const creditBalanceUsd = totalUsd - usedUsd;

    if (!Number.isFinite(totalUsd) || !Number.isFinite(usedUsd)) {
      throw new Error("OpenRouter credits data missing or invalid");
    }

    const models = Array.isArray(modelsJson?.data) ? modelsJson.data : [];

    return NextResponse.json({
      balance: {
        creditBalanceUsd,
        usedUsd,
        totalUsd,
      },
      models,
      totalModels: models.length,
    }, {
      headers: {
        "X-Request-ID": correlationId,
      },
    });
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : "Failed to fetch OpenRouter data";
    const isTimeout = errorMessage.includes("abort") || errorMessage.includes("timeout");
    
    logError("OpenRouter admin API error", err, {
      correlationId,
      path: "/api/admin/openrouter",
      action: "fetch_provider_status",
      errorType: isTimeout ? "TIMEOUT" : "PROVIDER_ERROR",
    });
    
    return NextResponse.json(
      { 
        error: "Service Error",
        message: isTimeout 
          ? "Request to AI provider timed out. Please try again."
          : "Failed to fetch provider data. Please try again."
      },
      { 
        status: isTimeout ? 504 : 503,
        headers: {
          "X-Request-ID": correlationId,
        },
      }
    );
  }
}
