/**
 * Token Estimation Utilities
 * 
 * Conservative token estimation for pre-execution limit checks.
 * Always overestimates to prevent overage.
 */

import type { CoreMessage } from "ai";

/**
 * Estimate tokens for a single string.
 * Uses conservative 1 token per 3 characters ratio.
 * This overestimates to be safe (actual is ~4 chars/token for English).
 */
export function estimateTokens(text: string): number {
    if (!text) return 0;
    // Conservative: 1 token per 3 characters
    // Actual GPT tokenizers average ~4 chars per token
    return Math.ceil(text.length / 3);
}

/**
 * Estimate total input tokens for a message array.
 */
export function estimateInputTokens(messages: CoreMessage[]): number {
    let total = 0;

    for (const msg of messages) {
        // Role overhead: ~4 tokens per message
        total += 4;

        // Content tokens
        if (typeof msg.content === "string") {
            total += estimateTokens(msg.content);
        } else if (Array.isArray(msg.content)) {
            // Multi-part content (e.g., with images)
            for (const part of msg.content) {
                if (typeof part === "string") {
                    total += estimateTokens(part);
                } else if ("text" in part && typeof part.text === "string") {
                    total += estimateTokens(part.text);
                } else if ("image" in part) {
                    // Vision: estimate 1000 tokens per image
                    total += 1000;
                }
            }
        }
    }

    // Add 10% safety margin
    return Math.ceil(total * 1.1);
}

/**
 * Estimate output tokens based on task type.
 * These are conservative estimates for limit checking.
 */
export function estimateOutputTokens(
    taskType: string,
    maxTokensRequested?: number
): number {
    // If a max is specified, use that as the estimate
    if (maxTokensRequested) {
        return maxTokensRequested;
    }

    // Task-specific defaults (conservative)
    switch (taskType) {
        case "chat":
            return 1000;  // Typical chat response
        case "reasoning":
            return 4000;  // Extended thinking needs more
        case "tools":
            return 500;   // Tool calls are usually short
        case "vision":
            return 500;   // Image descriptions
        case "structured_output":
            return 2000;  // JSON output can be verbose
        default:
            return 1000;
    }
}

/**
 * Calculate combined token estimate for pre-execution checks.
 */
export function estimateTotalTokens(
    messages: CoreMessage[],
    taskType: string,
    maxTokens?: number
): {
    estimatedInputTokens: number;
    estimatedOutputTokens: number;
    total: number;
} {
    const estimatedInputTokens = estimateInputTokens(messages);
    const estimatedOutputTokens = estimateOutputTokens(taskType, maxTokens);

    return {
        estimatedInputTokens,
        estimatedOutputTokens,
        total: estimatedInputTokens + estimatedOutputTokens,
    };
}
