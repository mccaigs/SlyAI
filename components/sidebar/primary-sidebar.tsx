"use client";

import type { ComponentType } from "react";
import Link from "next/link";
import {
  BookMarked,
  BookOpen,
  Cog,
  CreditCard,
  Database,
  FolderOpen,
  GraduationCap,
  Layers,
  MessageCirclePlus,
  Search,
  Sparkles,
  Store,
  Users2,
  FileCheck,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

interface PrimarySidebarProps {
  collapsed?: boolean;
}

type ToolLink = {
  labelKey: string;
  href: string;
  icon: ComponentType<{ className?: string }>;
};

const mainTools: ToolLink[] = [
  { labelKey: "chat", href: "/chat", icon: MessageCirclePlus },
  { labelKey: "search", href: "/search", icon: Search },
  { labelKey: "notes", href: "/notes", icon: BookMarked },
  { labelKey: "agents", href: "/agents", icon: Sparkles },
  { labelKey: "files", href: "/files", icon: FolderOpen },
  { labelKey: "groups", href: "/groups", icon: Users2 },
  { labelKey: "workspaces", href: "/workspaces", icon: Layers },
  { labelKey: "study", href: "/study", icon: BookOpen },
  { labelKey: "academic", href: "/academic", icon: GraduationCap },
  { labelKey: "plagiarism", href: "/plagiarism", icon: FileCheck },
  { labelKey: "agentStore", href: "/agents/store", icon: Store },
  { labelKey: "indexing", href: "/indexing", icon: Database },
];

const bottomTools: ToolLink[] = [
  { labelKey: "pricing", href: "/pricing", icon: CreditCard },
  { labelKey: "settings", href: "/settings", icon: Cog },
];

export function PrimarySidebar({ collapsed = false }: PrimarySidebarProps) {
  const pathname = usePathname();
  const t = useTranslations("nav");

  const renderLink = (link: ToolLink) => {
    const isActive =
      pathname === link.href ||
      (link.href !== "/agents" && pathname.startsWith(`${link.href}/`)) ||
      (link.href === "/agents" && pathname === "/agents");

    const baseClasses =
      "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition";
    const activeClasses = "bg-muted text-foreground";
    const inactiveClasses =
      "text-muted-foreground hover:bg-muted hover:text-foreground";

    return (
      <li key={link.href}>
        <Link
          href={link.href as any}
          aria-current={isActive ? "page" : undefined}
          className={`${baseClasses} ${
            isActive ? activeClasses : inactiveClasses
          }`}
        >
          <link.icon className="h-4 w-4 shrink-0" />
          <span className={collapsed ? "sr-only" : "truncate"}>
            {t(link.labelKey)}
          </span>
        </Link>
      </li>
    );
  };

  return (
    <nav className="flex h-full min-w-0 flex-col overflow-x-hidden">
      <ul className="min-w-0 flex-1 space-y-0.5 overflow-x-hidden overflow-y-auto">
        {mainTools.map((link) => renderLink(link))}
      </ul>

      <ul className="mt-2 min-w-0 shrink-0 space-y-0.5 pt-2">
        {bottomTools.map((link) => renderLink(link))}
      </ul>
    </nav>
  );
}
