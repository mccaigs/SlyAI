import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { stripe } from "@/lib/stripe";
import { generateId } from "@/lib/id-utils";

async function isAdmin(email: string): Promise<boolean> {
    const user = await prisma.user.findUnique({
        where: { email },
        select: { role: true },
    });
    return user?.role?.toUpperCase() === "ADMIN" || user?.role?.toUpperCase() === "SUPERADMIN";
}

async function logAdminAction(
    adminId: string,
    action: string,
    targetType: string,
    targetId: string,
    summary: string,
    metadata?: object
) {
    await prisma.adminAuditLog.create({
        data: {
            id: generateId(), // WORKAROUND: Remove after Prisma regeneration
            adminId,
            action,
            targetType,
            targetId,
            summary,
            metadata: metadata ? JSON.parse(JSON.stringify(metadata)) : undefined,
        },
    });
}

// Suspend a user
export async function POST(req: Request) {
    try {
        const session = await auth();
        if (!session?.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const isAdminUser = await isAdmin(session.user.email);
        if (!isAdminUser) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        const { userId, action } = await req.json();

        if (!userId || !action) {
            return NextResponse.json({ error: "userId and action required" }, { status: 400 });
        }

        const targetUser = await prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, email: true, status: true },
        });

        if (!targetUser) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }

        const admin = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { id: true },
        });

        if (!admin) {
            return NextResponse.json({ error: "Admin user not found" }, { status: 404 });
        }

        let newStatus: string;
        let logAction: string;
        let summary: string;

        switch (action) {
            case "suspend":
                newStatus = "suspended";
                logAction = "user.suspend";
                summary = `Suspended user ${targetUser.email}`;
                break;
            case "unsuspend":
                newStatus = "active";
                logAction = "user.unsuspend";
                summary = `Unsuspended user ${targetUser.email}`;
                break;
            case "ban":
                newStatus = "banned";
                logAction = "user.ban";
                summary = `Banned user ${targetUser.email}`;
                break;
            default:
                return NextResponse.json({ error: "Invalid action" }, { status: 400 });
        }

        await prisma.user.update({
            where: { id: userId },
            data: { status: newStatus },
        });

        await logAdminAction(
            admin.id,
            logAction,
            "User",
            userId,
            summary,
            { previousStatus: targetUser.status, newStatus }
        );

        return NextResponse.json({ success: true, status: newStatus });
    } catch (error) {
        console.error("Admin user action error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
