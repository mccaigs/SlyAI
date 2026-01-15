import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { PlanForm } from "./plan-form";
import { PlanFeaturesEditor } from "./plan-features-editor";
import { PlanModelsEditor } from "./plan-models-editor";
import { PlanTokenAllocationEditor } from "./plan-token-allocation-editor";
import { PlanCostSummary } from "./plan-cost-summary";

interface PageProps {
    params: Promise<{ id: string }>;
}

export default async function EditPlanPage({ params }: PageProps) {
    const { id } = await params;

    const plan = await prisma.plan.findUnique({
        where: { id },
        include: {
            planPrices: {
                orderBy: { currency: "asc" },
            },
        },
    });

    if (!plan) {
        notFound();
    }

    return (
        <div className="p-6 md:p-8 lg:p-10 max-w-[1600px] mx-auto">
            {/* Page Header */}
            <header className="mb-10">
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Edit Plan: {plan.name}</h1>
                <p className="text-muted-foreground mt-1.5">
                    Configure pricing, features, models, and usage limits for this subscription tier
                </p>
            </header>

            {/* Main Layout Grid */}
            <div className="grid gap-10 xl:grid-cols-[1fr_360px]">
                {/* Primary Content Column */}
                <div className="space-y-10 min-w-0">
                    {/* Section 1: Basic Plan Info & Pricing */}
                    <section className="rounded-2xl border border-border/60 bg-card shadow-sm overflow-hidden">
                        <PlanForm plan={plan} />
                    </section>

                    {/* Section 2: Included Features & Tools */}
                    <section className="rounded-2xl border border-border/60 bg-card shadow-sm overflow-hidden">
                        <PlanFeaturesEditor planId={plan.id} />
                    </section>

                    {/* Section 3: Token Allocation Controls */}
                    <section className="rounded-2xl border border-border/60 bg-card shadow-sm overflow-hidden">
                        <PlanTokenAllocationEditor planId={plan.id} />
                    </section>

                    {/* Section 4: AI Models Available on This Plan */}
                    <section className="rounded-2xl border border-border/60 bg-card shadow-sm overflow-hidden">
                        <PlanModelsEditor plan={plan} />
                    </section>
                </div>

                {/* Right Sidebar: Cost & Margin Summary (Sticky on Desktop) */}
                <aside className="hidden xl:block">
                    <div className="sticky top-6">
                        <PlanCostSummary planId={plan.id} />
                    </div>
                </aside>
            </div>

            {/* Mobile/Tablet Cost Summary (shown at bottom) */}
            <div className="mt-10 xl:hidden">
                <PlanCostSummary planId={plan.id} />
            </div>
        </div>
    );
}
