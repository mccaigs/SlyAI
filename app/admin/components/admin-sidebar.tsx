"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    LayoutDashboard,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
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
    Sparkles,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    TrendingUp,
    PanelLeftClose,
    PanelLeft,
} from "lucide-react";
import { useState, useEffect } from "react";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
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
    { href: "/admin/models", label: "AI Models", icon: Sparkles },
    { href: "/admin/analytics", label: "Profitability", icon: TrendingUp },
    { href: "/admin/audit", label: "Audit Log", icon: FileText },
    { href: "/admin/blog", label: "Blog", icon: FileText },
    { href: "/admin/analytics/blog", label: "Blog Analytics", icon: TrendingUp },
    { href: "/admin/settings", label: "Settings", icon: Settings },
];

type Theme = "dark" | "light";

export function AdminSidebar({ user }: AdminSidebarProps) {
    const pathname = usePathname();
    const [selectedBrand, setSelectedBrand] = useState(brands[0]);
    const [brandDropdownOpen, setBrandDropdownOpen] = useState(false);

    // Theme state
    const [theme, setTheme] = useState<Theme>("dark");
    const [mounted, setMounted] = useState(false);

    // Collapsed state
    const [collapsed, setCollapsed] = useState(false);

    // Initialize from localStorage on mount
    useEffect(() => {
        setMounted(true);

        // Load theme
        const storedTheme = localStorage.getItem("theme") as Theme | null;
        const initialTheme = storedTheme ?? "dark";
        setTheme(initialTheme);
        document.documentElement.classList.remove("light", "dark");
        document.documentElement.classList.add(initialTheme);

        // Load collapse state
        const storedCollapsed = localStorage.getItem("admin-sidebar-collapsed");
        if (storedCollapsed === "true") {
            setCollapsed(true);
        }
    }, []);

    const toggleTheme = () => {
        const next = theme === "dark" ? "light" : "dark";
        setTheme(next);
        localStorage.setItem("theme", next);
        document.documentElement.classList.remove("light", "dark");
        document.documentElement.classList.add(next);
    };

    const toggleCollapsed = () => {
        const next = !collapsed;
        setCollapsed(next);
        localStorage.setItem("admin-sidebar-collapsed", String(next));
    };

    // Tooltip component for collapsed state
    const Tooltip = ({ children, label }: { children: React.ReactNode; label: string }) => (
        <div className="group relative">
            {children}
            {collapsed && (
                <div className="pointer-events-none absolute left-full top-1/2 z-50 ml-2 -translate-y-1/2 whitespace-nowrap rounded-md bg-popover px-2.5 py-1.5 text-xs font-medium text-popover-foreground opacity-0 shadow-md transition-opacity group-hover:opacity-100">
                    {label}
                </div>
            )}
        </div>
    );

    return (
        <aside
            className={cn(
                "flex flex-col shrink-0 border-r border-border bg-card transition-all duration-200",
                collapsed ? "w-16" : "w-64"
            )}
        >
            {/* Brand selector / Logo */}
            <div className="flex-shrink-0 border-b border-border p-3">
                {collapsed ? (
                    <div className="flex h-10 items-center justify-center">
                        <div className={cn("h-8 w-8 rounded-lg", selectedBrand.color)} />
                    </div>
                ) : (
                    <>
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
                    </>
                )}
            </div>

            {/* Navigation */}
            <nav className="flex-1 space-y-1 p-3">
                {navItems.map((item) => {
                    // Find all matching items and pick the one with the longest href (most specific)
                    const matches = navItems.filter(i =>
                        pathname === i.href || (i.href !== "/admin" && pathname.startsWith(`${i.href}/`)) || (i.href === "/admin" && pathname === "/admin")
                    );

                    // Specific case for /admin/analytics/blog vs /admin/analytics
                    // To handle "longest wins" specifically here:
                    const bestMatch = matches.reduce((prev, curr) =>
                        (curr.href.length > prev.href.length) ? curr : prev
                        , matches[0]);

                    const isActive = bestMatch?.href === item.href;

                    const linkContent = (
                        <Link
                            key={item.href}
                            href={item.href as any}
                            className={cn(
                                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                                collapsed && "justify-center px-2",
                                isActive
                                    ? "bg-primary text-primary-foreground"
                                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                            )}
                        >
                            <item.icon className="h-4 w-4 shrink-0" />
                            {!collapsed && <span>{item.label}</span>}
                        </Link>
                    );

                    return collapsed ? (
                        <Tooltip key={item.href} label={item.label}>
                            {linkContent}
                        </Tooltip>
                    ) : (
                        linkContent
                    );
                })}
            </nav>

            {/* Footer */}
            <div className="flex-shrink-0 border-t border-border p-3">
                {/* Collapse toggle */}
                <Tooltip label={collapsed ? "Expand" : "Collapse"}>
                    <button
                        onClick={toggleCollapsed}
                        className={cn(
                            "mb-2 flex w-full items-center rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted",
                            collapsed && "justify-center px-2"
                        )}
                    >
                        {collapsed ? (
                            <PanelLeft className="h-4 w-4" />
                        ) : (
                            <>
                                <PanelLeftClose className="h-4 w-4" />
                                <span className="ml-3">Collapse</span>
                            </>
                        )}
                    </button>
                </Tooltip>

                {/* Dark mode toggle */}
                <Tooltip label={theme === "dark" ? "Light mode" : "Dark mode"}>
                    <button
                        onClick={toggleTheme}
                        className={cn(
                            "mb-3 flex w-full items-center rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted",
                            collapsed ? "justify-center px-2" : "justify-between"
                        )}
                    >
                        {!collapsed && <span>Dark mode</span>}
                        {mounted ? (
                            theme === "dark" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />
                        ) : (
                            <span className="h-4 w-4" />
                        )}
                    </button>
                </Tooltip>

                {/* User info */}
                <Tooltip label={user.email}>
                    <div className={cn(
                        "flex items-center gap-3",
                        collapsed && "justify-center"
                    )}>
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
                            {user.name?.[0]?.toUpperCase() || user.email[0].toUpperCase()}
                        </div>
                        {!collapsed && (
                            <>
                                <div className="flex-1 overflow-hidden">
                                    <p className="truncate text-sm font-medium">{user.name || "Admin"}</p>
                                    <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                                </div>
                                <Shield className="h-4 w-4 shrink-0 text-orange-500" />
                            </>
                        )}
                    </div>
                </Tooltip>
            </div>
        </aside>
    );
}
