"use client";

import {
  MessageSquare,
  Search,
  BarChart3,
  ImageIcon,
  Code2,
  Brain,
} from "lucide-react";

export type ChatToolId =
  | "chat"
  | "research"
  | "analyse_data"
  | "create_images"
  | "code"
  | "think"
  | "my_style";

export interface ChatToolDefinition {
  id: ChatToolId;
  name: string;
  description: string;
  icon: typeof MessageSquare;
}

export const CHAT_TOOLS: ChatToolDefinition[] = [
  {
    id: "research",
    name: "Research",
    description: "Information gathering and analysis",
    icon: Search,
  },
  {
    id: "analyse_data",
    name: "Analyse Data",
    description: "Tables, CSVs, and calculations",
    icon: BarChart3,
  },
  {
    id: "create_images",
    name: "Create Images",
    description: "Generate visual content",
    icon: ImageIcon,
  },
  {
    id: "code",
    name: "Code",
    description: "Programming and debugging support",
    icon: Code2,
  },
  {
    id: "think",
    name: "Think",
    description: "Step-by-step reasoning",
    icon: Brain,
  },
];

const ALL_TOOL_IDS: readonly ChatToolId[] = ["chat", "research", "analyse_data", "create_images", "code", "think", "my_style"];

export function isChatToolId(value: string | null | undefined): value is ChatToolId {
  if (!value) return false;
  return ALL_TOOL_IDS.includes(value as ChatToolId);
}
