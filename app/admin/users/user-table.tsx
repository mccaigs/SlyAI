"use client";

import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { MoreHorizontal, ExternalLink, Ban, UserCheck, CreditCard, ArrowUpCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { ChangePlanModal } from "./change-plan-modal";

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
    const [menuPosition, setMenuPosition] = useState<{ top: number; left: number } | null>(null);
    const buttonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
    const menuRef = useRef<HTMLDivElement>(null);
    
    // Change Plan Modal state
    const [changePlanUser, setChangePlanUser] = useState<User | null>(null);

    // Close dropdown when clicking outside
    useEffect(() => {
        if (!openMenu) return;

        const handleClickOutside = (e: MouseEvent) => {
            const button = buttonRefs.current.get(openMenu);
            if (
                menuRef.current &&
                !menuRef.current.contains(e.target as Node) &&
                button &&
                !button.contains(e.target as Node)
            ) {
                setOpenMenu(null);
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [openMenu]);

    const handleToggleMenu = (userId: string) => {
        if (openMenu === userId) {
            setOpenMenu(null);
            setMenuPosition(null);
            return;
        }

        const button = buttonRefs.current.get(userId);
        if (button) {
            const rect = button.getBoundingClientRect();
            const menuWidth = 192; // w-48 = 12rem = 192px
            const menuHeight = 160; // approximate height

            // Position dropdown below button, aligned to right edge
            let top = rect.bottom + 4;
            let left = rect.right - menuWidth;

            // Flip above if near bottom of viewport
            if (top + menuHeight > window.innerHeight - 8) {
                top = rect.top - menuHeight - 4;
            }

            // Ensure it doesn't go off-screen left
            if (left < 8) {
                left = 8;
            }

            setMenuPosition({ top, left });
        }
        setOpenMenu(userId);
    };

    const handleAction = async (userId: string, action: string) => {
        // TODO: Implement admin actions
        console.log(`Action: ${action} on user ${userId}`);
        setOpenMenu(null);
    };

    const handleChangePlan = (user: User) => {
        setOpenMenu(null);
        setChangePlanUser(user);
    };

    const handleChangePlanSuccess = () => {
        // Refresh the page to show updated plan
        window.location.reload();
    };

    return (
        <>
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
                                <button
                                    ref={(el) => {
                                        if (el) buttonRefs.current.set(user.id, el);
                                    }}
                                    onClick={() => handleToggleMenu(user.id)}
                                    className="rounded-lg p-1 hover:bg-muted"
                                >
                                    <MoreHorizontal className="h-4 w-4" />
                                </button>

                                {/* Dropdown rendered via portal to escape overflow-hidden */}
                                {openMenu === user.id && menuPosition && createPortal(
                                    <div
                                        ref={menuRef}
                                        style={{ top: menuPosition.top, left: menuPosition.left }}
                                        className="fixed z-50 w-48 rounded-lg border border-border bg-popover p-1 shadow-lg"
                                    >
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
                                        <button
                                            onClick={() => handleChangePlan(user)}
                                            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-muted"
                                        >
                                            <ArrowUpCircle className="h-4 w-4" />
                                            Change Plan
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
                                    </div>,
                                    document.body
                                )}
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

            {/* Change Plan Modal */}
            {changePlanUser && (
                <ChangePlanModal
                    isOpen={true}
                    onClose={() => setChangePlanUser(null)}
                    userId={changePlanUser.id}
                    userEmail={changePlanUser.email}
                    userName={changePlanUser.name}
                    currentPlan={changePlanUser.subscription?.plan || "free"}
                    onSuccess={handleChangePlanSuccess}
                />
            )}
        </>
    );
}
