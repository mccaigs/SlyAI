import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ProviderCard } from "./provider-card";

export default async function ProvidersPage() {
    const providers = await prisma.apiProvider.findMany({
        orderBy: { name: "asc" },
    });

    return (
        <div className="p-8">
            <div className="mb-8 flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold">API Providers</h1>
                    <p className="text-muted-foreground">Manage AI provider configuration and cost controls</p>
                </div>
                <Link
                    href="/admin/providers/new"
                    className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                >
                    Add Provider
                </Link>
            </div>

            {providers.length === 0 ? (
                <div className="rounded-xl border border-border bg-card p-12 text-center">
                    <p className="text-muted-foreground">No API providers configured yet.</p>
                    <p className="mt-2 text-sm text-muted-foreground">
                        Add providers like OpenAI or OpenRouter to enable AI features.
                    </p>
                </div>
            ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {providers.map((provider) => (
                        <ProviderCard key={provider.id} provider={provider} />
                    ))}
                </div>
            )}
        </div>
    );
}
