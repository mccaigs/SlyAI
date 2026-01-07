import { createOpenAI } from '@ai-sdk/openai';
import { prisma } from '@/lib/prisma';

// OpenAI provider (legacy/fallback)
export const openai = createOpenAI({
    apiKey: process.env.OPENAI_API_KEY,
});

/**
 * Creates an AI SDK model instance based on a database model.
 */
export async function getModel(modelId: string, providerSlug: string) {
    if (providerSlug.toLowerCase() === 'openrouter') {
        // Fetch the API key from database (server-side only)
        const provider = await prisma.apiProvider.findUnique({
            where: { slug: 'openrouter' },
            select: { apiKey: true }
        });

        if (!provider?.apiKey) {
            throw new Error('OpenRouter API key not found in database');
        }

        const openrouter = createOpenAI({
            baseURL: 'https://openrouter.ai/api/v1',
            apiKey: provider.apiKey,
            headers: {
                'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'https://studentlyai.com',
                'X-Title': 'StudentlyAI',
            },
        });

        return openrouter(modelId);
    }

    // Default to OpenAI if not OpenRouter
    return openai(modelId);
}

// Export default model instance for simple cases
export const defaultModel = openai('gpt-4o-mini');
