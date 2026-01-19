import { prisma } from "@/lib/prisma";
import { AiModel } from "@prisma/client";

export type AIAction = "chat" | "research" | "image" | "code" | "reasoning";

export interface ModelResolutionOptions {
    userId: string;
    action: AIAction;
    mode?: "deepsearch" | "think" | "study" | "standard";
    minContextTokens?: number;
}

/**
 * Resolves the best AI model for a given user and action based on their plan capabilities
 * and model cost/capabilities.
 */
export async function resolveModel(options: ModelResolutionOptions): Promise<AiModel & { provider: { slug: string } }> {
    const { userId, action, mode, minContextTokens = 4000 } = options;

    // 1. Get user plan
    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
            Subscription: true,
        },
    });

    const planSlug = user?.Subscription?.plan || "free";

    // 2. Get plan details with features
    const plan = await prisma.plan.findUnique({
        where: { slug: planSlug },
        include: {
            planFeatures: {
                where: { enabled: true },
                select: { featureSlug: true },
            },
        },
    });

    if (!plan) {
        throw new Error(`Plan configuration not found for slug: ${planSlug}`);
    }

    const planCapabilities = plan.planFeatures.map(f => f.featureSlug);

    // 3. Map action/mode to required capabilities
    const requiredCapabilities: string[] = [];

    if (action === "chat" || mode === "study") {
        requiredCapabilities.push("supportsChat");
    }

    if (action === "image") {
        requiredCapabilities.push("supportsImage");
    }

    if (mode === "deepsearch") {
        requiredCapabilities.push("supportsTools");
    }

    if (action === "code") {
        requiredCapabilities.push("supportsCode");
    }

    if (mode === "think" || action === "reasoning") {
        requiredCapabilities.push("supportsReasoning");
    }

    // 4. Fetch all enabled models
    const availableModels = await prisma.aiModel.findMany({
        where: {
            enabled: true,
            provider: {
                isEnabled: true,
                isKilled: false,
            }
        },
        include: {
            provider: {
                select: {
                    slug: true
                }
            }
        },
        orderBy: [
            { inputPricePerM: "asc" }, // Prefer cheaper models
            { name: "asc" }
        ]
    });

    if (availableModels.length === 0) {
        throw new Error("No AI models are currently enabled by the administrator.");
    }

    // 5. Filter models based on capabilities and plan constraints
    const filteredModels = availableModels.filter(model => {
        // Must fit context size
        if (model.contextLength < minContextTokens) return false;

        // Check required capabilities
        for (const cap of requiredCapabilities) {
            if (!(model as Record<string, unknown>)[cap]) return false;
        }

        // Special check for DeepSearch (requires tools + large context)
        if (mode === "deepsearch" && (!model.supportsTools || model.contextLength < 32000)) {
            return false;
        }

        // Plan-level capability checks
        // If the user's plan doesn't have "reasoning", they can't use reasoning models
        if (model.supportsReasoning && !planCapabilities.includes("reasoning")) return false;
        if (model.supportsImage && !planCapabilities.includes("images")) return false;
        if (model.supportsCode && !planCapabilities.includes("code")) return false;

        // Context size tier checks
        const contextTier = getContextTier(model.contextLength);
        if (contextTier === "large" && !planCapabilities.includes("context-large")) {
            // If they don't have large context, restricted from > 128k models
            if (model.contextLength > 128000) return false;
        }
        if (contextTier === "medium" && !planCapabilities.includes("context-medium") && !planCapabilities.includes("context-large")) {
            // If they don't have medium context, restricted from > 32k models
            if (model.contextLength > 32000) return false;
        }

        return true;
    }) as (AiModel & { provider: { slug: string } })[];

    if (filteredModels.length === 0) {
        // Fallback or fail
        throw new Error(`No available model found matching your plan capabilities for this action (${action}).`);
    }

    // 6. Final selection: Already ordered by price, so take the first one
    // But if reasoning is requested, we already filtered for it.

    return filteredModels[0];
}

function getContextTier(tokens: number): "small" | "medium" | "large" {
    if (tokens >= 128000) return "large";
    if (tokens >= 32000) return "medium";
    return "small";
}
