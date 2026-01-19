import { prisma } from "@/lib/prisma";
import { generateId } from "@/lib/id-utils";
import { Decimal } from "@prisma/client/runtime/library";
import type { Prisma } from "@prisma/client";

/**
 * OpenRouter API Integration
 * 
 * Server-side only module for interacting with OpenRouter's API.
 * SECURITY: This module should NEVER be imported from client-side code.
 */

// OpenRouter API types based on their /api/v1/models response
export interface OpenRouterModel {
    id: string;                    // e.g., "anthropic/claude-3.5-sonnet"
    name: string;                  // e.g., "Claude 3.5 Sonnet"
    description?: string;
    created?: number;              // Unix timestamp
    context_length: number;        // Max context window
    architecture?: {
        modality?: string;         // "text", "image+text", etc.
        tokenizer?: string;
        instruct_type?: string;
        input_modalities?: string[];
        output_modalities?: string[];
    };
    pricing: {
        prompt: string;      // USD per token (e.g., "0.000003")
        completion: string;  // USD per token
        image?: string;      // USD per image (if applicable)
        request?: string;    // USD per request (if applicable)
    };
    supported_parameters?: string[]; // e.g., ["tools", "reasoning", "max_tokens"]
    top_provider?: {
        max_completion_tokens?: number;
        is_moderated?: boolean;
    };
}

export interface OpenRouterModelsResponse {
    data: OpenRouterModel[];
}

export interface NormalizedModel {
    modelId: string;
    canonicalSlug: string;
    name: string;
    description: string | null;
    contextLength: number;
    inputPricePerM: Decimal;      // USD per 1M tokens
    outputPricePerM: Decimal;     // USD per 1M tokens
    supportsChat: boolean;
    supportsTools: boolean;
    supportsReasoning: boolean;
    supportsJson: boolean;
    supportsVision: boolean;      // Image input
    supportsImage: boolean;       // Image output
    supportsCode: boolean;
    rawPricing: Prisma.InputJsonValue;
}

/**
 * Verify an OpenRouter API key by making a lightweight request
 */
export async function verifyOpenRouterKey(apiKey: string): Promise<{
    valid: boolean;
    error?: string;
}> {
    try {
        const response = await fetch("https://openrouter.ai/api/v1/models", {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${apiKey}`,
                "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "https://studentlyai.com",
                "X-Title": "StudentlyAI",
            },
        });

        if (response.status === 401) {
            return { valid: false, error: "Invalid API key" };
        }

        if (response.status === 403) {
            return { valid: false, error: "API key lacks required permissions" };
        }

        if (!response.ok) {
            return { valid: false, error: `OpenRouter API error: ${response.status}` };
        }

        return { valid: true };
    } catch (error) {
        console.error("OpenRouter key verification failed:", error);
        return {
            valid: false,
            error: error instanceof Error ? error.message : "Network error"
        };
    }
}

/**
 * Fetch all models from OpenRouter
 */
export async function fetchOpenRouterModels(apiKey: string): Promise<{
    success: boolean;
    models?: OpenRouterModel[];
    error?: string;
}> {
    try {
        const response = await fetch("https://openrouter.ai/api/v1/models", {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${apiKey}`,
                "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "https://studentlyai.com",
                "X-Title": "StudentlyAI",
            },
        });

        if (!response.ok) {
            if (response.status === 401) {
                return { success: false, error: "Invalid API key" };
            }
            return { success: false, error: `API error: ${response.status}` };
        }

        const data: OpenRouterModelsResponse = await response.json();

        if (!data.data || !Array.isArray(data.data)) {
            return { success: false, error: "Invalid response format from OpenRouter" };
        }

        return { success: true, models: data.data };
    } catch (error) {
        console.error("OpenRouter model fetch failed:", error);
        return {
            success: false,
            error: error instanceof Error ? error.message : "Network error"
        };
    }
}

/**
 * Generate a URL-safe slug from a model ID
 */
function generateCanonicalSlug(modelId: string): string {
    return modelId
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}

/**
 * Detect model capabilities from model ID and metadata
 */
function detectCapabilities(model: OpenRouterModel): {
    supportsChat: boolean;
    supportsTools: boolean;
    supportsReasoning: boolean;
    supportsJson: boolean;
    supportsVision: boolean;
    supportsImage: boolean;
    supportsCode: boolean;
} {
    const params = model.supported_parameters || [];
    const inputMods = model.architecture?.input_modalities || [];
    const outputMods = model.architecture?.output_modalities || [];

    // Chat Detection (text in/out)
    const supportsChat = inputMods.includes("text") && outputMods.includes("text");

    // Reasoning Detection
    const supportsReasoning = params.includes("reasoning");

    // Vision Detection (Image input)
    const supportsVision = inputMods.includes("image");

    // Image output detection
    const supportsImage = outputMods.includes("image");

    // Tools Detection
    const supportsTools = params.includes("tools");

    // Code Detection (text + tools + large context > 32k)
    const supportsCode = supportsChat && supportsTools && (model.context_length >= 32000);

    // JSON mode is common for tool-capable models
    const supportsJson = supportsTools || model.id.includes("gpt-") || model.id.includes("claude-");

    return {
        supportsChat,
        supportsTools,
        supportsReasoning,
        supportsJson,
        supportsVision,
        supportsImage,
        supportsCode
    };
}

/**
 * Normalize an OpenRouter model into our database format
 */
export function normalizeModel(model: OpenRouterModel): NormalizedModel {
    // Convert per-token pricing to per-million pricing
    const promptPrice = parseFloat(model.pricing.prompt) || 0;
    const completionPrice = parseFloat(model.pricing.completion) || 0;

    const inputPricePerM = new Decimal(promptPrice * 1_000_000);
    const outputPricePerM = new Decimal(completionPrice * 1_000_000);

    const capabilities = detectCapabilities(model);

    return {
        modelId: model.id,
        canonicalSlug: generateCanonicalSlug(model.id),
        name: model.name,
        description: model.description || null,
        contextLength: model.context_length || 4096,
        inputPricePerM,
        outputPricePerM,
        ...capabilities,
        rawPricing: model.pricing,
    };
}

/**
 * Normalize all models from an OpenRouter response
 */
export function normalizeModels(models: OpenRouterModel[]): NormalizedModel[] {
    return models
        .filter(m => m.pricing && m.pricing.prompt && m.pricing.completion)
        .map(normalizeModel)
        .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Sync models from OpenRouter to the database
 */
export async function syncOpenRouterModels(providerId: string, apiKey: string) {
    // 1. Fetch models from OpenRouter
    const result = await fetchOpenRouterModels(apiKey);
    if (!result.success || !result.models) {
        throw new Error(result.error || "Failed to fetch models from OpenRouter");
    }

    // 2. Normalize models
    const normalizedModels = normalizeModels(result.models);

    // 3. Upsert models into database
    let synced = 0;
    let created = 0;
    let updated = 0;

    for (const model of normalizedModels) {
        try {
            const existing = await prisma.aiModel.findUnique({
                where: {
                    providerId_modelId: {
                        providerId,
                        modelId: model.modelId,
                    },
                },
            });

            if (existing) {
                await prisma.aiModel.update({
                    where: { id: existing.id },
                    data: {
                        name: model.name,
                        description: model.description,
                        contextLength: model.contextLength,
                        inputPricePerM: model.inputPricePerM,
                        outputPricePerM: model.outputPricePerM,
                        supportsChat: model.supportsChat,
                        supportsTools: model.supportsTools,
                        supportsReasoning: model.supportsReasoning,
                        supportsJson: model.supportsJson,
                        supportsVision: model.supportsVision,
                        supportsImage: model.supportsImage,
                        supportsCode: model.supportsCode,
                        rawPricing: model.rawPricing,
                    },
                });
                updated++;
            } else {
                await prisma.aiModel.create({
                    data: {
                        id: generateId(),
                        providerId,
                        modelId: model.modelId,
                        canonicalSlug: model.canonicalSlug,
                        name: model.name,
                        description: model.description,
                        contextLength: model.contextLength,
                        inputPricePerM: model.inputPricePerM,
                        outputPricePerM: model.outputPricePerM,
                        supportsChat: model.supportsChat,
                        supportsTools: model.supportsTools,
                        supportsReasoning: model.supportsReasoning,
                        supportsJson: model.supportsJson,
                        supportsVision: model.supportsVision,
                        supportsImage: model.supportsImage,
                        supportsCode: model.supportsCode,
                        rawPricing: model.rawPricing,
                        enabled: false,
                    },
                });
                created++;
            }
            synced++;
        } catch (modelError) {
            console.error(`Failed to sync model ${model.modelId}:`, modelError);
        }
    }

    // 4. Update provider's lastModelSync timestamp
    await prisma.apiProvider.update({
        where: { id: providerId },
        data: { lastModelSync: new Date() },
    });

    return { synced, created, updated, total: result.models.length };
}
