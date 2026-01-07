import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { ProviderForm } from "./provider-form";

interface PageProps {
    params: Promise<{ id: string }>;
}

export default async function EditProviderPage({ params }: PageProps) {
    const { id } = await params;

    const provider = await prisma.apiProvider.findUnique({
        where: { id },
        include: {
            _count: {
                select: {
                    AiModel: true,
                },
            },
        },
    });

    if (!provider) {
        notFound();
    }

    // Serialize provider data for client component (convert Dates to ISO strings)
    const serializedProvider = {
        id: provider.id,
        slug: provider.slug,
        name: provider.name,
        baseUrl: provider.baseUrl,
        isEnabled: provider.isEnabled,
        monthlyBudgetCents: provider.monthlyBudgetCents,
        currentSpendCents: provider.currentSpendCents,
        isKilled: provider.isKilled,
        // Convert Date objects to ISO strings for serialization
        lastBudgetReset: provider.lastBudgetReset.toISOString(),
        lastModelSync: provider.lastModelSync?.toISOString() ?? null,
        // Computed fields
        hasApiKey: !!provider.apiKey,
        apiKeyHint: provider.apiKey ? `••••••••${provider.apiKey.slice(-4)}` : null,
        defaultModelId: provider.defaultModelId,
        _count: provider._count,
    };

    // Store provider name in a variable for deterministic rendering
    const providerName = provider.name;

    return (
        <div className="p-8">
            <div className="mb-8">
                <h1 className="text-2xl font-bold">Configure Provider</h1>
                <p className="text-muted-foreground">
                    {`Modify settings for ${providerName}`}
                </p>
            </div>

            <ProviderForm provider={serializedProvider} />
        </div>
    );
}
