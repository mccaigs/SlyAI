import { prisma } from '@/lib/prisma';
import { chunkText, calculateRelevanceScore } from './extractor';

const MAX_CONTEXT_CHARS = 50000; // ~12k tokens budget for file context

interface FileContext {
  fileName: string;
  content: string;
  relevanceScore: number;
}

export async function buildFileContextForProject(
  projectId: string,
  userQuery?: string
): Promise<string | null> {
  // Fetch files assigned to this project
  const fileProjects = await prisma.fileProject.findMany({
    where: { projectId },
    include: {
      File: {
        select: {
          id: true,
          name: true,
          extractedText: true,
        },
      },
    },
  });

  if (fileProjects.length === 0) {
    return null;
  }

  // Build file contexts with relevance scoring
  const fileContexts: FileContext[] = [];

  for (const fp of fileProjects) {
    const file = fp.File;
    if (!file.extractedText) continue;

    // Chunk large files
    const chunks = chunkText(file.extractedText, MAX_CONTEXT_CHARS / 2);
    
    if (userQuery) {
      // Score chunks by relevance to query
      for (const chunk of chunks) {
        const score = calculateRelevanceScore(chunk, userQuery);
        if (score > 0) {
          fileContexts.push({
            fileName: file.name,
            content: chunk,
            relevanceScore: score,
          });
        }
      }
    } else {
      // No query, include first chunk of each file
      fileContexts.push({
        fileName: file.name,
        content: chunks[0],
        relevanceScore: 1,
      });
    }
  }

  if (fileContexts.length === 0) {
    return null;
  }

  // Sort by relevance and take top chunks within budget
  fileContexts.sort((a, b) => b.relevanceScore - a.relevanceScore);

  let totalChars = 0;
  const selectedContexts: FileContext[] = [];

  for (const ctx of fileContexts) {
    if (totalChars + ctx.content.length > MAX_CONTEXT_CHARS) {
      break;
    }
    selectedContexts.push(ctx);
    totalChars += ctx.content.length;
  }

  if (selectedContexts.length === 0) {
    return null;
  }

  // Build context string
  const contextParts = selectedContexts.map((ctx) => 
    `### File: ${ctx.fileName}\n${ctx.content}`
  );

  return `## Project knowledge base
The following content comes from user-uploaded files.
Use it as reference material only. Do not quote large sections verbatim
unless explicitly requested. If a question cannot be answered from these files, say so.

${contextParts.join('\n\n---\n\n')}`;
}

export async function buildFileContextForGlobalScope(
  userId: string,
  userQuery?: string
): Promise<string | null> {
  // Find all files in projects with GLOBAL memory scope
  const globalProjects = await prisma.folder.findMany({
    where: {
      userId,
      memoryScope: 'GLOBAL',
    },
    select: { id: true },
  });

  if (globalProjects.length === 0) {
    return null;
  }

  const projectIds = globalProjects.map((p) => p.id);

  const fileProjects = await prisma.fileProject.findMany({
    where: {
      projectId: { in: projectIds },
    },
    include: {
      File: {
        select: {
          id: true,
          name: true,
          extractedText: true,
        },
      },
    },
  });

  if (fileProjects.length === 0) {
    return null;
  }

  // Deduplicate files (same file might be in multiple global projects)
  const uniqueFiles = new Map<string, typeof fileProjects[0]['File']>();
  for (const fp of fileProjects) {
    if (!uniqueFiles.has(fp.File.id)) {
      uniqueFiles.set(fp.File.id, fp.File);
    }
  }

  const fileContexts: FileContext[] = [];

  for (const file of uniqueFiles.values()) {
    if (!file.extractedText) continue;

    const chunks = chunkText(file.extractedText, MAX_CONTEXT_CHARS / 2);

    if (userQuery) {
      for (const chunk of chunks) {
        const score = calculateRelevanceScore(chunk, userQuery);
        if (score > 0) {
          fileContexts.push({
            fileName: file.name,
            content: chunk,
            relevanceScore: score,
          });
        }
      }
    } else {
      fileContexts.push({
        fileName: file.name,
        content: chunks[0],
        relevanceScore: 1,
      });
    }
  }

  if (fileContexts.length === 0) {
    return null;
  }

  fileContexts.sort((a, b) => b.relevanceScore - a.relevanceScore);

  let totalChars = 0;
  const selectedContexts: FileContext[] = [];

  for (const ctx of fileContexts) {
    if (totalChars + ctx.content.length > MAX_CONTEXT_CHARS) {
      break;
    }
    selectedContexts.push(ctx);
    totalChars += ctx.content.length;
  }

  if (selectedContexts.length === 0) {
    return null;
  }

  const contextParts = selectedContexts.map((ctx) =>
    `### File: ${ctx.fileName}\n${ctx.content}`
  );

  return `## Global knowledge base
The following content comes from user-uploaded files in global-scope projects.
Use it as reference material only.

${contextParts.join('\n\n---\n\n')}`;
}
