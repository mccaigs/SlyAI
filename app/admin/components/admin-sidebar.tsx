"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    LayoutDashboard,
    Users,
    CreditCard,
    Settings,
    Shield,
    Layers,
    Server,
    FileText,
    ChevronDown,
    Moon,
    Sun,
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface AdminSidebarProps {
    user: {
        name: string | null;
        email: string;
        role: string;
    };
}

const brands = [
    { id: "studentlyai", name: "StudentlyAI", color: "bg-orange-500" },
    { id: "pupilsai", name: "PupilsAI", color: "bg-blue-500" },
    { id: "teachersai", name: "TeachersAI", color: "bg-green-500" },
];

const navItems = [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
    { href: "/admin/users", label: "Users", icon: Users },
    { href: "/admin/subscriptions", label: "Subscriptions", icon: CreditCard },
    { href: "/admin/plans", label: "Plans", icon: Layers },
    { href: "/admin/providers", label: "API Providers", icon: Server },
    { href: "/admin/audit", label: "Audit Log", icon: FileText },
    { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminSidebar({ user }: AdminSidebarProps) {
    const pathname = usePathname();
    const [selectedBrand, setSelectedBrand] = useState(brands[0]);
    const [brandDropdownOpen, setBrandDropdownOpen] = useState(false);
    const [darkMode, setDarkMode] = useState(true);

    return (
        <aside className="flex h-full w-64 flex-col border-r border-border bg-card">
            {/* Brand selector */}
            <div className="border-b border-border p-4">
                <button
                    onClick={() => setBrandDropdownOpen(!brandDropdownOpen)}
                    className="flex w-full items-center justify-between rounded-lg bg-muted px-3 py-2 text-sm font-medium hover:bg-muted/80"
                >
                    <div className="flex items-center gap-2">
                        <div className={cn("h-3 w-3 rounded-full", selectedBrand.color)} />
                        <span>{selectedBrand.name}</span>
                    </div>
                    <ChevronDown className={cn("h-4 w-4 transition-transform", brandDropdownOpen && "rotate-180")} />
                </button>

                {brandDropdownOpen && (
                    <div className="mt-2 rounded-lg border border-border bg-popover p-1 shadow-lg">
                        {brands.map((brand) => (
                            <button
                                key={brand.id}
                                onClick={() => {
                                    setSelectedBrand(brand);
                                    setBrandDropdownOpen(false);
                                }}
                                className={cn(
                                    "flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-muted",
                                    selectedBrand.id === brand.id && "bg-muted"
                                )}
                            >
                                <div className={cn("h-3 w-3 rounded-full", brand.color)} />
                                <span>{brand.name}</span>
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {/* Navigation */}
            <nav className="flex-1 space-y-1 p-4">
                {navItems.map((item) => {
                    const isActive = pathname === item.href || (item.href !== "/admin" && pathname.startsWith(item.href));
                    return (
                        <Link
                            key={item.href}
                            href={item.href as any}
                            className={cn(
                                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                                isActive
                                    ? "bg-primary text-primary-foreground"
                                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                            )}
                        >
                            <item.icon className="h-4 w-4" />
                            {item.label}
                        </Link>
                    );
                })}
            </nav>

            {/* Footer */}
            <div className="border-t border-border p-4">
                {/* Dark mode toggle */}
                <button
                    onClick={() => setDarkMode(!darkMode)}
                    className="mb-4 flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted"
                >
                    <span>Dark mode</span>
                    {darkMode ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                </button>

                {/* User info */}
                <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
                        {user.name?.[0]?.toUpperCase() || user.email[0].toUpperCase()}
                    </div>
                    <div className="flex-1 overflow-hidden">
                        <p className="truncate text-sm font-medium">{user.name || "Admin"}</p>
                        <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                    </div>
                    <Shield className="h-4 w-4 text-orange-500" />
                </div>
            </div>
        </aside>
    );
}
