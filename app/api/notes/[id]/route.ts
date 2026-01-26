import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { Logger } from "@/lib/observability/logger";
import { generateId } from "@/lib/id-utils";

/**
 * Notes API - Individual Note Operations
 * 
 * GET    /api/notes/[id] - Fetch note
 * PATCH  /api/notes/[id] - Update note (auto-save)
 * DELETE /api/notes/[id] - Delete note
 */

interface RouteContext {
    params: Promise<{ id: string }>;
}

export async function GET(req: Request, context: RouteContext) {
    const requestId = generateId();
    const logger = new Logger({
        requestId,
        route: "notes-get",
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

        const { id } = await context.params;

        logger.info("Fetching note", { userId: user.id, noteId: id });

        const note = await prisma.document.findUnique({
            where: { id },
            select: {
                id: true,
                userId: true,
                title: true,
                content: true,
                contentFormat: true,
                wordCount: true,
                characterCount: true,
                version: true,
                createdAt: true,
                updatedAt: true,
                lastEditedAt: true,
            },
        });

        if (!note) {
            logger.warn("Note not found", { userId: user.id, noteId: id });
            return NextResponse.json({ error: "Note not found" }, { status: 404 });
        }

        // SECURITY: Enforce ownership
        if (note.userId !== user.id) {
            logger.warn("Unauthorized note access attempt", {
                userId: user.id,
                noteId: id,
                ownerId: note.userId,
            });
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        logger.info("Note fetched", { userId: user.id, noteId: id });

        return NextResponse.json(note);
    } catch (error) {
        logger.error("Failed to fetch note", error instanceof Error ? error : undefined);

        return NextResponse.json(
            { error: "Failed to fetch note" },
            { status: 500 }
        );
    }
}

export async function PATCH(req: Request, context: RouteContext) {
    const requestId = generateId();
    const startTime = Date.now();
    const logger = new Logger({
        requestId,
        route: "notes-update",
        method: "PATCH",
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

        const { id } = await context.params;
        const body = await req.json();

        logger.info("Updating note", { userId: user.id, noteId: id });

        // Fetch existing note
        const existingNote = await prisma.document.findUnique({
            where: { id },
            select: {
                id: true,
                userId: true,
                version: true,
                content: true,
            },
        });

        if (!existingNote) {
            logger.warn("Note not found for update", { userId: user.id, noteId: id });
            return NextResponse.json({ error: "Note not found" }, { status: 404 });
        }

        // SECURITY: Enforce ownership
        if (existingNote.userId !== user.id) {
            logger.warn("Unauthorized note update attempt", {
                userId: user.id,
                noteId: id,
                ownerId: existingNote.userId,
            });
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        // Validate input
        const updates: {
            title?: string;
            content?: string;
            wordCount?: number;
            characterCount?: number;
            lastEditedAt: Date;
        } = {
            lastEditedAt: new Date(),
        };

        if (body.title !== undefined) {
            if (typeof body.title !== "string") {
                return NextResponse.json(
                    { error: "Title must be a string" },
                    { status: 400 }
                );
            }
            if (body.title.trim().length === 0) {
                return NextResponse.json(
                    { error: "Title cannot be empty" },
                    { status: 400 }
                );
            }
            if (body.title.length > 500) {
                return NextResponse.json(
                    { error: "Title must be 500 characters or less" },
                    { status: 400 }
                );
            }
            updates.title = body.title.trim();
        }

        if (body.content !== undefined) {
            if (typeof body.content !== "string") {
                return NextResponse.json(
                    { error: "Content must be a string" },
                    { status: 400 }
                );
            }

            // Validate JSON format
            try {
                JSON.parse(body.content);
            } catch {
                return NextResponse.json(
                    { error: "Content must be valid JSON" },
                    { status: 400 }
                );
            }

            // Limit content size (10MB)
            if (body.content.length > 10 * 1024 * 1024) {
                return NextResponse.json(
                    { error: "Content too large (max 10MB)" },
                    { status: 400 }
                );
            }

            updates.content = body.content;
        }

        if (body.wordCount !== undefined) {
            if (typeof body.wordCount !== "number" || body.wordCount < 0) {
                return NextResponse.json(
                    { error: "Word count must be a non-negative number" },
                    { status: 400 }
                );
            }
            updates.wordCount = body.wordCount;
        }

        if (body.characterCount !== undefined) {
            if (typeof body.characterCount !== "number" || body.characterCount < 0) {
                return NextResponse.json(
                    { error: "Character count must be a non-negative number" },
                    { status: 400 }
                );
            }
            updates.characterCount = body.characterCount;
        }

        // Update note and create version if content changed
        const shouldCreateVersion = updates.content !== undefined && updates.content !== existingNote.content;

        const updatedNote = await prisma.$transaction(async (tx) => {
            // Update the document
            const updated = await tx.document.update({
                where: { id },
                data: {
                    ...updates,
                    version: shouldCreateVersion ? existingNote.version + 1 : undefined,
                },
                select: {
                    id: true,
                    title: true,
                    content: true,
                    contentFormat: true,
                    wordCount: true,
                    characterCount: true,
                    version: true,
                    updatedAt: true,
                    lastEditedAt: true,
                },
            });

            // Create version history if content changed
            if (shouldCreateVersion && updates.content) {
                await tx.documentVersion.create({
                    data: {
                        id: generateId(),
                        documentId: id,
                        version: updated.version,
                        content: updates.content,
                        contentFormat: "json",
                        changedBy: user.id,
                        changeType: "edit",
                        changeSummary: "Auto-save",
                    },
                });
            }

            return updated;
        });

        const latency = Date.now() - startTime;
        logger.info("Note updated", {
            userId: user.id,
            noteId: id,
            latencyMs: latency,
            versionCreated: shouldCreateVersion,
        });

        return NextResponse.json({
            ...updatedNote,
            latency,
        });
    } catch (error) {
        const latency = Date.now() - startTime;
        logger.error("Failed to update note", error instanceof Error ? error : undefined, {
            latencyMs: latency,
        });

        return NextResponse.json(
            { error: "Failed to update note" },
            { status: 500 }
        );
    }
}

export async function DELETE(req: Request, context: RouteContext) {
    const requestId = generateId();
    const logger = new Logger({
        requestId,
        route: "notes-delete",
        method: "DELETE",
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

        const { id } = await context.params;

        logger.info("Deleting note", { userId: user.id, noteId: id });

        const note = await prisma.document.findUnique({
            where: { id },
            select: {
                id: true,
                userId: true,
                title: true,
            },
        });

        if (!note) {
            logger.warn("Note not found for deletion", { userId: user.id, noteId: id });
            return NextResponse.json({ error: "Note not found" }, { status: 404 });
        }

        // SECURITY: Enforce ownership
        if (note.userId !== user.id) {
            logger.warn("Unauthorized note deletion attempt", {
                userId: user.id,
                noteId: id,
                ownerId: note.userId,
            });
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        // Delete note (cascade deletes versions)
        await prisma.document.delete({
            where: { id },
        });

        logger.info("Note deleted", { userId: user.id, noteId: id, title: note.title });

        return NextResponse.json({
            success: true,
            message: "Note deleted successfully",
        });
    } catch (error) {
        logger.error("Failed to delete note", error instanceof Error ? error : undefined);

        return NextResponse.json(
            { error: "Failed to delete note" },
            { status: 500 }
        );
    }
}
