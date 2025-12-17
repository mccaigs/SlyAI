/**
 * Chat Store
 * 
 * Manages chat state including messages, streaming, and session management.
 */

import { create } from "zustand";
import type { ChatMode } from "@/lib/ai/router";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  createdAt: Date;
  /** For reasoning models, the thinking process */
  thinking?: string;
  /** Whether this message is still streaming */
  isStreaming?: boolean;
}

interface ChatState {
  // Current session
  sessionId: string | null;
  messages: ChatMessage[];
  
  // UI state
  isLoading: boolean;
  error: string | null;
  
  // Model selection
  selectedModelId: string | null;
  mode: ChatMode;
  
  // Actions
  setSessionId: (id: string | null) => void;
  setMessages: (messages: ChatMessage[]) => void;
  addMessage: (message: ChatMessage) => void;
  updateMessage: (id: string, updates: Partial<ChatMessage>) => void;
  appendToMessage: (id: string, content: string) => void;
  clearMessages: () => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setSelectedModelId: (modelId: string | null) => void;
  setMode: (mode: ChatMode) => void;
  reset: () => void;
}

const initialState = {
  sessionId: null,
  messages: [],
  isLoading: false,
  error: null,
  selectedModelId: null,
  mode: "default" as ChatMode,
};

export const useChatStore = create<ChatState>((set) => ({
  ...initialState,

  setSessionId: (id) => set({ sessionId: id }),
  
  setMessages: (messages) => set({ messages }),
  
  addMessage: (message) =>
    set((state) => ({ messages: [...state.messages, message] })),
  
  updateMessage: (id, updates) =>
    set((state) => ({
      messages: state.messages.map((msg) =>
        msg.id === id ? { ...msg, ...updates } : msg
      ),
    })),
  
  appendToMessage: (id, content) =>
    set((state) => ({
      messages: state.messages.map((msg) =>
        msg.id === id ? { ...msg, content: msg.content + content } : msg
      ),
    })),
  
  clearMessages: () => set({ messages: [] }),
  
  setLoading: (loading) => set({ isLoading: loading }),
  
  setError: (error) => set({ error }),
  
  setSelectedModelId: (modelId) => set({ selectedModelId: modelId }),
  
  setMode: (mode) => set({ mode }),
  
  reset: () => set(initialState),
}));

/**
 * Generate a unique message ID
 */
export function generateMessageId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
