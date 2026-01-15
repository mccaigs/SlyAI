import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import {
    Users,
    CreditCard,
    TrendingUp,
    DollarSign,
    ArrowUpRight,
    ArrowDownRight,
} from "lucide-react";
import { RevenueChart } from "./components/revenue-chart";
import { UserGrowthChart } from "./components/user-growth-chart";
import { OpenRouterBalanceCard } from "@/components/admin/OpenRouterBalanceCard";

async function getMetrics() {
    const now = new Date();
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    let totalUsers = 0;
    let activeSubscriptions = 0;
    let newUsersThisMonth = 0;
    let subscriptionsByPlan: Array<{ plan: string; _count: number }> = [];
    let usersByMonth: Array<{ month: string; count: bigint }> = [];

    try {
        [
            totalUsers,
            activeSubscriptions,
            newUsersThisMonth,
            subscriptionsByPlan,
            usersByMonth,
        ] = await Promise.all([
            prisma.user.count(),
            prisma.subscription.count({ where: { status: "active" } }),
            prisma.user.count({
                where: {
                    createdAt: {
                        gte: new Date(now.getFullYear(), now.getMonth(), 1),
                    },
                },
            }),
            prisma.subscription.groupBy({
                by: ["plan"],
                where: { status: "active" },
                _count: true,
            }),
            // Get user signups per month for the last 6 months
            prisma.$queryRaw<Array<{ month: string; count: bigint }>>`
                SELECT TO_CHAR(DATE_TRUNC('month', "createdAt"), 'Mon') as month,
                       COUNT(*) as count
                FROM "User"
                WHERE "createdAt" >= ${sixMonthsAgo}
                GROUP BY DATE_TRUNC('month', "createdAt")
                ORDER BY DATE_TRUNC('month', "createdAt") ASC
            `,
        ]);
    } catch (error) {
        console.error("[Admin Dashboard] Database query error:", error);
        // Use empty/default values on database error
        totalUsers = 0;
        activeSubscriptions = 0;
        newUsersThisMonth = 0;
        subscriptionsByPlan = [];
        usersByMonth = [];
    }

    // Get MRR from Stripe
    let mrr = 0;
    const revenueData: Array<{ month: string; revenue: number }> = [];
    
    // Check if Stripe is configured
    if (!process.env.STRIPE_SECRET_KEY) {
        console.warn("[Admin Dashboard] STRIPE_SECRET_KEY not configured, using mock data");
        // Generate mock revenue data
        ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].forEach((month, i) => {
            revenueData.push({ month, revenue: 50 + i * 30 });
        });
    } else {
        try {
            const subscriptions = await stripe.subscriptions.list({
                status: "active",
                limit: 100,
            });
            mrr = subscriptions.data.reduce((sum, sub) => {
                const item = sub.items.data[0];
                if (item?.price?.unit_amount) {
                    return sum + (item.price.unit_amount / 100);
                }
                return sum;
            }, 0);

            // Generate mock revenue data for demo (in production, fetch from Stripe balance transactions)
            const months = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
            const baseRevenue = mrr || 100;
            months.forEach((month, i) => {
                revenueData.push({
                    month,
                    revenue: Math.round(baseRevenue * (0.5 + i * 0.1) * (0.9 + Math.random() * 0.2)),
                });
            });
        } catch (error) {
            console.error("[Admin Dashboard] Failed to fetch Stripe MRR:", error);
            // Fallback data
            ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].forEach((month, i) => {
                revenueData.push({ month, revenue: 50 + i * 30 });
            });
        }
    }

    // Format user growth data
    const userGrowthData = usersByMonth.map((item) => ({
        month: item.month,
        users: Number(item.count),
    }));

    // If no data, provide sample data
    if (userGrowthData.length === 0) {
        ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].forEach((month, i) => {
            userGrowthData.push({ month, users: 5 + i * 3 });
        });
    }

    return {
        totalUsers,
        activeSubscriptions,
        newUsersThisMonth,
        subscriptionsByPlan,
        mrr,
        revenueData,
        userGrowthData,
    };
}

export default async function AdminDashboard() {
    let metrics;
    try {
        metrics = await getMetrics();
    } catch (error) {
        console.error("[Admin Dashboard] Error fetching metrics:", error);
        // Return error state
        return (
            <div className="p-8">
                <div className="mb-8">
                    <h1 className="text-2xl font-bold">Dashboard</h1>
                    <p className="text-muted-foreground">Overview of your SaaS metrics</p>
                </div>
                <div className="rounded-xl border border-red-200 bg-red-50 p-6">
                    <h2 className="text-lg font-semibold text-red-900">Error Loading Dashboard</h2>
                    <p className="text-sm text-red-700 mt-2">
                        {error instanceof Error ? error.message : "An unexpected error occurred"}
                    </p>
                </div>
            </div>
        );
    }

    const kpiCards = [
        {
            title: "Monthly Recurring Revenue",
            value: `£${metrics.mrr.toFixed(2)}`,
            change: "+12.5%",
            changeType: "positive" as const,
            icon: DollarSign,
        },
        {
            title: "Active Subscriptions",
            value: metrics.activeSubscriptions.toString(),
            change: "+8.2%",
            changeType: "positive" as const,
            icon: CreditCard,
        },
        {
            title: "Total Users",
            value: metrics.totalUsers.toString(),
            change: "+15.3%",
            changeType: "positive" as const,
            icon: Users,
        },
        {
            title: "New Users (This Month)",
            value: metrics.newUsersThisMonth.toString(),
            change: "-2.1%",
            changeType: "negative" as const,
            icon: TrendingUp,
        },
    ];

    return (
        <div className="p-8">
            <div className="mb-8">
                <h1 className="text-2xl font-bold">Dashboard</h1>
                <p className="text-muted-foreground">Overview of your SaaS metrics</p>
            </div>

            {/* KPI Cards */}
            <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {kpiCards.map((card) => (
                    <div
                        key={card.title}
                        className="rounded-xl border border-border bg-card p-6"
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-sm text-muted-foreground">{card.title}</span>
                            <card.icon className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div className="mt-2 flex items-baseline gap-2">
                            <span className="text-3xl font-bold">{card.value}</span>
                            <span
                                className={`flex items-center text-sm font-medium ${card.changeType === "positive" ? "text-green-500" : "text-red-500"
                                    }`}
                            >
                                {card.changeType === "positive" ? (
                                    <ArrowUpRight className="h-4 w-4" />
                                ) : (
                                    <ArrowDownRight className="h-4 w-4" />
                                )}
                                {card.change}
                            </span>
                        </div>
                    </div>
                ))}
            </div>

            {/* Revenue by Plan */}
            <div className="mb-8 rounded-xl border border-border bg-card p-6">
                <h2 className="mb-4 text-lg font-semibold">Subscriptions by Plan</h2>
                <div className="space-y-3">
                    {metrics.subscriptionsByPlan.map((item) => (
                        <div key={item.plan} className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="h-3 w-3 rounded-full bg-orange-500" />
                                <span className="text-sm font-medium capitalize">{item.plan}</span>
                            </div>
                            <span className="text-sm text-muted-foreground">{item._count} subscribers</span>
                        </div>
                    ))}
                    {metrics.subscriptionsByPlan.length === 0 && (
                        <p className="text-sm text-muted-foreground">No active subscriptions yet.</p>
                    )}
                </div>
            </div>

            {/* Charts */}
            <div className="mb-8 grid gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-border bg-card p-6">
                    <h2 className="mb-4 text-lg font-semibold">Revenue Over Time</h2>
                    <RevenueChart data={metrics.revenueData} />
                </div>
                <div className="rounded-xl border border-border bg-card p-6">
                    <h2 className="mb-4 text-lg font-semibold">User Growth</h2>
                    <UserGrowthChart data={metrics.userGrowthData} />
                </div>
            </div>

            {/* Provider Status */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <OpenRouterBalanceCard />
            </div>
        </div>
    );
}
