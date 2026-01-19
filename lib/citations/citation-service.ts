/**
 * Citation & Reference Management Service
 * 
 * Manages academic citations with:
 * - Multiple citation styles (APA, Harvard, MLA)
 * - Auto-generated formatted citations
 * - Manual and AI-generated references
 * - Plan-aware limits
 */

import { prisma } from "@/lib/prisma";
import { generateId } from "@/lib/id-utils";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { assertNotReadOnly } from "@/lib/emergency";
import { Logger } from "@/lib/observability/logger";
import type { Citation } from "@prisma/client";

export class CitationLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CitationLimitError";
  }
}

/**
 * Get plan limits for citations
 */
async function getCitationLimits(userId: string) {
  const subscription = await prisma.subscription.findUnique({
    where: { userId },
    select: { plan: true },
  });

  const plan = await prisma.plan.findUnique({
    where: { slug: subscription?.plan || "free" },
    include: { planLimits: true },
  });

  return plan?.planLimits?.maxCitations || 50;
}

/**
 * Format citation in APA style
 */
function formatAPA(citation: {
  authors: string[];
  year?: number | null;
  title: string;
  citationType: string;
  publisher?: string | null;
  journalName?: string | null;
  volume?: string | null;
  issue?: string | null;
  pages?: string | null;
  url?: string | null;
  doi?: string | null;
  accessDate?: Date | null;
}): string {
  const authorStr = formatAuthorsAPA(citation.authors);
  const year = citation.year || "n.d.";

  switch (citation.citationType) {
    case "book":
      return `${authorStr} (${year}). *${citation.title}*. ${citation.publisher || "Publisher unknown"}.`;

    case "journal":
    case "article":
      let ref = `${authorStr} (${year}). ${citation.title}. *${citation.journalName}*`;
      if (citation.volume) ref += `, *${citation.volume}*`;
      if (citation.issue) ref += `(${citation.issue})`;
      if (citation.pages) ref += `, ${citation.pages}`;
      if (citation.doi) ref += `. https://doi.org/${citation.doi}`;
      return ref + ".";

    case "website":
      let webRef = `${authorStr} (${year}). *${citation.title}*`;
      if (citation.url) {
        webRef += `. ${citation.url}`;
        if (citation.accessDate) {
          const date = citation.accessDate.toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
          });
          webRef += ` (accessed ${date})`;
        }
      }
      return webRef + ".";

    default:
      return `${authorStr} (${year}). ${citation.title}.`;
  }
}

/**
 * Format citation in Harvard style
 */
function formatHarvard(citation: {
  authors: string[];
  year?: number | null;
  title: string;
  citationType: string;
  publisher?: string | null;
  journalName?: string | null;
  volume?: string | null;
  issue?: string | null;
  pages?: string | null;
  url?: string | null;
}): string {
  const authorStr = formatAuthorsHarvard(citation.authors);
  const year = citation.year || "n.d.";

  switch (citation.citationType) {
    case "book":
      return `${authorStr} (${year}) *${citation.title}*. ${citation.publisher || "Publisher unknown"}.`;

    case "journal":
    case "article":
      let ref = `${authorStr} (${year}) '${citation.title}', *${citation.journalName}*`;
      if (citation.volume) ref += `, vol. ${citation.volume}`;
      if (citation.issue) ref += `, no. ${citation.issue}`;
      if (citation.pages) ref += `, pp. ${citation.pages}`;
      return ref + ".";

    case "website":
      let webRef = `${authorStr} (${year}) *${citation.title}*`;
      if (citation.url) webRef += `. Available at: ${citation.url}`;
      return webRef + ".";

    default:
      return `${authorStr} (${year}) ${citation.title}.`;
  }
}

/**
 * Format citation in MLA style
 */
function formatMLA(citation: {
  authors: string[];
  title: string;
  citationType: string;
  publisher?: string | null;
  year?: number | null;
  journalName?: string | null;
  volume?: string | null;
  issue?: string | null;
  pages?: string | null;
  url?: string | null;
}): string {
  const authorStr = formatAuthorsMLA(citation.authors);

  switch (citation.citationType) {
    case "book":
      return `${authorStr} *${citation.title}*. ${citation.publisher || "Publisher"}, ${citation.year || "n.d."}.`;

    case "journal":
    case "article":
      let ref = `${authorStr} "${citation.title}." *${citation.journalName}*`;
      if (citation.volume) ref += `, vol. ${citation.volume}`;
      if (citation.issue) ref += `, no. ${citation.issue}`;
      if (citation.year) ref += `, ${citation.year}`;
      if (citation.pages) ref += `, pp. ${citation.pages}`;
      return ref + ".";

    case "website":
      let webRef = `${authorStr} "${citation.title}."`;
      if (citation.url) webRef += ` ${citation.url}`;
      return webRef + ".";

    default:
      return `${authorStr} "${citation.title}."`;
  }
}

/**
 * Format authors for APA
 */
function formatAuthorsAPA(authors: string[]): string {
  if (authors.length === 0) return "Unknown Author";
  if (authors.length === 1) return authors[0];
  if (authors.length === 2) return `${authors[0]} & ${authors[1]}`;

  const lastAuthor = authors[authors.length - 1];
  const otherAuthors = authors.slice(0, -1).join(", ");
  return `${otherAuthors}, & ${lastAuthor}`;
}

/**
 * Format authors for Harvard
 */
function formatAuthorsHarvard(authors: string[]): string {
  if (authors.length === 0) return "Unknown Author";
  if (authors.length === 1) return authors[0];
  if (authors.length === 2) return `${authors[0]} and ${authors[1]}`;

  const lastAuthor = authors[authors.length - 1];
  const otherAuthors = authors.slice(0, -1).join(", ");
  return `${otherAuthors} and ${lastAuthor}`;
}

/**
 * Format authors for MLA
 */
function formatAuthorsMLA(authors: string[]): string {
  if (authors.length === 0) return "Unknown Author.";
  if (authors.length === 1) return `${authors[0]}.`;
  if (authors.length === 2) return `${authors[0]}, and ${authors[1]}.`;

  const lastAuthor = authors[authors.length - 1];
  const otherAuthors = authors.slice(0, -1).join(", ");
  return `${otherAuthors}, and ${lastAuthor}.`;
}

/**
 * Create a citation
 */
export async function createCitation(params: {
  userId: string;
  documentId?: string;
  citationType: string;
  title: string;
  authors: string[];
  year?: number;
  url?: string;
  publisher?: string;
  journalName?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  doi?: string;
  isbn?: string;
  edition?: string;
  websiteName?: string;
  publishDate?: Date;
  accessDate?: Date;
  isAiGenerated?: boolean;
  notes?: string;
  logger?: Logger;
}) {
  await assertNotReadOnly(params.logger);

  // Check feature flag
  const enabled = await isFeatureEnabled("citations_enabled", {
    userId: params.userId,
  });

  if (!enabled) {
    throw new Error("Citations feature is not available on your plan");
  }

  // Check limit
  const maxCitations = await getCitationLimits(params.userId);
  const count = await prisma.citation.count({
    where: { userId: params.userId },
  });

  if (count >= maxCitations) {
    throw new CitationLimitError(
      `You've reached your citation limit (${maxCitations}). Upgrade your plan for more citations.`
    );
  }

  // Generate formatted citations
  const citationData = {
    authors: params.authors,
    year: params.year,
    title: params.title,
    citationType: params.citationType,
    publisher: params.publisher,
    journalName: params.journalName,
    volume: params.volume,
    issue: params.issue,
    pages: params.pages,
    url: params.url,
    doi: params.doi,
    accessDate: params.accessDate,
  };

  const formattedApa = formatAPA(citationData);
  const formattedHarvard = formatHarvard(citationData);
  const formattedMla = formatMLA(citationData);

  const citation = await prisma.citation.create({
    data: {
      id: generateId(),
      userId: params.userId,
      documentId: params.documentId,
      citationType: params.citationType,
      citationStyle: "apa", // Default style
      title: params.title,
      authors: params.authors,
      year: params.year,
      url: params.url,
      accessDate: params.accessDate,
      publisher: params.publisher,
      isbn: params.isbn,
      edition: params.edition,
      journalName: params.journalName,
      volume: params.volume,
      issue: params.issue,
      pages: params.pages,
      doi: params.doi,
      websiteName: params.websiteName,
      publishDate: params.publishDate,
      formattedApa,
      formattedHarvard,
      formattedMla,
      isAiGenerated: params.isAiGenerated || false,
      verified: false,
      notes: params.notes,
    },
  });

  params.logger?.info("Citation created", {
    citationId: citation.id,
    citationType: params.citationType,
  });

  return citation;
}

/**
 * Get citation
 */
export async function getCitation(citationId: string, userId: string) {
  const citation = await prisma.citation.findFirst({
    where: {
      id: citationId,
      userId,
    },
  });

  if (!citation) {
    throw new Error("Citation not found or access denied");
  }

  return citation;
}

/**
 * List citations
 */
export async function listCitations(userId: string, documentId?: string) {
  return prisma.citation.findMany({
    where: {
      userId,
      ...(documentId && { documentId }),
    },
    orderBy: { createdAt: "desc" },
  });
}

/**
 * Update citation
 */
export async function updateCitation(params: {
  citationId: string;
  userId: string;
  title?: string;
  authors?: string[];
  year?: number;
  verified?: boolean;
  notes?: string;
  logger?: Logger;
}) {
  await assertNotReadOnly(params.logger);

  const citation = await getCitation(params.citationId, params.userId);

  const updateData: Record<string, unknown> = {};
  let needsReformat = false;

  if (params.title !== undefined) {
    updateData.title = params.title;
    needsReformat = true;
  }

  if (params.authors !== undefined) {
    updateData.authors = params.authors;
    needsReformat = true;
  }

  if (params.year !== undefined) {
    updateData.year = params.year;
    needsReformat = true;
  }

  if (params.verified !== undefined) {
    updateData.verified = params.verified;
  }

  if (params.notes !== undefined) {
    updateData.notes = params.notes;
  }

  // Regenerate formatted citations if data changed
  if (needsReformat) {
    const citationData = {
      ...citation,
      ...updateData,
    };

    updateData.formattedApa = formatAPA(citationData);
    updateData.formattedHarvard = formatHarvard(citationData);
    updateData.formattedMla = formatMLA(citationData);
  }

  const updated = await prisma.citation.update({
    where: { id: params.citationId },
    data: updateData,
  });

  params.logger?.info("Citation updated", { citationId: params.citationId });

  return updated;
}

/**
 * Delete citation
 */
export async function deleteCitation(citationId: string, userId: string, logger?: Logger) {
  await assertNotReadOnly(logger);

  await getCitation(citationId, userId);

  await prisma.citation.delete({
    where: { id: citationId },
  });

  logger?.info("Citation deleted", { citationId });
}

/**
 * Get formatted citation in specific style
 */
export function getFormattedCitation(
  citation: Pick<Citation, "formattedApa" | "formattedHarvard" | "formattedMla">,
  style: "apa" | "harvard" | "mla"
): string {
  switch (style) {
    case "apa":
      return (citation.formattedApa as string) || "";
    case "harvard":
      return (citation.formattedHarvard as string) || "";
    case "mla":
      return (citation.formattedMla as string) || "";
    default:
      return (citation.formattedApa as string) || "";
  }
}

/**
 * Export citations for a document
 */
export async function exportCitations(
  userId: string,
  documentId: string,
  style: "apa" | "harvard" | "mla" = "apa"
): Promise<string> {
  const citations = await listCitations(userId, documentId);

  const formatted = citations
    .map(citation => getFormattedCitation(citation, style))
    .filter(Boolean)
    .join("\n\n");

  return formatted;
}

/**
 * Get citation statistics
 */
export async function getCitationStats(userId: string) {
  const maxCitations = await getCitationLimits(userId);

  const count = await prisma.citation.count({
    where: { userId },
  });

  const verified = await prisma.citation.count({
    where: { userId, verified: true },
  });

  const aiGenerated = await prisma.citation.count({
    where: { userId, isAiGenerated: true },
  });

  return {
    totalCitations: count,
    maxCitations,
    verifiedCitations: verified,
    aiGeneratedCitations: aiGenerated,
    remainingCitations: Math.max(0, maxCitations - count),
  };
}
