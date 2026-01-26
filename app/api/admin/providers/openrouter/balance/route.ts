import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { generateId } from "@/lib/id-utils";
import { decryptSecret } from "@/lib/security/encryption";

/**
 * Check if the current user has admin privileges.
 */
async function isAdmin(email: string): Promise<boolean> {
    const user = await prisma.user.findUnique({
        where: { email },
        select: { role: true },
    });
    return user?.role?.toUpperCase() === "ADMIN" || user?.role?.toUpperCase() === "SUPERADMIN";
}

/**
 * Log an action to the admin audit log.
 * SECURITY: Never log API keys or sensitive data.
 */
async function logAuditAction(
    adminEmail: string,
    action: string,
    summary: string,
    metadata?: Record<string, unknown>
) {
    try {
        const admin = await prisma.user.findUnique({
            where: { email: adminEmail },
            select: { id: true },
        });

        if (admin) {
            await prisma.adminAuditLog.create({
                data: {
                    id: generateId(),
                    adminId: admin.id,
                    action,
                    targetType: "ApiProvider",
                    targetId: "openrouter",
                    summary,
                    metadata: metadata ? JSON.parse(JSON.stringify(metadata)) : null,
                },
            });
        }
    } catch (error) {
        // Log error but don't fail the main request
        console.error("Failed to log audit action:", error);
    }
}

/**
 * OpenRouter Balance Response Type
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
interface OpenRouterCreditsResponse {
    data?: {
        total_credits?: number;
        total_usage?: number;
    };
    total_credits?: number;
    total_usage?: number;
}

/**
 * Normalised Balance Response
 * OpenRouter API returns USD amounts, not token credits
 */
interface BalanceResponse {
    totalUSD: number;
    usedUSD: number;
    remainingUSD: number;
    currency: string;
    fetchedAt: string;
}

// GET /api/admin/providers/openrouter/balance - Fetch OpenRouter account balance
export async function GET() {
    try {
        const session = await auth();
        if (!session?.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const isAdminUser = await isAdmin(session.user.email);
        if (!isAdminUser) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        // Fetch OpenRouter provider with API key from database
        // SECURITY: API key is fetched server-side only, never exposed to client
        const provider = await prisma.apiProvider.findFirst({
            where: {
                slug: "openrouter",
            },
            select: {
                id: true,
                slug: true,
                name: true,
                apiKey: true,
                isEnabled: true,
                isKilled: true,
            },
        });

        if (!provider) {
            await logAuditAction(
                session.user.email,
                "provider.balance.error",
                "OpenRouter provider not found in database"
            );
            return NextResponse.json(
                { error: "OpenRouter provider not configured" },
                { status: 404 }
            );
        }

        if (!provider.apiKey) {
            await logAuditAction(
                session.user.email,
                "provider.balance.error",
                "OpenRouter API key not configured"
            );
            return NextResponse.json(
                { error: "OpenRouter API key not configured" },
                { status: 400 }
            );
        }

        // Decrypt API key before using
        const decryptedApiKey = decryptSecret(provider.apiKey);

        // Call OpenRouter credits API
        // Reference: https://openrouter.ai/docs/api/api-reference/credits/get-credits
        const response = await fetch("https://openrouter.ai/api/v1/credits", {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${decryptedApiKey}`,
                "Content-Type": "application/json",
                "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "https://studentlyai.com",
                "X-Title": "StudentlyAI Admin",
            },
            // Add timeout to prevent hanging
            signal: AbortSignal.timeout(10000),
        });

        if (!response.ok) {
            const errorStatus = response.status;
            const errorBody = await response.text();

            // Log error to audit log (without exposing API key)
            await logAuditAction(
                session.user.email,
                "provider.balance.error",
                `OpenRouter API returned ${errorStatus}: ${errorBody}`,
                { httpStatus: errorStatus }
            );

            if (errorStatus === 401 || errorStatus === 403) {
                return NextResponse.json(
                    { error: "OpenRouter API key is invalid or missing required permissions" },
                    { status: errorStatus }
                );
            }

            return NextResponse.json(
                { error: `Failed to fetch balance from OpenRouter (${errorStatus}): ${errorBody}` },
                { status: 500 }
            );
        }

        const json = await response.json();

        // Validate response structure - OpenRouter API returns { data: { total_credits, total_usage } }
        // Note: OpenRouter "credits" are actually USD amounts, not token credits
        if (!json?.data) {
            await logAuditAction(
                session.user.email,
                "provider.balance.error",
                "Invalid OpenRouter credits response - missing data object",
                { response: json }
            );
            throw new Error("Invalid OpenRouter credits response");
        }

        // Parse USD values from the nested data object
        const totalUSD = Number(json.data.total_credits);
        const usedUSD = Number(json.data.total_usage);

        // Validate that we got valid numbers (no silent fallback to 0)
        if (!Number.isFinite(totalUSD) || !Number.isFinite(usedUSD)) {
            await logAuditAction(
                session.user.email,
                "provider.balance.error",
                "Invalid OpenRouter credits response - non-numeric values",
                { totalUSD, usedUSD }
            );
            throw new Error("Invalid OpenRouter credits response");
        }

        const remainingUSD = Math.max(totalUSD - usedUSD, 0);

        const result: BalanceResponse = {
            totalUSD,
            usedUSD,
            remainingUSD,
            currency: "USD",
            fetchedAt: new Date().toISOString(),
        };

        return NextResponse.json(result);
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        
        // Handle timeout errors specifically
        if (error instanceof Error && error.name === "TimeoutError") {
            console.error("OpenRouter balance request timed out");
            
            // Get session for audit logging
            const session = await auth();
            if (session?.user?.email) {
                await logAuditAction(
                    session.user.email,
                    "provider.balance.error",
                    "OpenRouter API request timed out",
                    { errorType: "timeout" }
                );
            }
            
            return NextResponse.json(
                { error: "OpenRouter API request timed out" },
                { status: 504 }
            );
        }

        console.error("Balance fetch error:", error);
        
        // Log unexpected errors to audit
        const session = await auth();
        if (session?.user?.email) {
            await logAuditAction(
                session.user.email,
                "provider.balance.error",
                `Unexpected error: ${errorMessage}`,
                { errorType: "internal" }
            );
        }
        
        return NextResponse.json(
            { error: errorMessage || "Internal Server Error" },
            { status: 500 }
        );
    }
}
