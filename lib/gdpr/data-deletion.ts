/**
 * GDPR Article 17: Right to Erasure (Right to be Forgotten)
 * 
 * Allows users to request deletion of all their personal data.
 */

import { prisma } from "@/lib/prisma";
import { generateId } from "@/lib/id-utils";

export type DeletionStatus = "pending" | "processing" | "completed" | "failed";

/**
 * Request user data deletion
 */
export async function requestDataDeletion(
  userId: string,
  requestedBy: string,
  deletionType: "full" | "partial" = "full"
): Promise<string> {
  const requestId = generateId();

  await prisma.dataDeletionRequest.create({
    data: {
      id: requestId,
      userId,
      requestedBy,
      status: "pending",
      deletionType,
    },
  });

  return requestId;
}

/**
 * Process a data deletion request
 * This should be run asynchronously (e.g., via a background job)
 */
export async function processDataDeletion(requestId: string): Promise<void> {
  const request = await prisma.dataDeletionRequest.findUnique({
    where: { id: requestId },
  });

  if (!request) {
    throw new Error("Deletion request not found");
  }

  if (request.status !== "pending") {
    throw new Error(`Request already ${request.status}`);
  }

  // Update status to processing
  await prisma.dataDeletionRequest.update({
    where: { id: requestId },
    data: { status: "processing" },
  });

  const itemsDeleted: Record<string, number> = {};

  try {
    const userId = request.userId;

    // Delete in order of dependencies (child records first)
    
    // 1. Chat messages
    const chatMessages = await prisma.chatMessage.deleteMany({
      where: {
        ChatSession: {
          userId,
        },
      },
    });
    itemsDeleted.chatMessages = chatMessages.count;

    // 2. Chat sessions
    const chatSessions = await prisma.chatSession.deleteMany({
      where: { userId },
    });
    itemsDeleted.chatSessions = chatSessions.count;

    // 3. Folders
    const folders = await prisma.folder.deleteMany({
      where: { userId },
    });
    itemsDeleted.folders = folders.count;

    // 4. Usage logs
    const usageLogs = await prisma.usageLog.deleteMany({
      where: { userId },
    });
    itemsDeleted.usageLogs = usageLogs.count;

    // 5. Writing samples
    const writingSamples = await prisma.writingSample.deleteMany({
      where: { userId },
    });
    itemsDeleted.writingSamples = writingSamples.count;

    // 6. AI Writing Profile
    const aiWritingProfile = await prisma.aIWritingProfile.deleteMany({
      where: { userId },
    });
    itemsDeleted.aiWritingProfile = aiWritingProfile.count;

    // 7. User Profile
    const userProfile = await prisma.userProfile.deleteMany({
      where: { userId },
    });
    itemsDeleted.userProfile = userProfile.count;

    // 8. Profile
    const profile = await prisma.profile.deleteMany({
      where: { userId },
    });
    itemsDeleted.profile = profile.count;

    // 9. Plagiarism reports
    const plagiarismReports = await prisma.plagiarismReport.deleteMany({
      where: { userId },
    });
    itemsDeleted.plagiarismReports = plagiarismReports.count;

    // 10. Admin audit logs (keep for compliance, but anonymize)
    const auditLogs = await prisma.adminAuditLog.updateMany({
      where: { adminId: userId },
      data: {
        summary: "[DELETED USER]",
        metadata: { deleted: true },
      },
    });
    itemsDeleted.auditLogsAnonymized = auditLogs.count;

    // 11. Subscription
    const subscription = await prisma.subscription.deleteMany({
      where: { userId },
    });
    itemsDeleted.subscription = subscription.count;

    // 12. Sessions
    const sessions = await prisma.session.deleteMany({
      where: { userId },
    });
    itemsDeleted.sessions = sessions.count;

    // 13. Accounts
    const accounts = await prisma.account.deleteMany({
      where: { userId },
    });
    itemsDeleted.accounts = accounts.count;

    // 14. Finally, delete the user
    await prisma.user.delete({
      where: { id: userId },
    });
    itemsDeleted.user = 1;

    // Mark request as completed
    await prisma.dataDeletionRequest.update({
      where: { id: requestId },
      data: {
        status: "completed",
        completedAt: new Date(),
        itemsDeleted,
      },
    });

  } catch (error) {
    // Mark request as failed
    await prisma.dataDeletionRequest.update({
      where: { id: requestId },
      data: {
        status: "failed",
        errorMessage: error instanceof Error ? error.message : String(error),
      },
    });

    throw error;
  }
}

/**
 * Get deletion request status
 */
export async function getDeletionRequestStatus(requestId: string): Promise<{
  status: DeletionStatus;
  requestedAt: Date;
  completedAt: Date | null;
  errorMessage: string | null;
  itemsDeleted: Record<string, number> | null;
}> {
  const request = await prisma.dataDeletionRequest.findUnique({
    where: { id: requestId },
  });

  if (!request) {
    throw new Error("Deletion request not found");
  }

  return {
    status: request.status as DeletionStatus,
    requestedAt: request.requestedAt,
    completedAt: request.completedAt,
    errorMessage: request.errorMessage,
    itemsDeleted: request.itemsDeleted as Record<string, number> | null,
  };
}

/**
 * Get all deletion requests for a user (admin only)
 */
export async function getUserDeletionRequests(userId: string) {
  return prisma.dataDeletionRequest.findMany({
    where: { userId },
    orderBy: { requestedAt: "desc" },
  });
}

/**
 * Anonymize user data instead of full deletion
 * (Alternative for compliance with data retention requirements)
 */
export async function anonymizeUserData(userId: string): Promise<void> {
  const anonymousEmail = `deleted_${userId}@anonymized.local`;
  const anonymousName = "[DELETED USER]";

  await prisma.user.update({
    where: { id: userId },
    data: {
      email: anonymousEmail,
      name: anonymousName,
      image: null,
      emailVerified: null,
      status: "deleted",
    },
  });

  // Anonymize profiles
  await prisma.profile.updateMany({
    where: { userId },
    data: {
      firstName: null,
      lastName: null,
      bio: null,
    },
  });

  await prisma.userProfile.updateMany({
    where: { userId },
    data: {
      townCity: null,
      region: null,
      institution: null,
    },
  });
}
