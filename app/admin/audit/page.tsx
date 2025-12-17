import { prisma } from "@/lib/prisma";
import { FileText, User, Settings, CreditCard, Server } from "lucide-react";

const actionIcons: Record<string, typeof FileText> = {
    "user.": User,
    "plan.": Settings,
    "subscription.": CreditCard,
    "provider.": Server,
};

function getIcon(action: string) {
    for (const [prefix, Icon] of Object.entries(actionIcons)) {
        if (action.startsWith(prefix)) return Icon;
    }
    return FileText;
}

interface PageProps {
    searchParams: Promise<{ page?: string }>;
}

export default async function AuditPage({ searchParams }: PageProps) {
    const params = await searchParams;
    const page = parseInt(params.page || "1", 10);
    const pageSize = 50;

    const [logs, total] = await Promise.all([
        prisma.adminAuditLog.findMany({
            include: {
                admin: {
                    select: { email: true, name: true },
                },
            },
            orderBy: { createdAt: "desc" },
            skip: (page - 1) * pageSize,
            take: pageSize,
        }),
        prisma.adminAuditLog.count(),
    ]);

    const totalPages = Math.ceil(total / pageSize);

    return (
        <div className="p-8">
            <div className="mb-8">
                <h1 className="text-2xl font-bold">Audit Log</h1>
                <p className="text-muted-foreground">Immutable record of all admin actions</p>
            </div>

            <div className="overflow-hidden rounded-xl border border-border">
                <table className="w-full text-sm">
                    <thead className="bg-muted/50">
                        <tr>
                            <th className="px-4 py-3 text-left font-medium text-muted-foreground">Action</th>
                            <th className="px-4 py-3 text-left font-medium text-muted-foreground">Admin</th>
                            <th className="px-4 py-3 text-left font-medium text-muted-foreground">Summary</th>
                            <th className="px-4 py-3 text-left font-medium text-muted-foreground">IP</th>
                            <th className="px-4 py-3 text-left font-medium text-muted-foreground">Time</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                        {logs.map((log) => {
                            const Icon = getIcon(log.action);
                            return (
                                <tr key={log.id} className="hover:bg-muted/30">
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-2">
                                            <Icon className="h-4 w-4 text-muted-foreground" />
                                            <code className="text-xs">{log.action}</code>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className="text-sm">{log.admin.name || log.admin.email}</span>
                                    </td>
                                    <td className="max-w-md truncate px-4 py-3">{log.summary}</td>
                                    <td className="px-4 py-3 text-muted-foreground">{log.ipAddress || "—"}</td>
                                    <td className="px-4 py-3 text-muted-foreground">
                                        {new Date(log.createdAt).toLocaleString("en-GB")}
                                    </td>
                                </tr>
                            );
                        })}
                        {logs.length === 0 && (
                            <tr>
                                <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                                    No audit logs yet.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Pagination */}
            <div className="mt-6 flex items-center justify-between text-sm text-muted-foreground">
                <span>
                    Showing {(page - 1) * pageSize + 1} - {Math.min(page * pageSize, total)} of {total} entries
                </span>
                <div className="flex gap-2">
                    {page > 1 && (
                        <a
                            href={`/admin/audit?page=${page - 1}`}
                            className="rounded-lg border border-border px-3 py-1 hover:bg-muted"
                        >
                            Previous
                        </a>
                    )}
                    {page < totalPages && (
                        <a
                            href={`/admin/audit?page=${page + 1}`}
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
