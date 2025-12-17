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
    });

    if (!provider) {
        notFound();
    }

    return (
        <div className="p-8">
            <div className="mb-8">
                <h1 className="text-2xl font-bold">Configure Provider</h1>
                <p className="text-muted-foreground">
                    Modify settings for {provider.name}
                </p>
            </div>

            <ProviderForm provider={provider} />
        </div>
    );
}
