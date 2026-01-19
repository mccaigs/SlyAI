import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { ModelTable } from "./model-table";

type ModelTableProps = Parameters<typeof ModelTable>[0];

async function isAdmin(email: string): Promise<boolean> {
    const user = await prisma.user.findUnique({
        where: { email },
        select: { role: true },
    });
    return user?.role?.toUpperCase() === "ADMIN" || user?.role?.toUpperCase() === "SUPERADMIN";
}

export default async function AdminModelsPage() {
    let session = null;
    try {
        session = await auth();
    } catch (error) {
        console.error("[Admin Models] Auth error:", error);
        redirect("/login");
    }
    
    if (!session?.user?.email) {
        redirect("/login");
    }

    const isAdminUser = await isAdmin(session.user.email);
    if (!isAdminUser) {
        redirect("/");
    }

    // Fetch initial models and providers for filtering
    const [models, providers] = await Promise.all([
        prisma.aiModel.findMany({
            include: {
                provider: {
                    select: {
                        id: true,
                        name: true,
                        slug: true,
                    },
                },
            },
            orderBy: [
                { enabled: "desc" },
                { displayOrder: "asc" },
                { name: "asc" },
            ],
        }),
        prisma.apiProvider.findMany({
            select: {
                id: true,
                name: true,
                slug: true,
            },
            orderBy: { name: "asc" },
        }),
    ]);

    // Serialize Decimal fields
    const serializedModels = models.map(m => ({
        ...m,
        inputPricePerM: Number(m.inputPricePerM),
        outputPricePerM: Number(m.outputPricePerM),
    })) satisfies ModelTableProps["initialModels"];

    return (
        <div className="p-8 space-y-6">
            <div>
                <h1 className="text-2xl font-bold tracking-tight">AI Models</h1>
                <p className="text-muted-foreground">
                    Manage and configure AI models discovered from your API providers.
                </p>
            </div>

            <ModelTable initialModels={serializedModels} providers={providers} />
        </div>
    );
}
