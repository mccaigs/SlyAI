import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { Logger } from "@/lib/observability/logger";
import { generateId } from "@/lib/id-utils";

/**
 * GDPR Right to Erasure - Delete User Account
 * 
 * DELETE /api/account
 * 
 * Permanently deletes the authenticated user's account and all associated data.
 * This action is irreversible.
 * 
 * Deletes:
 * - User account
 * - All chat sessions and messages
 * - All documents and versions
 * - All files
 * - All citations
 * - All audio recordings
 * - All usage logs
 * - Subscription data
 * - Group memberships (owned groups are deleted)
 * - All sessions (user is logged out)
 * 
 * Cascade deletes are handled by Prisma schema relationships.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function DELETE(_req: Request) {
    const requestId = generateId();
    const logger = new Logger({
        requestId,
        route: "account-delete",
        method: "DELETE",
    });

    try {
        const session = await auth();
        if (!session?.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const user = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { 
                id: true,
                email: true,
                name: true,
            },
        });

        if (!user) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }

        const userId = user.id;

        logger.info("Starting account deletion", { userId, email: user.email });

        // Create deletion request record for audit trail
        const deletionRequest = await prisma.dataDeletionRequest.create({
            data: {
                id: generateId(),
                userId,
                requestedBy: userId,
                status: "processing",
                deletionType: "full",
            },
        });

        try {
            // Count items before deletion for logging
            const [
                chatSessionCount,
                documentCount,
                fileCount,
                citationCount,
                audioCount,
                usageLogCount,
            ] = await Promise.all([
                prisma.chatSession.count({ where: { userId } }),
                prisma.document.count({ where: { userId } }),
                prisma.userFile.count({ where: { userId } }),
                prisma.citation.count({ where: { userId } }),
                prisma.audioRecording.count({ where: { userId } }),
                prisma.usageLog.count({ where: { userId } }),
            ]);

            // Delete all user data
            // The schema has cascade deletes configured, so deleting the user
            // will automatically delete related records
            await prisma.user.delete({
                where: { id: userId },
            });

            // Update deletion request status
            await prisma.dataDeletionRequest.update({
                where: { id: deletionRequest.id },
                data: {
                    status: "completed",
                    completedAt: new Date(),
                    itemsDeleted: {
                        chatSessions: chatSessionCount,
                        documents: documentCount,
                        files: fileCount,
                        citations: citationCount,
                        audioRecordings: audioCount,
                        usageLogs: usageLogCount,
                    },
                },
            });

            // Log the deletion action (before user is deleted)
            await prisma.requestLog.create({
                data: {
                    id: generateId(),
                    correlationId: requestId,
                    userId: null, // User no longer exists
                    endpoint: "/api/account",
                    method: "DELETE",
                    statusCode: 200,
                    metadata: {
                        action: "gdpr_account_deletion",
                        deletedUserId: userId,
                        deletedEmail: user.email,
                        itemsDeleted: {
                            chatSessions: chatSessionCount,
                            documents: documentCount,
                            files: fileCount,
                            citations: citationCount,
                            audioRecordings: audioCount,
                            usageLogs: usageLogCount,
                        },
                    },
                },
            });

            logger.info("Account deletion completed", {
                userId,
                email: user.email,
                itemsDeleted: {
                    chatSessions: chatSessionCount,
                    documents: documentCount,
                    files: fileCount,
                },
            });

            return NextResponse.json({
                success: true,
                message: "Account and all associated data have been permanently deleted",
                deletedAt: new Date().toISOString(),
                itemsDeleted: {
                    chatSessions: chatSessionCount,
                    documents: documentCount,
                    files: fileCount,
                    citations: citationCount,
                    audioRecordings: audioCount,
                    usageLogs: usageLogCount,
                },
            });
        } catch (deleteError) {
            // Update deletion request to failed status
            await prisma.dataDeletionRequest.update({
                where: { id: deletionRequest.id },
                data: {
                    status: "failed",
                    errorMessage: deleteError instanceof Error ? deleteError.message : "Unknown error",
                },
            });

            throw deleteError;
        }
    } catch (error) {
        logger.error("Account deletion failed", error instanceof Error ? error : undefined);

        return NextResponse.json(
            { 
                error: "Failed to delete account",
                message: error instanceof Error ? error.message : "Unknown error"
            },
            { status: 500 }
        );
    }
}
