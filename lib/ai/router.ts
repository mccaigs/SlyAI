/**
 * Unified AI Router
 * 
 * Routes requests to the appropriate provider (OpenAI or OpenRouter)
 * based on the selected model. Handles streaming responses.
 */

import { createOpenAI } from "@ai-sdk/openai";
import { streamText, type CoreMessage } from "ai";
import { getModelConfig, type ModelConfig, type SubscriptionPlan, canAccessModel, getDefaultModelForPlan } from "./models";

// Initialize OpenAI client
const openai = createOpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Initialize OpenRouter client (uses OpenAI-compatible API)
const openrouter = createOpenAI({
  apiKey: process.env.OPENROUTER_API_KEY,
  baseURL: "https://openrouter.ai/api/v1",
});

export interface ChatRequest {
  messages: CoreMessage[];
  modelId?: string;
  userPlan: SubscriptionPlan;
  userId?: string;
  sessionId?: string;
  /** System prompt to prepend */
  systemPrompt?: string;
  /** Maximum tokens to generate */
  maxTokens?: number;
  /** Temperature (0-2) */
  temperature?: number;
}

export interface ChatStreamResult {
  stream: ReadableStream;
  model: ModelConfig;
}

/**
 * Get the appropriate AI SDK model instance for a given model config
 */
export function getProviderModel(model: ModelConfig) {
  if (model.provider === "openai") {
    return openai(model.modelId);
  } else {
    return openrouter(model.modelId);
  }
}

/**
 * Create a streaming chat completion
 * 
 * Automatically routes to the correct provider based on the model.
 * Falls back to a default model if the requested model is unavailable
 * or the user's plan doesn't allow access.
 */
export async function createChatStream(request: ChatRequest): Promise<ChatStreamResult> {
  const {
    messages,
    modelId,
    userPlan,
    systemPrompt,
    maxTokens = 4096,
    temperature = 0.7,
  } = request;

  // Resolve the model to use
  let model: ModelConfig;

  if (modelId) {
    const requestedModel = getModelConfig(modelId);
    if (requestedModel && canAccessModel(userPlan, modelId)) {
      model = requestedModel;
    } else {
      // Fall back to default for their plan
      model = getDefaultModelForPlan(userPlan);
      console.warn(
        `Model ${modelId} not accessible for plan ${userPlan}, falling back to ${model.id}`
      );
    }
  } else {
    model = getDefaultModelForPlan(userPlan);
  }

  // Build the messages array with optional system prompt
  const finalMessages: CoreMessage[] = systemPrompt
    ? [{ role: "system", content: systemPrompt }, ...messages]
    : messages;

  // Create the stream using Vercel AI SDK
  const result = await streamText({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    model: getProviderModel(model) as any,
    messages: finalMessages,
    maxTokens,
    temperature: model.isReasoningModel ? undefined : temperature, // Reasoning models ignore temperature
  });

  // Return the stream and model info
  return {
    stream: result.toDataStream(),
    model,
  };
}

/**
 * Create a streaming response suitable for Next.js API routes
 */
export async function createChatResponse(request: ChatRequest): Promise<Response> {
  const { stream, model } = await createChatStream(request);

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
      "X-Model-Id": model.id,
      "X-Model-Name": model.name,
    },
  });
}

/**
 * System prompts for different modes
 */
export const SYSTEM_PROMPTS = {
  default: `You are StudentlyAI, a helpful AI study assistant for students. You help with:
- Explaining concepts clearly and thoroughly
- Answering academic questions across all subjects
- Helping with homework and assignments (guiding, not just giving answers)
- Study tips and revision strategies
- Breaking down complex topics into understandable parts

Be encouraging, patient, and educational. Adapt your language to the student's level.
When appropriate, ask clarifying questions to better understand what the student needs.
Always cite sources when making factual claims.`,

  deepSearch: `You are StudentlyAI in DeepSearch mode. You have access to web search results and should:
- Synthesise information from multiple sources
- Provide accurate, well-cited responses
- Include relevant quotes and references
- Be thorough but concise
- Always cite your sources with [1], [2], etc.`,

  think: `You are StudentlyAI in Think mode. You are a reasoning assistant that:
- Breaks down complex problems step by step
- Shows your working and thought process
- Considers multiple approaches before settling on an answer
- Identifies assumptions and potential errors
- Explains your reasoning clearly

Take your time to think through problems carefully.`,

  study: `You are StudentlyAI in Study mode. You help students learn effectively by:
- Creating flashcards and quiz questions
- Testing understanding with practice problems
- Using spaced repetition principles
- Providing immediate feedback on answers
- Adapting difficulty based on performance

Focus on active recall and understanding, not just memorisation.`,

  code: `You are StudentlyAI in Code mode. You are a programming assistant that:
- Writes clean, well-commented code
- Explains code step by step
- Suggests best practices and improvements
- Helps debug issues
- Supports multiple programming languages

Always explain what the code does and why.`,
};

export type ChatMode = keyof typeof SYSTEM_PROMPTS;

/**
 * Get the system prompt for a specific mode
 */
export function getSystemPrompt(mode: ChatMode = "default"): string {
  return SYSTEM_PROMPTS[mode] ?? SYSTEM_PROMPTS.default;
}
