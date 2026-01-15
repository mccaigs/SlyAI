import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { PlanCard } from "./plan-card";

// Ensure we always get fresh data from the database
export const dynamic = "force-dynamic";

export default async function PlansPage() {
    // Requirements: Load directly from database, log errors, no silent fallbacks
    let plans;
    try {
        plans = await prisma.plan.findMany({
            orderBy: { displayOrder: "asc" },
            include: {
                planPrices: {
                    orderBy: { currency: "asc" },
                },
            },
        });

        // Log success for visibility in server logs
        console.log(`[Admin] Successfully fetched ${plans.length} plans from database.`);
    } catch (error) {
        // Explicitly log database failures
        console.error("[Admin] Critical failure fetching plans from database:", error);
        // Throw the error to be handled by the error boundary rather than showing empty state
        throw error;
    }

    return (
        <div className="p-8">
            <div className="mb-8 flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold">Plans & Features</h1>
                    <p className="text-muted-foreground">Manage subscription plans and feature flags</p>
                </div>
                <Link
                    href="/admin/plans/new"
                    className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                >
                    Create Plan
                </Link>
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
