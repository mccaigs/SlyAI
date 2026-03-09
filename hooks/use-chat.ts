/**
 * useChat Hook
 * 
 * Handles sending messages via Convex action.
 * Non-streaming for now - messages appear after AI completes.
 */

"use client";

import { useCallback } from "react";
import { useAction, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { useChatStore, generateMessageId, type ChatMessage } from "@/stores/chat-store";

interface UseChatOptions {
  sessionId?: string;
  onError?: (error: Error) => void;
  onFinish?: (message: ChatMessage) => void;
  onSessionCreated?: (sessionId: string) => void;
}

export function useChat(options: UseChatOptions = {}) {
  const {
    messages,
    status,
    error,
    selectedModelId,
    selectedMultiplier,
    selectedTierModels,
    selectedTool,
    agentSlug,
    addMessage,
    updateMessage,
    setStatus,
    setError,
  } = useChatStore();

  const sendMessageAction = useAction(api.chatAction.sendMessage);
  const createSession = useMutation(api.chat.createChatSession);

  const getSafeErrorMessage = (error: Error): string => {
    const raw = error.message || "";
    const message = raw.toLowerCase();

    if (message.includes("this agent was not found")) {
      return "This agent was not found. Continue in standard chat or choose another agent.";
    }
    if (message.includes("this agent is currently disabled")) {
      return "This agent is currently disabled. Continue in standard chat or choose another agent.";
    }
    if (message.includes("agent access is currently unavailable")) {
      return "Agent access is currently unavailable. Continue in standard chat or try again later.";
    }

    // Never surface backend stack traces, request IDs, or internal transport errors.
    if (
      message.includes("uncaught error") ||
      message.includes("server error") ||
      message.includes("request id") ||
      message.includes("[convex")
    ) {
      return "Sorry, something went wrong. Please try again.";
    }

    return raw || "Sorry, something went wrong. Please try again.";
  };

  const sendMessage = useCallback(
    async (content: string) => {
      if (!content.trim() || status !== 'idle') return;

      setError(null);
      setStatus('thinking');

      // Add user message to UI immediately
      const userMessage: ChatMessage = {
        id: generateMessageId(),
        role: "user",
        content: content.trim(),
        createdAt: new Date(),
      };
      addMessage(userMessage);

      // Create placeholder for assistant response
      const assistantMessageId = generateMessageId();
      const assistantMessage: ChatMessage = {
        id: assistantMessageId,
        role: "assistant",
        content: "",
        createdAt: new Date(),
        isStreaming: true,
      };
      addMessage(assistantMessage);

      try {
        let sessionId = options.sessionId;

        // If no session, create one first
        if (!sessionId) {
          const title = content.slice(0, 50) + (content.length > 50 ? "..." : "");
          sessionId = await createSession({
            title,
            client: "web",
            appKey: "studentlyai",
          });
          options.onSessionCreated?.(sessionId);
        }

        // Send message via Convex action
        const result = await sendMessageAction({
          sessionId: sessionId as Id<"chatSessions">,
          content: content.trim(),
          model: selectedModelId || undefined,
          tierModels: selectedTierModels.length > 0 ? selectedTierModels : undefined,
          multiplier: selectedMultiplier,
          tool: selectedTool || "chat",
          ...(agentSlug ? { agentSlug } : {}),
        });

        // Update assistant message with response
        updateMessage(assistantMessageId, {
          content: result.response,
          isStreaming: false,
        });

        const finalMessage = {
          ...assistantMessage,
          content: result.response,
          isStreaming: false,
        };

        options.onFinish?.(finalMessage);
      } catch (err) {
        const error = err instanceof Error ? err : new Error("Unknown error");
        setError(getSafeErrorMessage(error));
        updateMessage(assistantMessageId, {
          content: "Sorry, something went wrong. Please try again.",
          isStreaming: false,
        });
        options.onError?.(error);
      } finally {
        setStatus('idle');
      }
    },
    [
      status,
      selectedModelId,
      selectedMultiplier,
      selectedTierModels,
      selectedTool,
      agentSlug,
      options,
      addMessage,
      updateMessage,
      setStatus,
      setError,
      sendMessageAction,
      createSession,
    ]
  );

  return {
    messages,
    status,
    isLoading: status !== 'idle',
    error,
    sendMessage,
  };
}
