/**
 * DeepSearch Types
 * 
 * Type definitions for the DeepSearch research feature.
 * This is a dedicated research pipeline, NOT a chat feature.
 */

export type SearchDepth = "quick" | "standard" | "exhaustive";
export type SourceType = "web" | "academic" | "government" | "mixed";
export type CitationStyle = "apa" | "harvard" | "mla" | "chicago";

export interface DeepSearchRequest {
  query: string;
  depth: SearchDepth;
  sources: SourceType;
  citationStyle?: CitationStyle;
}

export interface DeepSearchCitation {
  id: number;
  title: string;
  url: string;
  sourceType: string;
  authors?: string[];
  publishedDate?: string;
  snippet?: string;
  relevanceScore?: number;
}

export interface DeepSearchResponse {
  summary: string;
  analysis: string;
  citations: DeepSearchCitation[];
  metadata: {
    queryDecomposition: string[];
    sourcesSearched: number;
    sourcesUsed: number;
    confidenceLevel: "high" | "medium" | "low";
    limitations?: string[];
  };
}

export interface DeepSearchProgress {
  stage: "decomposing" | "searching" | "filtering" | "synthesizing" | "citing";
  message: string;
  progress: number; // 0-100
}

export interface DeepSearchRunData {
  id: string;
  query: string;
  depth: SearchDepth;
  sources: SourceType;
  citationStyle: CitationStyle;
  response: DeepSearchResponse;
  status: "pending" | "processing" | "completed" | "failed";
  errorMessage?: string;
  createdAt: Date;
}

export const DEPTH_CONFIG: Record<SearchDepth, { 
  subQueries: number; 
  sourcesPerQuery: number;
  synthesisDepth: string;
  estimatedTimeSeconds: number;
}> = {
  quick: {
    subQueries: 2,
    sourcesPerQuery: 3,
    synthesisDepth: "brief",
    estimatedTimeSeconds: 15,
  },
  standard: {
    subQueries: 4,
    sourcesPerQuery: 5,
    synthesisDepth: "thorough",
    estimatedTimeSeconds: 30,
  },
  exhaustive: {
    subQueries: 6,
    sourcesPerQuery: 8,
    synthesisDepth: "comprehensive",
    estimatedTimeSeconds: 60,
  },
};

export const SOURCE_PROMPTS: Record<SourceType, string> = {
  web: "Focus on reputable web sources including news outlets, established publications, and authoritative websites.",
  academic: "Prioritise peer-reviewed academic sources, research papers, university publications, and scholarly journals.",
  government: "Focus on government publications, official statistics, policy documents, and regulatory sources.",
  mixed: "Use a balanced mix of academic, government, and reputable web sources to provide comprehensive coverage.",
};
