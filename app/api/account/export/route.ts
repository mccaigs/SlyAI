import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { Logger } from "@/lib/observability/logger";
import { generateId } from "@/lib/id-utils";

/**
 * GDPR Right of Access - Export User Data
 * 
 * GET /api/account/export
 * 
 * Returns all personal data associated with the authenticated user
 * in machine-readable JSON format.
 * 
 * Includes:
 * - User profile
 * - Chat sessions and messages
 * - Documents and versions
 * - Files metadata
 * - Citations
 * - Audio recordings
 * - Usage logs
 * - Subscriptions
 * - Group memberships
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function GET(_req: Request) {
    const requestId = generateId();
    const logger = new Logger({
        requestId,
        route: "account-export",
        method: "GET",
    });

    try {
        const session = await auth();
        if (!session?.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const user = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { id: true },
        });

        if (!user) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }

        const userId = user.id;

        logger.info("Starting data export", { userId });

        // Collect all user data
        const [
            userProfile,
            userProfileData,
            aiWritingProfile,
            chatSessions,
            chatMessages,
            folders,
            documents,
            documentVersions,
            documentCollaborations,
            files,
            citations,
            audioRecordings,
            groups,
            groupMemberships,
            subscription,
            usageLogs,
            writingSamples,
        ] = await Promise.all([
            // User account
            prisma.user.findUnique({
                where: { id: userId },
                select: {
                    id: true,
                    email: true,
                    name: true,
                    image: true,
                    createdAt: true,
                    updatedAt: true,
                    emailVerified: true,
                    onboardingCompleted: true,
                    brand: true,
                    role: true,
                    status: true,
                },
            }),

            // User profile (onboarding data)
            prisma.userProfile.findUnique({
                where: { userId },
            }),

            // AI writing profile
            prisma.aIWritingProfile.findUnique({
                where: { userId },
            }),

            // Chat sessions
            prisma.chatSession.findMany({
                where: { userId },
                select: {
                    id: true,
                    title: true,
                    createdAt: true,
                    updatedAt: true,
                    folderId: true,
                },
            }),

            // Chat messages
            prisma.chatMessage.findMany({
                where: {
                    ChatSession: {
                        userId,
                    },
                },
                select: {
                    id: true,
                    content: true,
                    role: true,
                    sessionId: true,
                    createdAt: true,
                },
            }),

            // Folders
            prisma.folder.findMany({
                where: { userId },
                select: {
                    id: true,
                    name: true,
                    createdAt: true,
                    updatedAt: true,
                },
            }),

            // Documents
            prisma.document.findMany({
                where: { userId },
                select: {
                    id: true,
                    title: true,
                    content: true,
                    contentFormat: true,
                    wordCount: true,
                    characterCount: true,
                    version: true,
                    aiGenerated: true,
                    lastAiEditAt: true,
                    isPublic: true,
                    shareToken: true,
                    createdAt: true,
                    updatedAt: true,
                    lastEditedAt: true,
                    groupId: true,
                },
            }),

            // Document versions
            prisma.documentVersion.findMany({
                where: {
                    document: {
                        userId,
                    },
                },
                select: {
                    id: true,
                    documentId: true,
                    version: true,
                    content: true,
                    contentFormat: true,
                    changedBy: true,
                    changeType: true,
                    changeSummary: true,
                    createdAt: true,
                },
            }),

            // Document collaborations
            prisma.documentCollaborator.findMany({
                where: { userId },
                select: {
                    id: true,
                    documentId: true,
                    role: true,
                    invitedBy: true,
                    createdAt: true,
                },
            }),

            // Files
            prisma.userFile.findMany({
                where: { userId },
                select: {
                    id: true,
                    filename: true,
                    originalName: true,
                    mimeType: true,
                    fileSize: true,
                    storageKey: true,
                    isProcessed: true,
                    extractedText: true,
                    processingError: true,
                    usedInDocuments: true,
                    usedInChats: true,
                    uploadedAt: true,
                    lastAccessedAt: true,
                    groupId: true,
                },
            }),

            // Citations
            prisma.citation.findMany({
                where: { userId },
                select: {
                    id: true,
                    documentId: true,
                    citationType: true,
                    citationStyle: true,
                    title: true,
                    authors: true,
                    year: true,
                    url: true,
                    accessDate: true,
                    publisher: true,
                    isbn: true,
                    edition: true,
                    journalName: true,
                    volume: true,
                    issue: true,
                    pages: true,
                    doi: true,
                    websiteName: true,
                    publishDate: true,
                    formattedApa: true,
                    formattedHarvard: true,
                    formattedMla: true,
                    isAiGenerated: true,
                    verified: true,
                    notes: true,
                    createdAt: true,
                    updatedAt: true,
                },
            }),

            // Audio recordings
            prisma.audioRecording.findMany({
                where: { userId },
                select: {
                    id: true,
                    filename: true,
                    storageKey: true,
                    mimeType: true,
                    fileSize: true,
                    duration: true,
                    transcription: true,
                    transcriptionStatus: true,
                    transcriptionError: true,
                    providerId: true,
                    modelId: true,
                    insertedIntoDocument: true,
                    recordedAt: true,
                    transcribedAt: true,
                },
            }),

            // Owned groups
            prisma.group.findMany({
                where: { ownerId: userId },
                select: {
                    id: true,
                    name: true,
                    description: true,
                    isPublic: true,
                    inviteCode: true,
                    maxMembers: true,
                    createdAt: true,
                    updatedAt: true,
                },
            }),

            // Group memberships
            prisma.groupMember.findMany({
                where: { userId },
                select: {
                    id: true,
                    groupId: true,
                    role: true,
                    invitedBy: true,
                    joinedAt: true,
                },
            }),

            // Subscription
            prisma.subscription.findUnique({
                where: { userId },
                select: {
                    id: true,
                    plan: true,
                    status: true,
                    stripeCustomerId: true,
                    stripeSubscriptionId: true,
                    stripePriceId: true,
                    currentPeriodStart: true,
                    currentPeriodEnd: true,
                    cancelAtPeriodEnd: true,
                    searchCreditsUsed: true,
                    searchCreditsLimit: true,
                    lastCreditReset: true,
                    createdAt: true,
                    updatedAt: true,
                },
            }),

            // Usage logs (last 1000 entries to avoid excessive data)
            prisma.usageLog.findMany({
                where: { userId },
                take: 1000,
                orderBy: { createdAt: "desc" },
                select: {
                    id: true,
                    sessionId: true,
                    planId: true,
                    aiModelId: true,
                    type: true,
                    modelId: true,
                    inputTokens: true,
                    outputTokens: true,
                    costCents: true,
                    costUsd: true,
                    createdAt: true,
                },
            }),

            // Writing samples
            prisma.writingSample.findMany({
                where: { userId },
                select: {
                    id: true,
                    fileName: true,
                    fileType: true,
                    fileSize: true,
                    fileUrl: true,
                    content: true,
                    wordCount: true,
                    uploadedAt: true,
                },
            }),
        ]);

        // Build export data structure
        const exportData = {
            exportedAt: new Date().toISOString(),
            requestId,
            user: userProfile,
            profile: userProfileData,
            aiWritingProfile,
            chats: {
                sessions: chatSessions,
                messages: chatMessages,
                folders,
            },
            documents: {
                documents,
                versions: documentVersions,
                collaborations: documentCollaborations,
            },
            files,
            citations,
            audio: audioRecordings,
            groups: {
                owned: groups,
                memberships: groupMemberships,
            },
            subscription,
            usage: {
                logs: usageLogs,
                totalLogs: usageLogs.length,
                note: usageLogs.length === 1000 ? "Limited to most recent 1000 entries" : "All entries included",
            },
            writingSamples,
        };

        // Log the export action
        await prisma.requestLog.create({
            data: {
                id: generateId(),
                correlationId: requestId,
                userId,
                endpoint: "/api/account/export",
                method: "GET",
                statusCode: 200,
                metadata: {
                    action: "gdpr_data_export",
                    itemCounts: {
                        chatSessions: chatSessions.length,
                        chatMessages: chatMessages.length,
                        documents: documents.length,
                        files: files.length,
                        citations: citations.length,
                        audioRecordings: audioRecordings.length,
                        usageLogs: usageLogs.length,
                    },
                },
            },
        });

        logger.info("Data export completed", {
            userId,
            itemCounts: {
                chatSessions: chatSessions.length,
                chatMessages: chatMessages.length,
                documents: documents.length,
                files: files.length,
            },
        });

        return NextResponse.json(exportData, {
            headers: {
                "Content-Type": "application/json",
                "Content-Disposition": `attachment; filename="studentlyai-data-export-${userId}-${Date.now()}.json"`,
            },
        });
    } catch (error) {
        logger.error("Data export failed", error instanceof Error ? error : undefined);

        return NextResponse.json(
            { error: "Failed to export data" },
            { status: 500 }
        );
    }
}
