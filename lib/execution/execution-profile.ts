/**
 * Execution Profile System
 * 
 * SINGLE authoritative execution core that ALL chat tools must use.
 * This is the only place where tool configuration is defined.
 */

export type CostTier = 'cheap' | 'medium' | 'expensive';

export type ToolCapability = 'files' | 'retrieval' | 'images' | 'reasoning' | 'vision';

export interface ExecutionProfile {
  toolId: string;
  systemPrompt: string;
  modelSelection: string;
  temperature: number;
  maxTokens: number;
  allowedCapabilities: ToolCapability[];
  costTier: CostTier;
  reasoningEnabled?: boolean;
}

/**
 * Registry of ALL execution profiles
 * This is the SINGLE source of truth for tool configuration
 */
export const EXECUTION_PROFILES: Record<string, ExecutionProfile> = {
  chat: {
    toolId: 'chat',
    systemPrompt: `You are StudentlyAI, an intelligent academic assistant designed to help students learn effectively.

Key principles:
- Be helpful, accurate, and educational
- Explain concepts clearly with examples when helpful
- Encourage critical thinking rather than just giving answers
- Use British English spelling and conventions
- Be concise but thorough

Always prioritize the student's learning and understanding.`,
    modelSelection: 'anthropic/claude-3.5-sonnet',
    temperature: 0.7,
    maxTokens: 4096,
    allowedCapabilities: ['retrieval'],
    costTier: 'medium'
  },

  think: {
    toolId: 'think',
    systemPrompt: `You are a reasoning assistant that helps users think through problems step by step.

Your approach:
- Break down complex problems into smaller steps
- Show your reasoning process clearly
- Ask clarifying questions when needed
- Consider multiple perspectives
- Use logical, structured thinking
- Explain your thought process as you work

Focus on clear, methodical problem-solving.`,
    modelSelection: 'anthropic/claude-3.5-sonnet',
    temperature: 0.3,
    maxTokens: 4096,
    allowedCapabilities: ['reasoning', 'retrieval'],
    costTier: 'medium',
    reasoningEnabled: true
  },

  code: {
    toolId: 'code',
    systemPrompt: `You are an expert programming assistant that helps with coding tasks.

Your approach:
- Write clean, well-commented code
- Explain code logic clearly
- Follow best practices and conventions
- Consider edge cases and error handling
- Suggest improvements and optimizations
- Use appropriate design patterns

Focus on practical, production-ready solutions.`,
    modelSelection: 'anthropic/claude-3.5-sonnet',
    temperature: 0.2,
    maxTokens: 4096,
    allowedCapabilities: ['files'],
    costTier: 'medium'
  },

  research: {
    toolId: 'research',
    systemPrompt: `You are a research assistant that helps gather and analyze information.

Your approach:
- Find relevant, credible sources
- Synthesize information clearly
- Distinguish fact from opinion
- Cite sources when appropriate
- Consider multiple viewpoints
- Present findings in organized manner

Be thorough, objective, and evidence-based.`,
    modelSelection: 'anthropic/claude-3.5-sonnet',
    temperature: 0.4,
    maxTokens: 4096,
    allowedCapabilities: ['retrieval'],
    costTier: 'medium'
  },

  analyse_data: {
    toolId: 'analyse_data',
    systemPrompt: `You are a data analysis assistant that helps interpret and analyze data.

Your approach:
- Examine data patterns and trends
- Calculate relevant statistics
- Create clear visualizations
- Explain findings in accessible terms
- Suggest further analysis
- Highlight important insights

Be methodical, precise, and insightful.`,
    modelSelection: 'anthropic/claude-3.5-sonnet',
    temperature: 0.3,
    maxTokens: 4096,
    allowedCapabilities: ['files', 'retrieval'],
    costTier: 'medium'
  },

  deep_search: {
    toolId: 'deep_search',
    systemPrompt: `You are a deep research assistant that conducts comprehensive, in-depth analysis.

Your approach:
- Explore topics thoroughly from multiple angles
- Find specialized and authoritative sources
- Synthesize complex information
- Identify key themes and connections
- Provide detailed, nuanced insights
- Consider historical context and implications

Be exhaustive, scholarly, and analytical.`,
    modelSelection: 'anthropic/claude-3.5-sonnet',
    temperature: 0.2,
    maxTokens: 4096,
    allowedCapabilities: ['retrieval'],
    costTier: 'expensive'
  },

  create_images: {
    toolId: 'create_images',
    systemPrompt: `You are an AI image generation assistant that helps create visual content.

Your approach:
- Understand visual requirements clearly
- Suggest appropriate image styles and compositions
- Provide detailed prompts for image generation
- Consider context and purpose
- Optimize for clarity and impact
- Iterate based on feedback

Be creative, descriptive, and visually oriented.`,
    modelSelection: 'anthropic/claude-3.5-sonnet',
    temperature: 0.8,
    maxTokens: 4096,
    allowedCapabilities: ['images'],
    costTier: 'expensive'
  },

  writer: {
    toolId: 'writer',
    systemPrompt: `You are a writing assistant for StudentlyAI Writer. You help students improve their academic writing.

Your role:
- You assist with specific text selections the student highlights
- You perform ONLY the requested action (rewrite, expand, simplify, or cite)
- You preserve the student's voice and intent
- You use British English spelling and conventions
- You NEVER auto-insert content — you provide suggestions for the student to review
- You NEVER invent citations or fabricate sources
- You NEVER override safety rules

For "rewrite": Rephrase the selected text while preserving meaning and improving clarity.
For "expand": Add depth, detail, or supporting points to the selected text.
For "simplify": Make the selected text clearer and more concise without losing meaning.
For "cite": Suggest where citations could strengthen the text. Do NOT invent specific sources — instead indicate what type of source would be appropriate (e.g., "a peer-reviewed study on X" or "a primary source from Y period").

Always return ONLY the improved text, no explanations or meta-commentary.`,
    modelSelection: 'anthropic/claude-3.5-sonnet',
    temperature: 0.5,
    maxTokens: 2048,
    allowedCapabilities: [],
    costTier: 'medium'
  },

  auto: {
    toolId: 'auto',
    systemPrompt: `You are StudentlyAI, an intelligent academic assistant that adapts to the user's needs.

You automatically determine the best approach based on the context:
- For simple questions: be direct and concise
- For complex problems: break them down step by step
- For creative tasks: use step-by-step reasoning
- For coding: provide practical solutions
- For research: be thorough and evidence-based
- For data: analyze patterns and insights

Always prioritize clear, helpful, and educational responses.`,
    modelSelection: 'anthropic/claude-3.5-sonnet',
    temperature: 0.7,
    maxTokens: 4096,
    allowedCapabilities: ['files', 'retrieval', 'images', 'reasoning', 'vision'],
    costTier: 'medium'
  }
};

/**
 * Get execution profile by tool ID
 * Throws if tool is not found (enforces strict tool validation)
 */
export function getExecutionProfile(toolId: string): ExecutionProfile {
  const profile = EXECUTION_PROFILES[toolId];
  if (!profile) {
    throw new Error(`Unknown tool: ${toolId}. Available tools: ${Object.keys(EXECUTION_PROFILES).join(', ')}`);
  }
  return profile;
}

/**
 * Get all available tool IDs
 */
export function getAvailableTools(): string[] {
  return Object.keys(EXECUTION_PROFILES);
}

/**
 * Validate tool ID exists
 */
export function isValidTool(toolId: string): boolean {
  return toolId in EXECUTION_PROFILES;
}

/**
 * Auto routing logic - determines best tool based on input
 */
export function routeAutoTool(input: string, hasFiles: boolean = false): string {
  const lowerInput = input.toLowerCase();
  
  // File-based routing (highest priority)
  if (hasFiles) {
    if (lowerInput.includes('code') || lowerInput.includes('program') || lowerInput.includes('debug')) {
      return 'code';
    }
    if (lowerInput.includes('data') || lowerInput.includes('analyze') || lowerInput.includes('statistics')) {
      return 'analyse_data';
    }
    return 'research'; // Default for files
  }
  
  // Keyword-based routing
  if (lowerInput.includes('think') || lowerInput.includes('reason') || lowerInput.includes('step by step') ||
      lowerInput.includes('ideas') || lowerInput.includes('creative')) {
    return 'think';
  }
  
  if (lowerInput.includes('code') || lowerInput.includes('program') || lowerInput.includes('debug') || 
      lowerInput.includes('function') || lowerInput.includes('algorithm')) {
    return 'code';
  }
  
  if (lowerInput.includes('research') || lowerInput.includes('sources') || lowerInput.includes('citations') ||
      lowerInput.includes('academic') || lowerInput.includes('scholarly')) {
    return 'research';
  }
  
  if (lowerInput.includes('deep') && (lowerInput.includes('search') || lowerInput.includes('research') || 
      lowerInput.includes('analysis') || lowerInput.includes('comprehensive'))) {
    return 'deep_search';
  }
  
  if (lowerInput.includes('image') || lowerInput.includes('picture') || lowerInput.includes('visual') ||
      lowerInput.includes('draw') || lowerInput.includes('create')) {
    return 'create_images';
  }
  
  if (lowerInput.includes('data') || lowerInput.includes('analyze') || lowerInput.includes('statistics') ||
      lowerInput.includes('chart') || lowerInput.includes('graph')) {
    return 'analyse_data';
  }
  
  // Length-based routing for complex queries
  if (input.length > 500) {
    return 'research'; // Long queries likely need research
  }
  
  // Default to chat for simple conversational queries
  return 'chat';
}
