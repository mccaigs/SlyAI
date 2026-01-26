import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { Logger } from "@/lib/observability/logger";
import { generateId } from "@/lib/id-utils";

/**
 * Notes API - List and Create
 * 
 * GET  /api/notes - List user's notes
 * POST /api/notes - Create new note
 */

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function GET(_req: Request) {
    const requestId = generateId();
    const logger = new Logger({
        requestId,
        route: "notes-list",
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

        logger.info("Fetching notes list", { userId: user.id });

        const notes = await prisma.document.findMany({
            where: {
                userId: user.id,
                groupId: null, // Only personal notes, not group documents
            },
            select: {
                id: true,
                title: true,
                updatedAt: true,
                lastEditedAt: true,
                wordCount: true,
                characterCount: true,
                createdAt: true,
            },
            orderBy: {
                updatedAt: "desc",
            },
        });

        logger.info("Notes list fetched", { userId: user.id, count: notes.length });

        return NextResponse.json({
            notes,
            total: notes.length,
        });
    } catch (error) {
        logger.error("Failed to fetch notes list", error instanceof Error ? error : undefined);

        return NextResponse.json(
            { error: "Failed to fetch notes" },
            { status: 500 }
        );
    }
}

export async function POST(req: Request) {
    const requestId = generateId();
    const logger = new Logger({
        requestId,
        route: "notes-create",
        method: "POST",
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

        const body = await req.json();

        // Validate input
        if (!body.title || typeof body.title !== "string") {
            return NextResponse.json(
                { error: "Title is required and must be a string" },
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

        logger.info("Creating new note", { userId: user.id, title: body.title });

        // Create empty note with TipTap JSON format
        const emptyContent = {
            type: "doc",
            content: [
                {
                    type: "paragraph",
                    content: [],
                },
            ],
        };

        const note = await prisma.document.create({
            data: {
                id: generateId(),
                userId: user.id,
                title: body.title.trim(),
                content: JSON.stringify(emptyContent),
                contentFormat: "json",
                wordCount: 0,
                characterCount: 0,
                version: 1,
                aiGenerated: false,
                isPublic: false,
                lastEditedAt: new Date(),
            },
            select: {
                id: true,
                title: true,
                content: true,
                contentFormat: true,
                updatedAt: true,
                createdAt: true,
                wordCount: true,
                characterCount: true,
            },
        });

        logger.info("Note created", { userId: user.id, noteId: note.id });

        return NextResponse.json(note, { status: 201 });
    } catch (error) {
        logger.error("Failed to create note", error instanceof Error ? error : undefined);

        return NextResponse.json(
            { error: "Failed to create note" },
            { status: 500 }
        );
    }
}
