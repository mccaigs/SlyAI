/**
 * Chat Store
 * 
 * Manages chat state including messages, streaming, and session management.
 */

import { create } from "zustand";

export type ChatMode = "default" | "deep_research" | "think" | "deepSearch" | "study";

export type ChatStatus = 'idle' | 'thinking' | 'streaming';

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
  // Current context
  projectId: string | null;
  sessionId: string | null;
  messages: ChatMessage[];
  
  // UI state
  status: ChatStatus;
  error: string | null;
  
  // Model and tool selection
  selectedModelId: string | null;
  selectedMultiplier: number;
  selectedTierModels: string[]; // all model IDs in the selected tier for fallback
  selectedTool: string | null;
  mode: ChatMode;
  
  // Agent selection (opt-in, null = no agent = default chat)
  agentSlug: string | null;
  
  // Actions
  setProjectId: (id: string | null) => void;
  setSessionId: (id: string | null) => void;
  setMessages: (messages: ChatMessage[]) => void;
  addMessage: (message: ChatMessage) => void;
  updateMessage: (id: string, updates: Partial<ChatMessage>) => void;
  appendToMessage: (id: string, content: string) => void;
  clearMessages: () => void;
  setStatus: (status: ChatStatus) => void;
  setError: (error: string | null) => void;
  setSelectedModelId: (modelId: string | null) => void;
  setSelectedTier: (modelId: string | null, multiplier: number, tierModels: string[]) => void;
  setSelectedTool: (tool: string | null) => void;
  setMode: (mode: ChatMode) => void;
  setAgentSlug: (slug: string | null) => void;
  reset: () => void;
}

const initialState = {
  projectId: null,
  sessionId: null,
  messages: [],
  status: 'idle' as ChatStatus,
  error: null,
  selectedModelId: null,
  selectedMultiplier: 1,
  selectedTierModels: [] as string[],
  selectedTool: null,
  mode: "default" as ChatMode,
  agentSlug: null as string | null,
};

export const useChatStore = create<ChatState>((set) => ({
  ...initialState,

  setProjectId: (id) => set((state) => {
    // Clear messages and reset model selection when switching projects/contexts
    // This handles both project changes and switching between standalone/project chats
    if (state.projectId !== id) {
      return { 
        projectId: id, 
        sessionId: null, 
        messages: [], 
        status: 'idle', 
        error: null,
        selectedModelId: null, // Reset to Auto on context switch
        selectedMultiplier: 1,
        selectedTierModels: [],
        selectedTool: null, // Reset to neutral on context switch
      };
    }
    return { projectId: id };
  }),
  
  setSessionId: (id) => set((state) => {
    // Reset model to Auto when starting a new session (id becomes null)
    if (id === null && state.sessionId !== null) {
      return { sessionId: id, selectedModelId: null, selectedMultiplier: 1, selectedTierModels: [], selectedTool: null };
    }
    return { sessionId: id };
  }),
  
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
  
  setStatus: (status) => set({ status }),
  
  setError: (error) => set({ error }),
  
  setSelectedModelId: (modelId) => set({ selectedModelId: modelId }),

  setSelectedTier: (modelId, multiplier, tierModels) => set({
    selectedModelId: modelId,
    selectedMultiplier: multiplier,
    selectedTierModels: tierModels,
  }),

  setSelectedTool: (tool) => set({ selectedTool: tool }),
  
  setMode: (mode) => set({ mode }),

  setAgentSlug: (slug) => set({ agentSlug: slug }),
  
  reset: () => set(initialState),
}));

/**
 * Generate a unique message ID
 */
export function generateMessageId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
