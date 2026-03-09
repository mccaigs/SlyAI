"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Server,
  Cpu,
  CreditCard,
  Users,
  FileText,
  Power,
  PanelLeft,
} from "lucide-react";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "adminSidebarCollapsed";

const navItems: { label: string; href: string; icon: typeof LayoutDashboard }[] = [
  {
    label: "Admin Home",
    href: "/admin",
    icon: LayoutDashboard,
  },
  {
    label: "Providers",
    href: "/admin/providers",
    icon: Server,
  },
  {
    label: "AI Models",
    href: "/admin/models",
    icon: Cpu,
  },
  {
    label: "Plans",
    href: "/admin/plans",
    icon: CreditCard,
  },
  {
    label: "Users",
    href: "/admin/users",
    icon: Users,
  },
  {
    label: "Kill Switches",
    href: "/admin/kill-switches",
    icon: Power,
  },
  {
    label: "Audit Log",
    href: "/admin/audit-log",
    icon: FileText,
  },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "true") setCollapsed(true);
  }, []);

  const toggleSidebar = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(STORAGE_KEY, String(next));
      return next;
    });
  }, []);

  return (
    <aside
      className={cn(
        "shrink-0 border-r border-border bg-card transition-all duration-200",
        collapsed ? "w-[72px]" : "w-[260px]"
      )}
    >
      <div className="sticky top-0 flex h-screen flex-col overflow-hidden">
        <div className="flex items-center gap-3 border-b border-border px-4 py-4">
          <button
            type="button"
            onClick={toggleSidebar}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <PanelLeft className="h-4 w-4" />
          </button>
          {!collapsed && (
            <div className="min-w-0">
              <h2 className="truncate text-lg font-semibold text-foreground">Admin Console</h2>
              <p className="truncate text-xs text-muted-foreground">System Management</p>
            </div>
          )}
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;

            return (
              <Link
                key={item.href}
                href={item.href as any}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "flex items-center rounded-lg text-sm font-medium transition-colors",
                  collapsed
                    ? "justify-center px-0 py-2.5"
                    : "gap-3 px-3 py-2.5",
                  isActive
                    ? "bg-primary/10 text-primary border border-primary/20"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground hover:border hover:border-border"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border px-4 py-4">
          {!collapsed && (
            <p className="truncate text-xs text-muted-foreground">
              StudentlyAI Admin v1.0
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}
