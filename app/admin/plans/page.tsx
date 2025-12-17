import { prisma } from "@/lib/prisma";
import { PlanCard } from "./plan-card";

export default async function PlansPage() {
    const plans = await prisma.plan.findMany({
        orderBy: { displayOrder: "asc" },
    });

    return (
        <div className="p-8">
            <div className="mb-8 flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold">Plans & Features</h1>
                    <p className="text-muted-foreground">Manage subscription plans and feature flags</p>
                </div>
                <a
                    href="/admin/plans/new"
                    className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                >
                    Create Plan
                </a>
            </div>

            {plans.length === 0 ? (
                <div className="rounded-xl border border-border bg-card p-12 text-center">
                    <p className="text-muted-foreground">No plans configured yet.</p>
                    <p className="mt-2 text-sm text-muted-foreground">
                        Create your first plan to start managing subscriptions from the database.
                    </p>
                </div>
            ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {plans.map((plan) => (
                        <PlanCard key={plan.id} plan={plan} />
                    ))}
                </div>
            )}
        </div>
    );
}
