import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { PlanForm } from "./plan-form";

interface PageProps {
    params: Promise<{ id: string }>;
}

export default async function EditPlanPage({ params }: PageProps) {
    const { id } = await params;

    const plan = await prisma.plan.findUnique({
        where: { id },
    });

    if (!plan) {
        notFound();
    }

    return (
        <div className="p-8">
            <div className="mb-8">
                <h1 className="text-2xl font-bold">Edit Plan</h1>
                <p className="text-muted-foreground">Modify plan settings and limits</p>
            </div>

            <PlanForm plan={plan} />
        </div>
    );
}
