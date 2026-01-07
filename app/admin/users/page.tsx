import { prisma } from "@/lib/prisma";
import { UserSearch } from "./user-search";
import { UserTable } from "./user-table";

interface PageProps {
    searchParams: Promise<{ q?: string; page?: string }>;
}

export default async function UsersPage({ searchParams }: PageProps) {
    const params = await searchParams;
    const query = params.q || "";
    const page = parseInt(params.page || "1", 10);
    const pageSize = 20;

    const where = query
        ? {
            OR: [
                { email: { contains: query, mode: "insensitive" as const } },
                { name: { contains: query, mode: "insensitive" as const } },
            ],
        }
        : {};

    const [rawUsers, total] = await Promise.all([
        prisma.user.findMany({
            where,
            include: {
                Subscription: {
                    select: {
                        plan: true,
                        status: true,
                        stripeCustomerId: true,
                    },
                },
            },
            orderBy: { createdAt: "desc" },
            skip: (page - 1) * pageSize,
            take: pageSize,
        }),
        prisma.user.count({ where }),
    ]);

    // Map Prisma's 'Subscription' (uppercase) to 'subscription' (lowercase) for UI consistency
    const users = rawUsers.map(({ Subscription, ...rest }) => ({
        ...rest,
        subscription: Subscription,
    }));

    const totalPages = Math.ceil(total / pageSize);

    return (
        <div className="p-8">
            <div className="mb-8">
                <h1 className="text-2xl font-bold">Users</h1>
                <p className="text-muted-foreground">Manage user accounts and subscriptions</p>
            </div>

            <UserSearch initialQuery={query} />

            <div className="mt-6">
                <UserTable users={users} />
            </div>

            {/* Pagination */}
            <div className="mt-6 flex items-center justify-between text-sm text-muted-foreground">
                <span>
                    Showing {(page - 1) * pageSize + 1} - {Math.min(page * pageSize, total)} of {total} users
                </span>
                <div className="flex gap-2">
                    {page > 1 && (
                        <a
                            href={`/admin/users?q=${query}&page=${page - 1}`}
                            className="rounded-lg border border-border px-3 py-1 hover:bg-muted"
                        >
                            Previous
                        </a>
                    )}
                    {page < totalPages && (
                        <a
                            href={`/admin/users?q=${query}&page=${page + 1}`}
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
