/**
 * useChat Hook
 * 
 * Handles sending messages and streaming responses from the AI.
 */

"use client";

import { useCallback } from "react";
import { useChatStore, generateMessageId, type ChatMessage, type ChatStatus } from "@/stores/chat-store";

interface UseChatOptions {
  sessionId?: string;
  onError?: (error: Error) => void;
  onFinish?: (message: ChatMessage) => void;
}

export function useChat(options: UseChatOptions = {}) {
  const {
    messages,
    status,
    error,
    selectedModelId,
    mode,
    addMessage,
    updateMessage,
    appendToMessage,
    setStatus,
    setError,
  } = useChatStore();

  const sendMessage = useCallback(
    async (content: string) => {
      if (!content.trim() || status !== 'idle') return;

      setError(null);
      // Immediately set thinking state before any async work
      setStatus('thinking');

      // Add user message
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
        // Build messages array for API
        const apiMessages = [...messages, userMessage].map((msg) => ({
          role: msg.role,
          content: msg.content,
        }));

        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: apiMessages,
            sessionId: options.sessionId,
            modelId: selectedModelId,
            mode,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.error || `HTTP ${response.status}`);
        }

        if (!response.body) {
          throw new Error("No response body");
        }

        // Stream the response
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let fullContent = "";
        let hasReceivedFirstChunk = false;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          
          // Parse SSE data format from Vercel AI SDK
          const lines = chunk.split("\n");
          for (const line of lines) {
            if (line.startsWith("0:")) {
              // Text delta - extract the JSON string content
              try {
                const jsonStr = line.slice(2);
                const text = JSON.parse(jsonStr);
                if (typeof text === "string") {
                  // Transition to streaming on first actual content
                  if (!hasReceivedFirstChunk) {
                    hasReceivedFirstChunk = true;
                    setStatus('streaming');
                  }
                  fullContent += text;
                  appendToMessage(assistantMessageId, text);
                }
              } catch {
                // Not valid JSON, might be partial
              }
            }
          }
        }

        // Mark message as complete
        updateMessage(assistantMessageId, {
          content: fullContent,
          isStreaming: false,
        });

        const finalMessage = {
          ...assistantMessage,
          content: fullContent,
          isStreaming: false,
        };

        options.onFinish?.(finalMessage);
      } catch (err) {
        const error = err instanceof Error ? err : new Error("Unknown error");
        setError(error.message);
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
      messages,
      status,
      selectedModelId,
      mode,
      options,
      addMessage,
      updateMessage,
      appendToMessage,
      setStatus,
      setError,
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
