/**
 * AI Model Cost Estimation and Enforcement
 * 
 * Server-side only module for calculating and enforcing AI usage costs.
 * All pricing logic is centralized here — no duplication allowed.
 */

import { Decimal } from "@prisma/client/runtime/library";

/**
 * Model pricing information required for cost estimation
 */
export interface ModelPricing {
    inputPricePerM: Decimal | number;   // USD per 1 million input tokens
    outputPricePerM: Decimal | number;  // USD per 1 million output tokens
}

/**
 * Cost estimation result
 */
export interface CostEstimate {
    inputCostUsd: Decimal;
    outputCostUsd: Decimal;
    totalCostUsd: Decimal;
    breakdown: {
        inputTokens: number;
        outputTokens: number;
        inputPricePerM: number;
        outputPricePerM: number;
    };
}

/**
 * Token limits configuration
 */
export interface TokenLimits {
    maxTokens?: number | null;           // Max tokens per request
    monthlyCapUsd?: Decimal | number | null;  // Monthly USD cap
    currentMonthUsd?: Decimal | number;  // Current month's spend
}

/**
 * Enforcement result
 */
export interface EnforcementResult {
    allowed: boolean;
    reason?: string;
    userMessage?: string;  // Safe message for user (no internals)
}

/**
 * Estimate the cost of a model request in USD.
 * 
 * @param model - Model pricing information
 * @param inputTokens - Number of input tokens
 * @param outputTokens - Number of output tokens
 * @returns Cost breakdown in USD
 */
export function estimateCostUsd(
    model: ModelPricing,
    inputTokens: number,
    outputTokens: number
): CostEstimate {
    // Convert to Decimal for precision
    const inputPrice = new Decimal(model.inputPricePerM.toString());
    const outputPrice = new Decimal(model.outputPricePerM.toString());

    // Calculate costs: (tokens / 1,000,000) * pricePerM
    const inputCostUsd = inputPrice.mul(inputTokens).div(1_000_000);
    const outputCostUsd = outputPrice.mul(outputTokens).div(1_000_000);
    const totalCostUsd = inputCostUsd.add(outputCostUsd);

    return {
        inputCostUsd,
        outputCostUsd,
        totalCostUsd,
        breakdown: {
            inputTokens,
            outputTokens,
            inputPricePerM: Number(inputPrice),
            outputPricePerM: Number(outputPrice),
        },
    };
}

/**
 * Convert USD to cents (for legacy compatibility)
 */
export function usdToCents(usd: Decimal): number {
    return Math.ceil(Number(usd.mul(100)));
}

/**
 * Check if a request would exceed token limits.
 * 
 * @param limits - Token limits configuration
 * @param estimatedTokens - Total estimated tokens for the request
 * @returns Enforcement result
 */
export function enforceTokenLimits(
    limits: TokenLimits,
    estimatedTokens: number
): EnforcementResult {
    // Check per-request token limit
    if (limits.maxTokens && estimatedTokens > limits.maxTokens) {
        return {
            allowed: false,
            reason: `Request would use ${estimatedTokens} tokens, exceeding limit of ${limits.maxTokens}`,
            userMessage: "This request is too large for your current plan. Please try a shorter message.",
        };
    }

    return { allowed: true };
}

/**
 * Check if a request would exceed monthly cost cap.
 * 
 * @param limits - Cost limits configuration
 * @param estimatedCostUsd - Estimated cost of the request
 * @returns Enforcement result
 */
export function enforceMonthlyCap(
    limits: TokenLimits,
    estimatedCostUsd: Decimal
): EnforcementResult {
    if (!limits.monthlyCapUsd) {
        return { allowed: true };
    }

    const cap = new Decimal(limits.monthlyCapUsd.toString());
    const current = new Decimal((limits.currentMonthUsd || 0).toString());
    const afterRequest = current.add(estimatedCostUsd);

    if (afterRequest.greaterThan(cap)) {
        const remaining = cap.sub(current);
        return {
            allowed: false,
            reason: `Request would cost $${estimatedCostUsd.toFixed(4)}, but only $${remaining.toFixed(2)} remaining in monthly cap`,
            userMessage: "You've reached your plan's AI usage limit for this month.",
        };
    }

    return { allowed: true };
}

/**
 * Full enforcement check for a model request.
 * Combines token limits and cost cap checks.
 * 
 * @param limits - All limits configuration
 * @param model - Model pricing
 * @param inputTokens - Estimated input tokens
 * @param outputTokens - Estimated output tokens
 * @returns Combined enforcement result
 */
export function enforceAllLimits(
    limits: TokenLimits,
    model: ModelPricing,
    inputTokens: number,
    outputTokens: number
): EnforcementResult & { estimatedCost?: CostEstimate } {
    // Check token limits first (cheaper check)
    const totalTokens = inputTokens + outputTokens;
    const tokenCheck = enforceTokenLimits(limits, totalTokens);
    if (!tokenCheck.allowed) {
        return tokenCheck;
    }

    // Estimate cost
    const estimatedCost = estimateCostUsd(model, inputTokens, outputTokens);

    // Check monthly cap
    const costCheck = enforceMonthlyCap(limits, estimatedCost.totalCostUsd);
    if (!costCheck.allowed) {
        return { ...costCheck, estimatedCost };
    }

    return { allowed: true, estimatedCost };
}

/**
 * Check if monthly cap needs to be reset.
 * Should be called at the start of each month.
 * 
 * @param lastReset - When the cap was last reset
 * @returns True if reset is needed
 */
export function shouldResetMonthlyCap(lastReset: Date): boolean {
    const now = new Date();
    return (
        now.getUTCFullYear() !== lastReset.getUTCFullYear() ||
        now.getUTCMonth() !== lastReset.getUTCMonth()
    );
}
