import { prisma } from "@/lib/prisma";

interface PageProps {
    searchParams: Promise<{ page?: string; status?: string }>;
}

export default async function SubscriptionsPage({ searchParams }: PageProps) {
    const params = await searchParams;
    const page = parseInt(params.page || "1", 10);
    const statusFilter = params.status || "";
    const pageSize = 20;

    const where = statusFilter ? { status: statusFilter } : {};

    const [subscriptions, total] = await Promise.all([
        prisma.subscription.findMany({
            where,
            include: {
                User: {
                    select: { email: true, name: true },
                },
            },
            orderBy: { updatedAt: "desc" },
            skip: (page - 1) * pageSize,
            take: pageSize,
        }),
        prisma.subscription.count({ where }),
    ]);

    const totalPages = Math.ceil(total / pageSize);

    const statusOptions = ["active", "past_due", "cancelled", "paused"];

    return (
        <div className="p-8">
            <div className="mb-8">
                <h1 className="text-2xl font-bold">Subscriptions</h1>
                <p className="text-muted-foreground">View and manage all subscriptions</p>
            </div>

            {/* Filters */}
            <div className="mb-6 flex gap-2">
                <a
                    href="/admin/subscriptions"
                    className={`rounded-lg px-3 py-1.5 text-sm ${!statusFilter ? "bg-primary text-primary-foreground" : "border border-border hover:bg-muted"
                        }`}
                >
                    All
                </a>
                {statusOptions.map((status) => (
                    <a
                        key={status}
                        href={`/admin/subscriptions?status=${status}`}
                        className={`rounded-lg px-3 py-1.5 text-sm capitalize ${statusFilter === status ? "bg-primary text-primary-foreground" : "border border-border hover:bg-muted"
                            }`}
                    >
                        {status.replace("_", " ")}
                    </a>
                ))}
            </div>

            <div className="overflow-hidden rounded-xl border border-border">
                <table className="w-full text-sm">
                    <thead className="bg-muted/50">
                        <tr>
                            <th className="px-4 py-3 text-left font-medium text-muted-foreground">User</th>
                            <th className="px-4 py-3 text-left font-medium text-muted-foreground">Brand</th>
                            <th className="px-4 py-3 text-left font-medium text-muted-foreground">Plan</th>
                            <th className="px-4 py-3 text-left font-medium text-muted-foreground">Status</th>
                            <th className="px-4 py-3 text-left font-medium text-muted-foreground">Period End</th>
                            <th className="px-4 py-3 text-left font-medium text-muted-foreground">Credits</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                        {subscriptions.map((sub) => (
                            <tr key={sub.id} className="hover:bg-muted/30">
                                <td className="px-4 py-3">
                                    <div>
                                        <p className="font-medium">{sub.User.name || "—"}</p>
                                        <p className="text-xs text-muted-foreground">{sub.User.email}</p>
                                    </div>
                                </td>
                                <td className="px-4 py-3 capitalize">—</td>
                                <td className="px-4 py-3 capitalize">{sub.plan}</td>
                                <td className="px-4 py-3">
                                    <span
                                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${sub.status === "active"
                                            ? "bg-green-500/10 text-green-500"
                                            : sub.status === "past_due"
                                                ? "bg-yellow-500/10 text-yellow-500"
                                                : "bg-red-500/10 text-red-500"
                                            }`}
                                    >
                                        {sub.status}
                                    </span>
                                </td>
                                <td className="px-4 py-3 text-muted-foreground">
                                    {sub.currentPeriodEnd
                                        ? new Date(sub.currentPeriodEnd).toLocaleDateString("en-GB")
                                        : "—"}
                                </td>
                                <td className="px-4 py-3 text-muted-foreground">
                                    {sub.searchCreditsUsed} / {sub.searchCreditsLimit}
                                </td>
                            </tr>
                        ))}
                        {subscriptions.length === 0 && (
                            <tr>
                                <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                                    No subscriptions found.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Pagination */}
            <div className="mt-6 flex items-center justify-between text-sm text-muted-foreground">
                <span>
                    Showing {(page - 1) * pageSize + 1} - {Math.min(page * pageSize, total)} of {total} subscriptions
                </span>
                <div className="flex gap-2">
                    {page > 1 && (
                        <a
                            href={`/admin/subscriptions?status=${statusFilter}&page=${page - 1}`}
                            className="rounded-lg border border-border px-3 py-1 hover:bg-muted"
                        >
                            Previous
                        </a>
                    )}
                    {page < totalPages && (
                        <a
                            href={`/admin/subscriptions?status=${statusFilter}&page=${page + 1}`}
                            className="rounded-lg border border-border px-3 py-1 hover:bg-muted"
                        >
                            Next
                        </a>
                    )}
                </div>
            </div>
        </div>
    );
}
