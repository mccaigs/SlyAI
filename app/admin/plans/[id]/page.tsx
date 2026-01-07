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
        <div className="p-8">
            {/* Page Header */}
            <div className="mb-8">
                <h1 className="text-2xl font-bold">Edit Plan: {plan.name}</h1>
                <p className="text-muted-foreground">
                    Configure pricing, features, models, and usage limits
                </p>
            </div>

            {/* Two-Column Layout: Main Config + Sticky Summary */}
            <div className="flex flex-col gap-8">
                {/* Full Width Section: Included Features & Tools */}
                <section className="rounded-xl border border-border bg-card p-6 order-2 lg:order-1">
                    <PlanFeaturesEditor planId={plan.id} />
                </section>

                <div className="grid gap-8 lg:grid-cols-[1fr_380px] order-1 lg:order-2">
                    {/* Main Configuration Column */}
                    <div className="space-y-8">
                        {/* 1. Basic Plan Info & Pricing */}
                        <section className="rounded-xl border border-border bg-card p-6">
                            <PlanForm plan={plan} />
                        </section>

                        {/* 3. Token Allocation Controls */}
                        <section className="rounded-xl border border-border bg-card p-6">
                            <PlanTokenAllocationEditor planId={plan.id} />
                        </section>

                        {/* 4. AI Models Available on This Plan */}
                        <section className="rounded-xl border border-border bg-card p-6">
                            <PlanModelsEditor plan={plan} />
                        </section>
                    </div>

                    {/* Right Sidebar: Cost & Margin Summary (Sticky) */}
                    <aside className="lg:block hidden h-fit sticky top-8">
                        <PlanCostSummary planId={plan.id} />
                    </aside>
                </div>
            </div>

            {/* Mobile Cost Summary (shown at bottom on mobile) */}
            <div className="mt-8 lg:hidden">
                <PlanCostSummary planId={plan.id} />
            </div>
        </div>
    );
}
