"use client";

import { useState } from "react";
import { MoreHorizontal, ExternalLink, Ban, UserCheck, CreditCard } from "lucide-react";
import { cn } from "@/lib/utils";

interface User {
    id: string;
    email: string;
    name: string | null;
    status: string;
    role: string;
    createdAt: Date;
    subscription: {
        plan: string;
        status: string;
        stripeCustomerId: string | null;
    } | null;
}

interface UserTableProps {
    users: User[];
}

export function UserTable({ users }: UserTableProps) {
    const [openMenu, setOpenMenu] = useState<string | null>(null);

    const handleAction = async (userId: string, action: string) => {
        // TODO: Implement admin actions
        console.log(`Action: ${action} on user ${userId}`);
        setOpenMenu(null);
    };

    return (
        <div className="overflow-hidden rounded-xl border border-border">
            <table className="w-full text-sm">
                <thead className="bg-muted/50">
                    <tr>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">User</th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">Status</th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">Plan</th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">Sub Status</th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">Joined</th>
                        <th className="px-4 py-3 text-right font-medium text-muted-foreground">Actions</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-border">
                    {users.map((user) => (
                        <tr key={user.id} className="hover:bg-muted/30">
                            <td className="px-4 py-3">
                                <div>
                                    <p className="font-medium">{user.name || "—"}</p>
                                    <p className="text-xs text-muted-foreground">{user.email}</p>
                                </div>
                            </td>
                            <td className="px-4 py-3">
                                <span
                                    className={cn(
                                        "inline-flex rounded-full px-2 py-0.5 text-xs font-medium",
                                        user.status === "active" && "bg-green-500/10 text-green-500",
                                        user.status === "suspended" && "bg-yellow-500/10 text-yellow-500",
                                        user.status === "banned" && "bg-red-500/10 text-red-500"
                                    )}
                                >
                                    {user.status}
                                </span>
                            </td>
                            <td className="px-4 py-3 capitalize">{user.subscription?.plan || "free"}</td>
                            <td className="px-4 py-3">
                                <span
                                    className={cn(
                                        "inline-flex rounded-full px-2 py-0.5 text-xs font-medium",
                                        user.subscription?.status === "active" && "bg-green-500/10 text-green-500",
                                        user.subscription?.status === "past_due" && "bg-yellow-500/10 text-yellow-500",
                                        user.subscription?.status === "cancelled" && "bg-red-500/10 text-red-500",
                                        !user.subscription && "bg-muted text-muted-foreground"
                                    )}
                                >
                                    {user.subscription?.status || "none"}
                                </span>
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">
                                {new Date(user.createdAt).toLocaleDateString("en-GB")}
                            </td>
                            <td className="px-4 py-3 text-right">
                                <div className="relative inline-block">
                                    <button
                                        onClick={() => setOpenMenu(openMenu === user.id ? null : user.id)}
                                        className="rounded-lg p-1 hover:bg-muted"
                                    >
                                        <MoreHorizontal className="h-4 w-4" />
                                    </button>

                                    {openMenu === user.id && (
                                        <div className="absolute right-0 z-10 mt-1 w-48 rounded-lg border border-border bg-popover p-1 shadow-lg">
                                            {user.subscription?.stripeCustomerId && (
                                                <a
                                                    href={`https://dashboard.stripe.com/customers/${user.subscription.stripeCustomerId}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-muted"
                                                >
                                                    <ExternalLink className="h-4 w-4" />
                                                    View in Stripe
                                                </a>
                                            )}
                                            <button
                                                onClick={() => handleAction(user.id, "grant_access")}
                                                className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-muted"
                                            >
                                                <UserCheck className="h-4 w-4" />
                                                Grant Temp Access
                                            </button>
                                            <button
                                                onClick={() => handleAction(user.id, user.status === "suspended" ? "unsuspend" : "suspend")}
                                                className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-muted"
                                            >
                                                <Ban className="h-4 w-4" />
                                                {user.status === "suspended" ? "Unsuspend" : "Suspend"}
                                            </button>
                                            {user.subscription && (
                                                <button
                                                    onClick={() => handleAction(user.id, "cancel_subscription")}
                                                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-red-500 hover:bg-muted"
                                                >
                                                    <CreditCard className="h-4 w-4" />
                                                    Cancel Subscription
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </td>
                        </tr>
                    ))}
                    {users.length === 0 && (
                        <tr>
                            <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                                No users found.
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    );
}
