/**
 * AI Provider Adapters
 * 
 * Abstraction layer for different AI providers.
 * All provider-specific logic lives here and NOWHERE else.
 * 
 * SECURITY: Server-side only. Never import from client code.
 */

import { createOpenAI } from "@ai-sdk/openai";
import { streamText, generateText, generateObject, type CoreMessage } from "ai";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/security/encryption";

/**
 * Model execution options
 */
export interface ExecuteModelOptions {
    messages: CoreMessage[];
    systemPrompt?: string;
    maxTokens?: number;
    temperature?: number;
    stream?: boolean;
    jsonMode?: boolean;
}

/**
 * Model execution result
 */
export interface ExecuteModelResult {
    text: string;
    toolCalls?: unknown[];
    usage: {
        inputTokens: number;
        outputTokens: number;
        totalTokens: number;
    };
    finishReason: string;
}

/**
 * Streaming model execution result
 */
export interface ExecuteModelStreamResult {
    stream: ReadableStream;
    getUsage: () => Promise<{
        inputTokens: number;
        outputTokens: number;
        totalTokens: number;
    }>;
}

/**
 * Model info for execution
 */
export interface ModelInfo {
    id: string;
    modelId: string;        // Provider's model ID (e.g., "anthropic/claude-3.5-sonnet")
    providerId: string;
    providerSlug: string;
    contextLength: number;
    supportsReasoning: boolean;
}

/**
 * Get the provider client for a given provider slug
 */
async function getProviderClient(providerSlug: string) {
    const provider = await prisma.apiProvider.findFirst({
        where: {
            slug: providerSlug,
            isEnabled: true,
            isKilled: false,
        },
        select: {
            apiKey: true,
            baseUrl: true,
            slug: true,
        },
    });

    if (!provider || !provider.apiKey) {
        throw new Error(`Provider ${providerSlug} not configured or disabled`);
    }

    // SECURITY: Decrypt API key at execution time only
    const decryptedApiKey = decryptSecret(provider.apiKey);

    // Create provider-specific client
    switch (providerSlug.toLowerCase()) {
        case "openrouter":
            return createOpenAI({
                apiKey: decryptedApiKey,
                baseURL: provider.baseUrl || "https://openrouter.ai/api/v1",
                headers: {
                    "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "https://studentlyai.com",
                    "X-Title": "StudentlyAI",
                },
            });

        case "openai":
            return createOpenAI({
                apiKey: decryptedApiKey,
                baseURL: provider.baseUrl || "https://api.openai.com/v1",
            });

        case "anthropic":
            // For now, route Anthropic through OpenRouter
            // TODO: Add native Anthropic SDK when needed
            return createOpenAI({
                apiKey: decryptedApiKey,
                baseURL: provider.baseUrl || "https://openrouter.ai/api/v1",
            });

        default:
            throw new Error(`Unsupported provider: ${providerSlug}`);
    }
}

/**
 * Execute a model request (non-streaming)
 * 
 * This is the ONLY place where provider models are called.
 * All other code must go through this function.
 */
export async function executeModel(
    model: ModelInfo,
    providerSlug: string,
    options: ExecuteModelOptions
): Promise<ExecuteModelResult> {
    const client = await getProviderClient(providerSlug);

    // Build messages with optional system prompt
    const messages: CoreMessage[] = options.systemPrompt
        ? [{ role: "system", content: options.systemPrompt }, ...options.messages]
        : options.messages;

    // Execute with generateText
    const result = await generateText({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        model: client(model.modelId) as any,
        messages,
        maxTokens: options.maxTokens ?? 4096,
        temperature: model.supportsReasoning ? undefined : (options.temperature ?? 0.7),
    });

    return {
        text: result.text,
        toolCalls: result.toolCalls,
        usage: {
            inputTokens: result.usage?.promptTokens ?? 0,
            outputTokens: result.usage?.completionTokens ?? 0,
            totalTokens: (result.usage?.promptTokens ?? 0) + (result.usage?.completionTokens ?? 0),
        },
        finishReason: result.finishReason ?? "stop",
    };
}

/**
 * Execute a model request with streaming
 * 
 * This is the ONLY place where streaming provider models are called.
 * All other code must go through this function.
 */
export async function executeModelStream(
    model: ModelInfo,
    providerSlug: string,
    options: ExecuteModelOptions
): Promise<ExecuteModelStreamResult> {
    const client = await getProviderClient(providerSlug);

    // Build messages with optional system prompt
    const messages: CoreMessage[] = options.systemPrompt
        ? [{ role: "system", content: options.systemPrompt }, ...options.messages]
        : options.messages;

    // Execute with streamText
    const result = await streamText({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        model: client(model.modelId) as any,
        messages,
        maxTokens: options.maxTokens ?? 4096,
        temperature: model.supportsReasoning ? undefined : (options.temperature ?? 0.7),
    });

    return {
        stream: result.toDataStream(),
        getUsage: async () => {
            const usage = await result.usage;
            return {
                inputTokens: usage?.promptTokens ?? 0,
                outputTokens: usage?.completionTokens ?? 0,
                totalTokens: (usage?.promptTokens ?? 0) + (usage?.completionTokens ?? 0),
            };
        },
    };
}

/**
 * Structured output execution options
 */
export interface ExecuteModelStructuredOptions<T> {
    prompt: string;
    systemPrompt?: string;
    schema: T;
    maxTokens?: number;
    temperature?: number;
}

/**
 * Structured output execution result
 */
export interface ExecuteModelStructuredResult<T> {
    object: T;
    usage: {
        inputTokens: number;
        outputTokens: number;
        totalTokens: number;
    };
}

/**
 * Execute a model request for structured output (JSON mode).
 * 
 * This is the ONLY place where structured output models are called.
 * All other code must go through this function.
 */
export async function executeModelStructured<T>(
    model: ModelInfo,
    providerSlug: string,
    options: ExecuteModelStructuredOptions<T>
): Promise<ExecuteModelStructuredResult<T>> {
    const client = await getProviderClient(providerSlug);

    // Build prompt with optional system context
    let fullPrompt = options.prompt;
    if (options.systemPrompt) {
        fullPrompt = `${options.systemPrompt}\n\n${options.prompt}`;
    }

    // Execute with generateObject
    const result = await generateObject({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        model: client(model.modelId) as any,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        schema: options.schema as any,
        prompt: fullPrompt,
        maxTokens: options.maxTokens ?? 4096,
        temperature: model.supportsReasoning ? undefined : (options.temperature ?? 0.7),
    });

    return {
        object: result.object as T,
        usage: {
            inputTokens: result.usage?.promptTokens ?? 0,
            outputTokens: result.usage?.completionTokens ?? 0,
            totalTokens: (result.usage?.promptTokens ?? 0) + (result.usage?.completionTokens ?? 0),
        },
    };
}

