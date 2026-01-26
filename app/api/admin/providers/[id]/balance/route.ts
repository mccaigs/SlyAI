import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/security/encryption";

async function isAdmin(email: string): Promise<boolean> {
    const user = await prisma.user.findUnique({
        where: { email },
        select: { role: true },
    });
    return user?.role?.toUpperCase() === "ADMIN" || user?.role?.toUpperCase() === "SUPERADMIN";
}

interface RouteContext {
    params: Promise<{ id: string }>;
}

// GET /api/admin/providers/[id]/balance - Fetch OpenRouter account balance
export async function GET(req: Request, context: RouteContext) {
    try {
        const session = await auth();
        if (!session?.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const isAdminUser = await isAdmin(session.user.email);
        if (!isAdminUser) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        const { id } = await context.params;

        // Fetch provider with API key (never expose to client)
        const provider = await prisma.apiProvider.findUnique({
            where: { id },
            select: {
                id: true,
                slug: true,
                apiKey: true,
            },
        });

        if (!provider) {
            return NextResponse.json({ error: "Provider not found" }, { status: 404 });
        }

        // Only OpenRouter supports balance API
        if (provider.slug.toLowerCase() !== "openrouter") {
            return NextResponse.json(
                { error: "Balance API only supported for OpenRouter" },
                { status: 400 }
            );
        }

        if (!provider.apiKey) {
            return NextResponse.json(
                { error: "API key not configured" },
                { status: 400 }
            );
        }

        // Decrypt API key before using
        const decryptedApiKey = decryptSecret(provider.apiKey);

        // Call OpenRouter credits API
        const response = await fetch("https://openrouter.ai/api/v1/credits", {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${decryptedApiKey}`,
                "Content-Type": "application/json",
            },
        });

        if (!response.ok) {
            if (response.status === 401 || response.status === 403) {
                return NextResponse.json(
                    { error: "Invalid API key" },
                    { status: response.status }
                );
            }
            return NextResponse.json(
                { error: "Failed to fetch balance from OpenRouter" },
                { status: response.status }
            );
        }

        const data = await response.json();
        
        // Log the raw response for debugging
        console.log("[Balance API] OpenRouter response:", JSON.stringify(data, null, 2));

        // OpenRouter response shape: { data: { total_credits: number, total_usage: number } }
        // The values are nested inside a "data" object
        const totalCredits = data.data?.total_credits || 0;
        const totalUsage = data.data?.total_usage || 0;
        const remainingCredits = totalCredits - totalUsage;
        
        console.log("[Balance API] Parsed values:", { totalCredits, totalUsage, remainingCredits });

        return NextResponse.json({
            totalCredits,
            totalUsage,
            remainingCredits,
        });
    } catch (error) {
        console.error("Balance fetch error:", error);
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
}
