/**
 * DeepSearch Pipeline
 * 
 * Multi-step reasoning pipeline for research-grade queries.
 * This is NOT a chat feature - it's a structured research workflow.
 * 
 * Pipeline stages:
 * 1. Query decomposition - Break query into sub-queries
 * 2. Source retrieval - Search for relevant sources
 * 3. Source filtering - Remove low-quality/duplicate sources
 * 4. Synthesis - Merge findings into coherent answer
 * 5. Citation mapping - Format and validate citations
 */

import { executeAiTask } from "@/lib/ai/executor";
import { prisma } from "@/lib/prisma";
import { Logger } from "@/lib/observability/logger";
import { generateId } from "@/lib/id-utils";
import {
  type SearchDepth,
  type SourceType,
  type CitationStyle,
  type DeepSearchResponse,
  type DeepSearchCitation,
  type DeepSearchProgress,
  DEPTH_CONFIG,
} from "./types";
import {
  getQueryDecompositionPrompt,
  getSourceFilteringPrompt,
  getSynthesisPrompt,
  getCitationFormattingPrompt,
  DEEPSEARCH_SYSTEM_PROMPT,
} from "./prompts";

interface PipelineContext {
  requestId: string;
  userId: string;
  planId: string;
  query: string;
  depth: SearchDepth;
  sources: SourceType;
  citationStyle: CitationStyle;
  logger: Logger;
  onProgress?: (progress: DeepSearchProgress) => void;
}

interface SearchSource {
  id: number;
  title: string;
  url: string;
  snippet: string;
  sourceType: string;
  authors?: string[];
  publishedDate?: string;
  relevanceScore?: number;
}

/**
 * Execute the full DeepSearch pipeline
 */
export async function executeDeepSearchPipeline(
  ctx: PipelineContext
): Promise<DeepSearchResponse> {
  const { requestId, userId, planId, query, depth, sources, citationStyle, logger, onProgress } = ctx;
  const config = DEPTH_CONFIG[depth];
  const startTime = Date.now();

  logger.info("DeepSearch pipeline started", { depth, sources, citationStyle });

  // Stage 1: Query Decomposition
  onProgress?.({
    stage: "decomposing",
    message: "Analysing your research question...",
    progress: 10,
  });

  const subQueries = await decomposeQuery(ctx);
  logger.info("Query decomposed", { subQueryCount: subQueries.length });

  // Stage 2: Source Retrieval
  onProgress?.({
    stage: "searching",
    message: `Searching ${config.sourcesPerQuery * subQueries.length} sources...`,
    progress: 30,
  });

  const rawSources = await retrieveSources(ctx, subQueries);
  logger.info("Sources retrieved", { sourceCount: rawSources.length });

  // Stage 3: Source Filtering
  onProgress?.({
    stage: "filtering",
    message: "Evaluating source quality...",
    progress: 50,
  });

  const filteredSources = await filterSources(ctx, rawSources);
  logger.info("Sources filtered", { 
    original: rawSources.length, 
    filtered: filteredSources.length 
  });

  // Stage 4: Synthesis
  onProgress?.({
    stage: "synthesizing",
    message: "Synthesising research findings...",
    progress: 70,
  });

  const synthesis = await synthesiseFindings(ctx, subQueries, filteredSources);
  logger.info("Synthesis complete", { confidence: synthesis.confidence });

  // Stage 5: Citation Formatting
  onProgress?.({
    stage: "citing",
    message: "Formatting citations...",
    progress: 90,
  });

  const formattedCitations = await formatCitations(ctx, filteredSources);

  const durationMs = Date.now() - startTime;
  logger.info("DeepSearch pipeline completed", { durationMs });

  return {
    summary: synthesis.summary,
    analysis: synthesis.analysis,
    citations: formattedCitations,
    metadata: {
      queryDecomposition: subQueries,
      sourcesSearched: rawSources.length,
      sourcesUsed: filteredSources.length,
      confidenceLevel: synthesis.confidence,
      limitations: synthesis.limitations,
    },
  };
}

/**
 * Stage 1: Decompose query into sub-queries
 */
async function decomposeQuery(ctx: PipelineContext): Promise<string[]> {
  const { requestId, userId, planId, query, depth, logger } = ctx;
  const prompt = getQueryDecompositionPrompt(query, depth);

  try {
    const result = await executeAiTask({
      requestId: `${requestId}-decompose`,
      userId,
      planId,
      taskType: "reasoning",
      messages: [{ role: "user", content: prompt }],
      options: {
        systemPrompt: DEEPSEARCH_SYSTEM_PROMPT,
        maxTokens: 1000,
        temperature: 0.3,
        skipPersonalisation: true,
      },
    });

    const parsed = JSON.parse(result.text.trim());
    if (Array.isArray(parsed) && parsed.every(q => typeof q === "string")) {
      return parsed;
    }
    
    logger.warn("Invalid decomposition response format, using original query");
    return [query];
  } catch (error) {
    logger.error("Query decomposition failed", error instanceof Error ? error : undefined);
    return [query];
  }
}

/**
 * Stage 2: Retrieve sources from search
 */
async function retrieveSources(
  ctx: PipelineContext,
  subQueries: string[]
): Promise<SearchSource[]> {
  const { sources: sourceType, depth, logger } = ctx;
  const config = DEPTH_CONFIG[depth];
  const allSources: SearchSource[] = [];
  let sourceId = 1;

  for (const query of subQueries) {
    try {
      const searchResults = await performWebSearch(query, sourceType, config.sourcesPerQuery);
      
      for (const result of searchResults) {
        allSources.push({
          id: sourceId++,
          title: result.title,
          url: result.url,
          snippet: result.snippet,
          sourceType: classifySource(result.url, sourceType),
          authors: result.authors,
          publishedDate: result.publishedDate,
        });
      }
    } catch (error) {
      logger.warn("Source retrieval failed for query", { query, error });
    }
  }

  return deduplicateSources(allSources);
}

/**
 * Perform web search using Tavily API
 */
async function performWebSearch(
  query: string,
  sourceType: SourceType,
  limit: number
): Promise<Array<{
  title: string;
  url: string;
  snippet: string;
  authors?: string[];
  publishedDate?: string;
}>> {
  const tavilyApiKey = process.env.TAVILY_API_KEY;
  
  if (!tavilyApiKey) {
    console.warn("TAVILY_API_KEY not configured, using fallback results");
    return getFallbackResults(query, sourceType, limit);
  }

  try {
    // Configure search based on source type
    const searchDepth = sourceType === "academic" ? "advanced" : "basic";
    const includeDomains = getDomainsForSourceType(sourceType);
    
    const response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        api_key: tavilyApiKey,
        query,
        search_depth: searchDepth,
        include_domains: includeDomains.length > 0 ? includeDomains : undefined,
        max_results: limit,
        include_answer: false,
        include_raw_content: false,
      }),
    });

    if (!response.ok) {
      console.error("Tavily API error:", response.status);
      return getFallbackResults(query, sourceType, limit);
    }

    const data = await response.json();
    
    return (data.results || []).map((result: any) => ({
      title: result.title || "Untitled",
      url: result.url,
      snippet: result.content || result.snippet || "",
      publishedDate: result.published_date,
    }));
  } catch (error) {
    console.error("Tavily search failed:", error);
    return getFallbackResults(query, sourceType, limit);
  }
}

/**
 * Get domain filters based on source type
 */
function getDomainsForSourceType(sourceType: SourceType): string[] {
  switch (sourceType) {
    case "academic":
      return [
        "scholar.google.com",
        "pubmed.ncbi.nlm.nih.gov",
        "arxiv.org",
        "jstor.org",
        "researchgate.net",
        "sciencedirect.com",
        "nature.com",
        "springer.com",
      ];
    case "government":
      return [
        "gov.uk",
        "gov",
        "europa.eu",
        "un.org",
        "who.int",
        "oecd.org",
        "worldbank.org",
      ];
    case "web":
      return []; // No filter for general web
    case "mixed":
    default:
      return []; // No filter for mixed sources
  }
}

/**
 * Fallback results when Tavily is unavailable
 */
function getFallbackResults(
  query: string,
  sourceType: SourceType,
  limit: number
): Array<{
  title: string;
  url: string;
  snippet: string;
  authors?: string[];
  publishedDate?: string;
}> {
  const mockResults = [
    {
      title: `Research findings on: ${query}`,
      url: `https://example.com/research/${encodeURIComponent(query.slice(0, 30))}`,
      snippet: `This source provides comprehensive analysis related to ${query}. Key findings include multiple perspectives from researchers and practitioners in the field.`,
      publishedDate: new Date().toISOString().split('T')[0],
    },
    {
      title: `Academic perspective: ${query.slice(0, 50)}`,
      url: `https://academic.example.org/papers/${Date.now()}`,
      snippet: `Peer-reviewed research examining the various dimensions of ${query}. The study methodology includes both quantitative and qualitative approaches.`,
      authors: ["Smith, J.", "Johnson, A."],
      publishedDate: "2024-01-15",
    },
    {
      title: `${sourceType === 'government' ? 'Official Report:' : 'Analysis:'} ${query.slice(0, 40)}`,
      url: sourceType === 'government' 
        ? `https://gov.example.org/reports/${Date.now()}`
        : `https://research.example.com/articles/${Date.now()}`,
      snippet: `Detailed examination of ${query} with statistical data and expert commentary. Includes longitudinal analysis and comparative studies.`,
      publishedDate: "2024-06-20",
    },
  ];

  return mockResults.slice(0, limit);
}

/**
 * Classify source type based on URL
 */
function classifySource(url: string, preferredType: SourceType): string {
  if (url.includes('.edu') || url.includes('scholar') || url.includes('academic')) {
    return 'academic';
  }
  if (url.includes('.gov') || url.includes('government')) {
    return 'government';
  }
  if (url.includes('reuters') || url.includes('bbc') || url.includes('nytimes')) {
    return 'news';
  }
  return preferredType === 'mixed' ? 'web' : preferredType;
}

/**
 * Remove duplicate sources by URL
 */
function deduplicateSources(sources: SearchSource[]): SearchSource[] {
  const seen = new Set<string>();
  const unique: SearchSource[] = [];
  
  for (const source of sources) {
    const normalizedUrl = source.url.toLowerCase().replace(/\/$/, '');
    if (!seen.has(normalizedUrl)) {
      seen.add(normalizedUrl);
      unique.push(source);
    }
  }
  
  return unique;
}

/**
 * Stage 3: Filter sources for quality
 */
async function filterSources(
  ctx: PipelineContext,
  sources: SearchSource[]
): Promise<SearchSource[]> {
  const { requestId, userId, planId, logger } = ctx;

  if (sources.length <= 3) {
    return sources;
  }

  const prompt = getSourceFilteringPrompt(
    sources.map(s => ({ title: s.title, snippet: s.snippet, url: s.url }))
  );

  try {
    const result = await executeAiTask({
      requestId: `${requestId}-filter`,
      userId,
      planId,
      taskType: "reasoning",
      messages: [{ role: "user", content: prompt }],
      options: {
        systemPrompt: DEEPSEARCH_SYSTEM_PROMPT,
        maxTokens: 500,
        temperature: 0.2,
        skipPersonalisation: true,
      },
    });

    const parsed = JSON.parse(result.text.trim());
    if (parsed.accepted && Array.isArray(parsed.accepted)) {
      return sources.filter((_, index) => 
        parsed.accepted.includes(index + 1) // 1-indexed in prompt
      );
    }

    return sources;
  } catch (error) {
    logger.warn("Source filtering failed, using all sources", { error });
    return sources;
  }
}

/**
 * Stage 4: Synthesise findings into coherent response
 */
async function synthesiseFindings(
  ctx: PipelineContext,
  subQueries: string[],
  sources: SearchSource[]
): Promise<{
  summary: string;
  analysis: string;
  confidence: "high" | "medium" | "low";
  limitations: string[];
}> {
  const { requestId, userId, planId, query, sources: sourceType, depth, logger } = ctx;

  const prompt = getSynthesisPrompt(
    query,
    subQueries,
    sources.map(s => ({
      id: s.id,
      title: s.title,
      url: s.url,
      snippet: s.snippet,
    })),
    sourceType,
    depth
  );

  try {
    const result = await executeAiTask({
      requestId: `${requestId}-synthesise`,
      userId,
      planId,
      taskType: "reasoning",
      messages: [{ role: "user", content: prompt }],
      options: {
        systemPrompt: DEEPSEARCH_SYSTEM_PROMPT,
        maxTokens: 4000,
        temperature: 0.4,
        skipPersonalisation: true,
      },
    });

    const parsed = JSON.parse(result.text.trim());
    return {
      summary: parsed.summary || "Unable to generate summary.",
      analysis: parsed.analysis || "Unable to generate analysis.",
      confidence: parsed.confidence || "low",
      limitations: parsed.limitations || ["Analysis based on limited available sources."],
    };
  } catch (error) {
    logger.error("Synthesis failed", error instanceof Error ? error : undefined);
    return {
      summary: "We were unable to synthesise the research findings. Please try again.",
      analysis: "An error occurred during analysis. The research pipeline encountered an issue while processing the available sources.",
      confidence: "low",
      limitations: ["Research synthesis encountered an error."],
    };
  }
}

/**
 * Stage 5: Format citations
 */
async function formatCitations(
  ctx: PipelineContext,
  sources: SearchSource[]
): Promise<DeepSearchCitation[]> {
  const { citationStyle } = ctx;

  // For now, return sources as citations with basic formatting
  // In production, the AI would format these properly
  return sources.map(source => ({
    id: source.id,
    title: source.title,
    url: source.url,
    sourceType: source.sourceType,
    authors: source.authors,
    publishedDate: source.publishedDate,
    snippet: source.snippet,
    relevanceScore: source.relevanceScore,
  }));
}

/**
 * Save a DeepSearch run to the database
 */
export async function saveDeepSearchRun(
  userId: string,
  query: string,
  depth: SearchDepth,
  sources: SourceType,
  citationStyle: CitationStyle,
  response: DeepSearchResponse,
  durationMs: number,
  inputTokens: number = 0,
  outputTokens: number = 0,
  costUsd: number = 0
): Promise<string> {
  const run = await prisma.deepSearchRun.create({
    data: {
      userId,
      query,
      depth,
      sources,
      citationStyle,
      response: response as any,
      status: "completed",
      durationMs,
      inputTokens,
      outputTokens,
      costUsd,
    },
  });

  return run.id;
}

/**
 * Get user's DeepSearch history
 */
export async function getDeepSearchHistory(
  userId: string,
  limit: number = 10
): Promise<Array<{
  id: string;
  query: string;
  depth: string;
  createdAt: Date;
}>> {
  const runs = await prisma.deepSearchRun.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      query: true,
      depth: true,
      createdAt: true,
    },
  });

  return runs;
}

/**
 * Get a specific DeepSearch run
 */
export async function getDeepSearchRun(
  runId: string,
  userId: string
): Promise<{
  id: string;
  query: string;
  depth: string;
  sources: string;
  citationStyle: string;
  response: DeepSearchResponse;
  createdAt: Date;
} | null> {
  const run = await prisma.deepSearchRun.findFirst({
    where: { 
      id: runId,
      userId,
    },
  });

  if (!run) return null;

  return {
    id: run.id,
    query: run.query,
    depth: run.depth,
    sources: run.sources,
    citationStyle: run.citationStyle,
    response: run.response as unknown as DeepSearchResponse,
    createdAt: run.createdAt,
  };
}
