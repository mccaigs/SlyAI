/**
 * Document Service - Rich Text Editor Backend
 * 
 * Google Docs-style document management with:
 * - Autosave
 * - Version history
 * - AI integration
 * - Plan-aware limits
 * - Collaboration support
 */

import { prisma } from "@/lib/prisma";
import { generateId } from "@/lib/id-utils";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { assertNotReadOnly } from "@/lib/emergency";
import { Logger } from "@/lib/observability/logger";

export class DocumentLimitError extends Error {
  constructor(message: string, public readonly limitType: string) {
    super(message);
    this.name = "DocumentLimitError";
  }
}

/**
 * Get plan limits for documents
 */
async function getDocumentLimits(userId: string) {
  const subscription = await prisma.subscription.findUnique({
    where: { userId },
    select: { plan: true },
  });

  const plan = await prisma.plan.findUnique({
    where: { slug: subscription?.plan || "free" },
    include: { planLimits: true },
  });

  return plan?.planLimits || {
    maxDocuments: 10,
    maxDocumentSize: 50000,
    maxVersionsPerDoc: 10,
    maxCollaborators: 3,
  };
}

/**
 * Check if user can create more documents
 */
async function checkDocumentLimit(userId: string): Promise<void> {
  const limits = await getDocumentLimits(userId);

  const count = await prisma.document.count({
    where: { userId },
  });

  if (count >= limits.maxDocuments) {
    throw new DocumentLimitError(
      `You've reached your document limit (${limits.maxDocuments}). Upgrade your plan for more documents.`,
      "max_documents"
    );
  }
}

/**
 * Check if document size is within limits
 */
async function checkDocumentSize(userId: string, content: string): Promise<void> {
  const limits = await getDocumentLimits(userId);

  if (content.length > limits.maxDocumentSize) {
    throw new DocumentLimitError(
      `Document exceeds size limit (${limits.maxDocumentSize} characters). Upgrade your plan for larger documents.`,
      "max_size"
    );
  }
}

/**
 * Create a new document
 */
export async function createDocument(params: {
  userId: string;
  title: string;
  content?: string;
  contentFormat?: "json" | "html";
  groupId?: string;
  logger?: Logger;
}) {
  await assertNotReadOnly(params.logger);

  // Check feature flag
  const enabled = await isFeatureEnabled("documents_enabled", {
    userId: params.userId,
  });

  if (!enabled) {
    throw new Error("Document feature is not available on your plan");
  }

  // Check limits
  await checkDocumentLimit(params.userId);

  const content = params.content || "";
  await checkDocumentSize(params.userId, content);

  const document = await prisma.document.create({
    data: {
      id: generateId(),
      userId: params.userId,
      groupId: params.groupId,
      title: params.title,
      content,
      contentFormat: params.contentFormat || "json",
      wordCount: countWords(content),
      characterCount: content.length,
    },
  });

  params.logger?.info("Document created", {
    documentId: document.id,
    title: params.title,
  });

  return document;
}

/**
 * Update document content (autosave)
 */
export async function updateDocument(params: {
  documentId: string;
  userId: string;
  content?: string;
  title?: string;
  createVersion?: boolean;
  changeType?: string;
  logger?: Logger;
}) {
  await assertNotReadOnly(params.logger);

  // Verify ownership or collaboration access
  const document = await prisma.document.findFirst({
    where: {
      id: params.documentId,
      OR: [
        { userId: params.userId },
        {
          collaborators: {
            some: {
              userId: params.userId,
              role: { in: ["owner", "editor"] },
            },
          },
        },
      ],
    },
  });

  if (!document) {
    throw new Error("Document not found or access denied");
  }

  // Check size if content is being updated
  if (params.content) {
    await checkDocumentSize(params.userId, params.content);
  }

  const updateData: Record<string, unknown> = {
    updatedAt: new Date(),
    lastEditedAt: new Date(),
  };

  if (params.title !== undefined) {
    updateData.title = params.title;
  }

  if (params.content !== undefined) {
    updateData.content = params.content;
    updateData.wordCount = countWords(params.content);
    updateData.characterCount = params.content.length;
    updateData.version = document.version + 1;
  }

  // Create version if requested
  if (params.createVersion && params.content) {
    const limits = await getDocumentLimits(params.userId);

    // Check version limit
    const versionCount = await prisma.documentVersion.count({
      where: { documentId: params.documentId },
    });

    if (versionCount >= limits.maxVersionsPerDoc) {
      // Delete oldest version
      const oldestVersion = await prisma.documentVersion.findFirst({
        where: { documentId: params.documentId },
        orderBy: { createdAt: "asc" },
      });

      if (oldestVersion) {
        await prisma.documentVersion.delete({
          where: { id: oldestVersion.id },
        });
      }
    }

    await prisma.documentVersion.create({
      data: {
        id: generateId(),
        documentId: params.documentId,
        version: document.version + 1,
        content: params.content,
        contentFormat: document.contentFormat,
        changedBy: params.userId,
        changeType: params.changeType || "edit",
      },
    });
  }

  const updated = await prisma.document.update({
    where: { id: params.documentId },
    data: updateData,
  });

  params.logger?.info("Document updated", {
    documentId: params.documentId,
    createVersion: params.createVersion,
  });

  return updated;
}

/**
 * Get document with version history
 */
export async function getDocument(documentId: string, userId: string) {
  const document = await prisma.document.findFirst({
    where: {
      id: documentId,
      OR: [
        { userId },
        {
          collaborators: {
            some: { userId },
          },
        },
        { isPublic: true },
      ],
    },
    include: {
      versions: {
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      collaborators: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      },
    },
  });

  if (!document) {
    throw new Error("Document not found or access denied");
  }

  return document;
}

/**
 * List user's documents
 */
export async function listDocuments(userId: string, groupId?: string) {
  return prisma.document.findMany({
    where: {
      OR: [
        { userId },
        {
          collaborators: {
            some: { userId },
          },
        },
      ],
      ...(groupId && { groupId }),
    },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      wordCount: true,
      characterCount: true,
      aiGenerated: true,
      createdAt: true,
      updatedAt: true,
      lastEditedAt: true,
    },
  });
}

/**
 * Delete document
 */
export async function deleteDocument(documentId: string, userId: string, logger?: Logger) {
  await assertNotReadOnly(logger);

  const document = await prisma.document.findFirst({
    where: {
      id: documentId,
      userId, // Only owner can delete
    },
  });

  if (!document) {
    throw new Error("Document not found or access denied");
  }

  await prisma.document.delete({
    where: { id: documentId },
  });

  logger?.info("Document deleted", { documentId });
}

/**
 * Add collaborator to document
 */
export async function addCollaborator(params: {
  documentId: string;
  ownerId: string;
  collaboratorEmail: string;
  role: "editor" | "viewer";
  logger?: Logger;
}) {
  await assertNotReadOnly(params.logger);

  // Verify ownership
  const document = await prisma.document.findFirst({
    where: {
      id: params.documentId,
      userId: params.ownerId,
    },
  });

  if (!document) {
    throw new Error("Document not found or access denied");
  }

  // Find user by email
  const collaborator = await prisma.user.findUnique({
    where: { email: params.collaboratorEmail },
  });

  if (!collaborator) {
    throw new Error("User not found");
  }

  // Check collaborator limit
  const limits = await getDocumentLimits(params.ownerId);
  const collaboratorCount = await prisma.documentCollaborator.count({
    where: { documentId: params.documentId },
  });

  if (collaboratorCount >= limits.maxCollaborators) {
    throw new DocumentLimitError(
      `Maximum collaborators reached (${limits.maxCollaborators})`,
      "max_collaborators"
    );
  }

  const collab = await prisma.documentCollaborator.create({
    data: {
      id: generateId(),
      documentId: params.documentId,
      userId: collaborator.id,
      role: params.role,
      invitedBy: params.ownerId,
    },
  });

  params.logger?.info("Collaborator added", {
    documentId: params.documentId,
    collaboratorId: collaborator.id,
    role: params.role,
  });

  return collab;
}

/**
 * Mark document as AI-edited
 */
export async function markAiEdited(documentId: string) {
  return prisma.document.update({
    where: { id: documentId },
    data: {
      aiGenerated: true,
      lastAiEditAt: new Date(),
    },
  });
}

/**
 * Helper: Count words in text
 */
function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(word => word.length > 0).length;
}

/**
 * Get document statistics for user
 */
export async function getDocumentStats(userId: string) {
  const limits = await getDocumentLimits(userId);

  const count = await prisma.document.count({
    where: { userId },
  });

  const totalWords = await prisma.document.aggregate({
    where: { userId },
    _sum: { wordCount: true },
  });

  return {
    documentCount: count,
    maxDocuments: limits.maxDocuments,
    totalWords: totalWords._sum.wordCount || 0,
    remainingDocuments: Math.max(0, limits.maxDocuments - count),
  };
}
