export type AgentTone = "formal" | "friendly" | "strict" | "socratic";
export type AgentAcademicLevel = "school" | "undergraduate" | "postgraduate";
export type AgentStatus = "active" | "draft" | "archived";
export type AgentCategory = "general" | "writing" | "research" | "revision" | "planning" | "citations";

export type AgentTool = 
  | "chat"
  | "files"
  | "notes"
  | "web"
  | "citations"
  | "plagiarism"
  | "deep_search";

export interface Agent {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  systemPrompt?: string;
  welcomeMessage?: string | null;
  category: AgentCategory;
  tags: string[];
  tone: AgentTone;
  academicLevel: AgentAcademicLevel;
  allowedTools: AgentTool[];
  status: AgentStatus;
  isPrebuilt: boolean;
  isPublic: boolean;
  isFeatured: boolean;
  usageCount: number;
  userId: string | null;
  isOwner?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAgentInput {
  name: string;
  description?: string;
  icon?: string;
  color?: string;
  systemPrompt: string;
  welcomeMessage?: string;
  tone?: AgentTone;
  academicLevel?: AgentAcademicLevel;
  allowedTools?: AgentTool[];
  category?: AgentCategory;
  tags?: string[];
  status?: AgentStatus;
}

export interface UpdateAgentInput extends Partial<CreateAgentInput> {}

export const AGENT_TOOLS: { id: AgentTool; label: string; description: string }[] = [
  { id: "chat", label: "Chat", description: "Basic conversational AI" },
  { id: "files", label: "Files", description: "Access uploaded documents" },
  { id: "notes", label: "Notes", description: "Read and reference notes" },
  { id: "web", label: "Web Search", description: "Search the internet" },
  { id: "citations", label: "Citations", description: "Generate academic citations" },
  { id: "plagiarism", label: "Plagiarism Check", description: "Check for plagiarism" },
  { id: "deep_search", label: "Deep Search", description: "Advanced research capabilities" },
];

export const AGENT_TONES: { id: AgentTone; label: string; description: string }[] = [
  { id: "friendly", label: "Friendly", description: "Approachable and encouraging" },
  { id: "formal", label: "Formal", description: "Professional and academic" },
  { id: "strict", label: "Strict", description: "Direct and rigorous" },
  { id: "socratic", label: "Socratic", description: "Questions to guide learning" },
];

export const AGENT_LEVELS: { id: AgentAcademicLevel; label: string }[] = [
  { id: "school", label: "Secondary School" },
  { id: "undergraduate", label: "Undergraduate" },
  { id: "postgraduate", label: "Postgraduate" },
];

export const AGENT_CATEGORIES: { id: AgentCategory; label: string; icon: string }[] = [
  { id: "general", label: "General", icon: "🎯" },
  { id: "writing", label: "Writing", icon: "✍️" },
  { id: "research", label: "Research", icon: "🔬" },
  { id: "revision", label: "Revision", icon: "📚" },
  { id: "planning", label: "Planning", icon: "📋" },
  { id: "citations", label: "Citations", icon: "📝" },
];
