/**
 * Unified AI Tooling Layer
 * 
 * Integrates all V1 features with AI execution:
 * - Documents (rewrite, expand, summarize)
 * - Files (read, cite)
 * - Audio (transcribe)
 * - Citations (generate)
 * 
 * All AI actions:
 * - Respect feature flags
 * - Respect plan limits
 * - Respect cost guardrails
 * - Are logged and correlated
 * - Are billable
 */

import { safeExecuteAiTask } from "./safe-executor";
import { prisma } from "@/lib/prisma";
import { markAiEdited } from "@/lib/documents/document-service";
import { extractTextFromFile, markFileUsed } from "@/lib/files/file-service";
import { transcribeAudio } from "@/lib/audio/audio-service";
import { createCitation } from "@/lib/citations/citation-service";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { Logger } from "@/lib/observability/logger";
import { generateId } from "@/lib/id-utils";
import type { CoreMessage } from "ai";

/**
 * Get user's plan ID from subscription
 */
async function getUserPlanId(userId: string): Promise<string> {
  const subscription = await prisma.subscription.findUnique({
    where: { userId },
    select: { plan: true },
  });

  const plan = await prisma.plan.findUnique({
    where: { slug: subscription?.plan || "free" },
    select: { id: true },
  });

  return plan?.id || "free";
}

export interface AiDocumentAction {
  type: "rewrite" | "expand" | "summarize" | "improve";
  documentId: string;
  selectedText?: string;
  instructions?: string;
}

export interface AiFileAction {
  type: "read" | "summarize" | "extract_key_points";
  fileId: string;
}

export interface AiCitationAction {
  type: "generate_citation";
  sourceText: string;
  citationStyle?: "apa" | "harvard" | "mla";
}

/**
 * Execute AI action on document
 */
export async function executeDocumentAiAction(params: {
  userId: string;
  action: AiDocumentAction;
  logger?: Logger;
}) {
  // Check feature flag
  const enabled = await isFeatureEnabled("ai_document_editing", {
    userId: params.userId,
  });

  if (!enabled) {
    throw new Error("AI document editing is not available on your plan");
  }

  const { action } = params;
  let prompt = "";
  const systemPrompt = "You are an expert academic writing assistant.";

  switch (action.type) {
    case "rewrite":
      prompt = `Rewrite the following text to improve clarity and academic quality:\n\n${action.selectedText}`;
      if (action.instructions) {
        prompt += `\n\nAdditional instructions: ${action.instructions}`;
      }
      break;

    case "expand":
      prompt = `Expand the following text with more detail and supporting information:\n\n${action.selectedText}`;
      if (action.instructions) {
        prompt += `\n\nFocus on: ${action.instructions}`;
      }
      break;

    case "summarize":
      prompt = `Summarize the following text concisely:\n\n${action.selectedText}`;
      break;

    case "improve":
      prompt = `Improve the following text for academic writing:\n\n${action.selectedText}`;
      if (action.instructions) {
        prompt += `\n\nSpecific improvements: ${action.instructions}`;
      }
      break;
  }

  const messages: CoreMessage[] = [
    { role: "system", content: systemPrompt },
    { role: "user", content: prompt },
  ];

  const planId = await getUserPlanId(params.userId);

  const result = await safeExecuteAiTask({
    requestId: generateId(),
    userId: params.userId,
    planId,
    messages,
    taskType: "chat",
    options: {
      temperature: 0.7,
      maxTokens: 2000,
    },
  });

  // Mark document as AI-edited
  await markAiEdited(action.documentId);

  params.logger?.info("AI document action completed", {
    actionType: action.type,
    documentId: action.documentId,
    tokensUsed: result.usage.totalTokens,
    cost: result.usage.costUsd,
  });

  return {
    generatedText: result.text,
    usage: result.usage,
  };
}

/**
 * Execute AI action on file
 */
export async function executeFileAiAction(params: {
  userId: string;
  action: AiFileAction;
  logger?: Logger;
}) {
  // Check feature flag
  const enabled = await isFeatureEnabled("ai_file_processing", {
    userId: params.userId,
  });

  if (!enabled) {
    throw new Error("AI file processing is not available on your plan");
  }

  const { action } = params;

  // Extract text from file
  const fileText = await extractTextFromFile(action.fileId, params.userId, params.logger);

  if (!fileText) {
    throw new Error("Could not extract text from file");
  }

  let prompt = "";
  const systemPrompt = "You are an expert at analyzing and summarizing documents.";

  switch (action.type) {
    case "read":
      prompt = `Read and provide a comprehensive overview of this document:\n\n${fileText}`;
      break;

    case "summarize":
      prompt = `Provide a concise summary of this document:\n\n${fileText}`;
      break;

    case "extract_key_points":
      prompt = `Extract the key points from this document:\n\n${fileText}`;
      break;
  }

  const messages: CoreMessage[] = [
    { role: "system", content: systemPrompt },
    { role: "user", content: prompt },
  ];

  const planId = await getUserPlanId(params.userId);

  const result = await safeExecuteAiTask({
    requestId: generateId(),
    userId: params.userId,
    planId,
    messages,
    taskType: "chat",
    options: {
      temperature: 0.5,
      maxTokens: 1500,
    },
  });

  params.logger?.info("AI file action completed", {
    actionType: action.type,
    fileId: action.fileId,
    tokensUsed: result.usage.totalTokens,
    cost: result.usage.costUsd,
  });

  return {
    analysis: result.text,
    usage: result.usage,
  };
}

/**
 * Generate citation using AI
 */
export async function generateAiCitation(params: {
  userId: string;
  action: AiCitationAction;
  documentId?: string;
  logger?: Logger;
}) {
  // Check feature flag
  const enabled = await isFeatureEnabled("ai_citations", {
    userId: params.userId,
  });

  if (!enabled) {
    throw new Error("AI citation generation is not available on your plan");
  }

  const { action } = params;

  const systemPrompt = `You are an expert at generating academic citations. Extract citation information from the provided text and return it in JSON format with these fields:
{
  "citationType": "book" | "article" | "website" | "journal",
  "title": "string",
  "authors": ["string"],
  "year": number,
  "publisher": "string (optional)",
  "journalName": "string (optional)",
  "volume": "string (optional)",
  "issue": "string (optional)",
  "pages": "string (optional)",
  "url": "string (optional)",
  "doi": "string (optional)"
}`;

  const prompt = `Extract citation information from this source:\n\n${action.sourceText}`;

  const messages: CoreMessage[] = [
    { role: "system", content: systemPrompt },
    { role: "user", content: prompt },
  ];

  const planId = await getUserPlanId(params.userId);

  const result = await safeExecuteAiTask({
    requestId: generateId(),
    userId: params.userId,
    planId,
    messages,
    taskType: "chat",
    options: {
      temperature: 0.3,
      maxTokens: 500,
    },
  });

  // Parse AI response
  let citationData;
  try {
    citationData = JSON.parse(result.text);
  } catch {
    throw new Error("Failed to parse AI-generated citation data");
  }

  // Create citation in database
  const citation = await createCitation({
    userId: params.userId,
    documentId: params.documentId,
    citationType: citationData.citationType,
    title: citationData.title,
    authors: citationData.authors || [],
    year: citationData.year,
    publisher: citationData.publisher,
    journalName: citationData.journalName,
    volume: citationData.volume,
    issue: citationData.issue,
    pages: citationData.pages,
    url: citationData.url,
    doi: citationData.doi,
    isAiGenerated: true,
    logger: params.logger,
  });

  params.logger?.info("AI citation generated", {
    citationId: citation.id,
    citationType: citationData.citationType,
    tokensUsed: result.usage.totalTokens,
    cost: result.usage.costUsd,
  });

  return {
    citation,
    usage: result.usage,
  };
}

/**
 * Transcribe audio with AI
 */
export async function transcribeAudioWithAi(params: {
  userId: string;
  audioId: string;
  logger?: Logger;
}) {
  // Check feature flag
  const enabled = await isFeatureEnabled("ai_transcription", {
    userId: params.userId,
  });

  if (!enabled) {
    throw new Error("AI transcription is not available on your plan");
  }

  // Use audio service which already has safety checks
  const result = await transcribeAudio({
    audioId: params.audioId,
    userId: params.userId,
    logger: params.logger,
  });

  return result;
}

/**
 * Chat with file context
 */
export async function chatWithFile(params: {
  userId: string;
  fileId: string;
  question: string;
  chatSessionId?: string;
  logger?: Logger;
}) {
  // Check feature flag
  const enabled = await isFeatureEnabled("ai_file_chat", {
    userId: params.userId,
  });

  if (!enabled) {
    throw new Error("AI file chat is not available on your plan");
  }

  // Extract text from file
  const fileText = await extractTextFromFile(params.fileId, params.userId, params.logger);

  if (!fileText) {
    throw new Error("Could not extract text from file");
  }

  const systemPrompt = `You are an expert assistant. Answer questions based on the following document:

${fileText}

If the answer is not in the document, say so clearly.`;

  const messages: CoreMessage[] = [
    { role: "system", content: systemPrompt },
    { role: "user", content: params.question },
  ];

  const planId = await getUserPlanId(params.userId);

  const result = await safeExecuteAiTask({
    requestId: generateId(),
    userId: params.userId,
    planId,
    messages,
    taskType: "chat",
    options: {
      temperature: 0.7,
      maxTokens: 1000,
    },
  });

  // Mark file as used in chat
  if (params.chatSessionId) {
    await markFileUsed(params.fileId, "chat", params.chatSessionId);
  }

  params.logger?.info("File chat completed", {
    fileId: params.fileId,
    tokensUsed: result.usage.totalTokens,
    cost: result.usage.costUsd,
  });

  return {
    answer: result.text,
    usage: result.usage,
  };
}

/**
 * Get AI capabilities for user's plan
 */
export async function getAiCapabilities(userId: string) {
  const capabilities = {
    documentEditing: await isFeatureEnabled("ai_document_editing", { userId }),
    fileProcessing: await isFeatureEnabled("ai_file_processing", { userId }),
    citations: await isFeatureEnabled("ai_citations", { userId }),
    transcription: await isFeatureEnabled("ai_transcription", { userId }),
    fileChat: await isFeatureEnabled("ai_file_chat", { userId }),
  };

  return capabilities;
}
