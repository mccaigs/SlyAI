"use client";

import type { ComponentType } from "react";
import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import {
  BookMarked,
  BookOpen,
  FolderOpen,
  GraduationCap,
  Layers,
  MessageCirclePlus,
  MessageSquare,
  PenLine,
  Presentation,
  Search,
  Sparkles,
  Store,
  Table2,
  Users2,
  FileCheck,
  ChevronDown,
  ChevronRight,
  Plus,
  MoreHorizontal,
  FolderPlus,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { SidebarTooltip } from "@/components/sidebar/sidebar-tooltip";
import { NewProjectModal } from "@/components/projects/new-project-modal";
import { ProjectSettingsModal } from "@/components/projects/project-settings-modal";

interface PrimarySidebarProps {
  collapsed?: boolean;
}

type ToolLink = {
  labelKey: string;
  href: string;
  icon: ComponentType<{ className?: string }>;
  children?: ToolLink[];
};

interface Project {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  systemPrompt: string | null;
  instructions: string | null;
  memoryScope: "PROJECT_ONLY" | "GLOBAL";
  isDefault: boolean;
  _count?: { ChatSession: number };
}

const mainTools: ToolLink[] = [
  { labelKey: "chat", href: "/chat", icon: MessageCirclePlus },
  { labelKey: "search", href: "/search", icon: Search },
  { labelKey: "notes", href: "/notes", icon: BookMarked },
  { labelKey: "writer", href: "/writer", icon: PenLine },
  { labelKey: "sheets", href: "/sheets", icon: Table2 },
  { labelKey: "presentations", href: "/presentations", icon: Presentation },
  { 
    labelKey: "agents", 
    href: "/agents", 
    icon: Sparkles,
    children: [
      { labelKey: "agentStore", href: "/agents/store", icon: Store },
    ],
  },
  {
    labelKey: "study",
    href: "/study",
    icon: BookOpen,
    children: [
      { labelKey: "groups", href: "/groups", icon: Users2 },
    ],
  },
  { labelKey: "academic", href: "/academic", icon: GraduationCap },
  { labelKey: "plagiarism", href: "/plagiarism", icon: FileCheck },
  { labelKey: "files", href: "/files", icon: FolderOpen },
  { labelKey: "workspaces", href: "/workspaces", icon: Layers },
];


export function PrimarySidebar({ collapsed = false }: PrimarySidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const t = useTranslations("nav");
  const tAgents = useTranslations("agents");
  const tSidebar = useTranslations("sidebar");

  const [projects, setProjects] = useState<Project[]>([]);
  const [projectsExpanded, setProjectsExpanded] = useState(true);
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [_contextMenuProject, _setContextMenuProject] = useState<string | null>(null);
  
  // Collapsed sidebar chat menu state
  const [collapsedMenuOpen, setCollapsedMenuOpen] = useState(false);
  const collapsedMenuRef = useRef<HTMLDivElement>(null);
  const collapsedMenuButtonRef = useRef<HTMLButtonElement>(null);

  // Agents and Study expansion state
  const [agentsExpanded, setAgentsExpanded] = useState(false);
  const [studyExpanded, setStudyExpanded] = useState(false);

  // Chat history from Convex
  const chatSessions = useQuery(api.chat.listChatSessions, { limit: 20 });
  const [showAllChats, setShowAllChats] = useState(false);
  const MAX_VISIBLE_CHATS = 5;

  // Get current projectId and sessionId from URL
  const currentProjectId = searchParams.get("projectId");
  const currentSessionId = searchParams.get("sessionId");

  // Fetch projects
  const fetchProjects = useCallback(async () => {
    try {
      const res = await fetch("/api/projects");
      if (res.ok) {
        const data = await res.json();
        setProjects(data);
      }
    } catch (error) {
      console.error("Failed to fetch projects:", error);
    }
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  // Listen for project updates
  useEffect(() => {
    const handleUpdate = () => fetchProjects();
    window.addEventListener("projects-updated", handleUpdate);
    return () => window.removeEventListener("projects-updated", handleUpdate);
  }, [fetchProjects]);

  // Handle click outside and Escape key for collapsed menu
  useEffect(() => {
    if (!collapsedMenuOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        collapsedMenuRef.current &&
        !collapsedMenuRef.current.contains(e.target as Node) &&
        collapsedMenuButtonRef.current &&
        !collapsedMenuButtonRef.current.contains(e.target as Node)
      ) {
        setCollapsedMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCollapsedMenuOpen(false);
        collapsedMenuButtonRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [collapsedMenuOpen]);

  const handleProjectClick = (projectId: string) => {
    router.push(`/chat?projectId=${projectId}`);
  };

  const handleProjectCreated = (project: { id: string }) => {
    setShowNewProjectModal(false);
    fetchProjects();
    router.push(`/chat?projectId=${project.id}`);
  };

  const handleProjectSaved = () => {
    setEditingProject(null);
    fetchProjects();
  };

  const handleProjectDeleted = () => {
    setEditingProject(null);
    fetchProjects();
    // Navigate to general project
    const generalProject = projects.find((p) => p.isDefault);
    if (generalProject) {
      router.push(`/chat?projectId=${generalProject.id}`);
    } else {
      router.push("/chat");
    }
  };

  const handleNewStandaloneChat = () => {
    // Navigate to chat page without projectId to create a standalone chat
    router.push("/chat");
  };

  const renderLink = (link: ToolLink) => {
    // Special handling for chat - don't show as active if on chat route (projects handle that)
    const isChat = link.href === "/chat";
    const isAgents = link.href === "/agents";
    const isAgentsRoute = pathname.startsWith("/agents");
    const isActive = isChat
      ? false // Projects section handles chat active state
      : pathname === link.href ||
        (link.href !== "/agents" && link.href !== "/study" && pathname.startsWith(`${link.href}/`)) ||
        (link.href === "/agents" && pathname === "/agents");

    // Collapsed mode: fixed 44x44 centered icons
    const collapsedClasses = "flex items-center justify-center h-11 w-11 mx-auto rounded-xl transition-colors";
    const collapsedActiveClasses = "bg-muted text-foreground";
    const collapsedInactiveClasses = "text-muted-foreground hover:text-foreground hover:bg-muted";

    // Expanded mode: full-width with padding
    const expandedClasses = "flex items-center gap-3 w-full rounded-xl px-3 h-11 transition-colors";
    const expandedActiveClasses = "bg-muted text-foreground";
    const expandedInactiveClasses = "text-muted-foreground hover:text-foreground hover:bg-muted";

    // Skip chat link - we'll render projects section instead
    if (isChat) return null;

    // Special handling for Agents with children
    if (isAgents && link.children && !collapsed) {
      return (
        <li key={link.href}>
          <button
            onClick={() => setAgentsExpanded(!agentsExpanded)}
            className={cn(
              expandedClasses,
              isAgentsRoute ? expandedActiveClasses : expandedInactiveClasses
            )}
          >
            <link.icon className="h-5 w-5 shrink-0 text-current" />
            <span className="flex-1 truncate text-left text-sm">{t(link.labelKey)}</span>
            {agentsExpanded ? (
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            )}
          </button>
          {agentsExpanded && (
            <div className="mt-1 ml-3 space-y-1 border-l border-border pl-3">
              <Link
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                href={link.href as any}
                className={cn(
                  "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition",
                  pathname === "/agents"
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <span>{tAgents("myAgents")}</span>
              </Link>
              <Link
                href="/agents/store"
                className={cn(
                  "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition",
                  pathname === "/agents/store"
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Store className="h-3.5 w-3.5 shrink-0 text-current" />
                <span>{tAgents("store.title")}</span>
              </Link>
            </div>
          )}
        </li>
      );
    }

    // Agents collapsed mode - just show icon
    if (isAgents) {
      return (
        <li key={link.href}>
          <SidebarTooltip label={t(link.labelKey)} enabled={collapsed}>
            <Link
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              href={link.href as any}
              aria-label={t(link.labelKey)}
              aria-current={isAgentsRoute ? "page" : undefined}
              className={cn(
                collapsedClasses,
                isAgentsRoute ? collapsedActiveClasses : collapsedInactiveClasses
              )}
            >
              <link.icon className="h-5 w-5 shrink-0 text-current" />
              <span className="sr-only">{t(link.labelKey)}</span>
            </Link>
          </SidebarTooltip>
        </li>
      );
    }

    // Special handling for Study with children
    const isStudy = link.href === "/study";
    const isStudyRoute = pathname.startsWith("/study") || pathname.startsWith("/groups");
    if (isStudy && link.children && !collapsed) {
      return (
        <li key={link.href}>
          <button
            onClick={() => setStudyExpanded(!studyExpanded)}
            className={cn(
              expandedClasses,
              isStudyRoute ? expandedActiveClasses : expandedInactiveClasses
            )}
          >
            <link.icon className="h-5 w-5 shrink-0 text-current" />
            <span className="flex-1 truncate text-left text-sm">{t(link.labelKey)}</span>
            {studyExpanded ? (
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            )}
          </button>
          {studyExpanded && (
            <div className="mt-1 ml-3 space-y-1 border-l border-border pl-3">
              {link.children.map((child) => (
                <Link
                  key={child.href}
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  href={child.href as any}
                  className={cn(
                    "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition",
                    pathname === child.href || pathname.startsWith(`${child.href}/`)
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <child.icon className="h-3.5 w-3.5 shrink-0 text-current" />
                  <span>{t(child.labelKey)}</span>
                </Link>
              ))}
            </div>
          )}
        </li>
      );
    }

    // Study collapsed mode - just show icon
    if (isStudy) {
      return (
        <li key={link.href}>
          <SidebarTooltip label={t(link.labelKey)} enabled={collapsed}>
            <Link
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              href={link.href as any}
              aria-label={t(link.labelKey)}
              aria-current={isStudyRoute ? "page" : undefined}
              className={cn(
                collapsedClasses,
                isStudyRoute ? collapsedActiveClasses : collapsedInactiveClasses
              )}
            >
              <link.icon className="h-5 w-5 shrink-0 text-current" />
              <span className="sr-only">{t(link.labelKey)}</span>
            </Link>
          </SidebarTooltip>
        </li>
      );
    }

    // Collapsed sidebar - all items use centered 44x44 layout
    if (collapsed) {
      return (
        <li key={link.href}>
          <SidebarTooltip label={t(link.labelKey)} enabled={collapsed}>
            <Link
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              href={link.href as any}
              aria-label={t(link.labelKey)}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                collapsedClasses,
                isActive ? collapsedActiveClasses : collapsedInactiveClasses
              )}
            >
              <link.icon className="h-5 w-5 shrink-0 text-current" />
              <span className="sr-only">{t(link.labelKey)}</span>
            </Link>
          </SidebarTooltip>
        </li>
      );
    }

    return (
      <li key={link.href}>
        <Link
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          href={link.href as any}
          aria-current={isActive ? "page" : undefined}
          className={cn(
            expandedClasses,
            isActive ? expandedActiveClasses : expandedInactiveClasses
          )}
        >
          <link.icon className="h-5 w-5 shrink-0 text-current" />
          <span className="truncate text-sm">{t(link.labelKey)}</span>
        </Link>
      </li>
    );
  };

  const isChatRoute = pathname.startsWith("/chat");
  const isNewStandaloneChat = isChatRoute && !currentProjectId && !currentSessionId;

  return (
    <>
      <nav className="flex h-full min-w-0 flex-col overflow-x-hidden">
        <ul className="min-w-0 flex-1 space-y-0.5 overflow-x-hidden overflow-y-auto">
          {/* Chat Section */}
          <li className="relative">
            {/* Chat Header - different behavior for collapsed vs expanded */}
            {collapsed ? (
              <>
                <SidebarTooltip label={t("chat")} enabled={collapsed && !collapsedMenuOpen}>
                  <button
                    ref={collapsedMenuButtonRef}
                    onClick={() => setCollapsedMenuOpen(!collapsedMenuOpen)}
                    aria-expanded={collapsedMenuOpen}
                    aria-haspopup="true"
                    aria-label={t("chat")}
                    className={cn(
                      "flex items-center justify-center h-11 w-11 mx-auto rounded-xl transition-colors",
                      isChatRoute || collapsedMenuOpen
                        ? "bg-muted text-foreground"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                    )}
                  >
                    <MessageCirclePlus className="h-5 w-5 shrink-0 text-current" />
                  </button>
                </SidebarTooltip>

                {/* Collapsed Sidebar Pop-out Menu */}
                {collapsedMenuOpen && (
                  <div
                    ref={collapsedMenuRef}
                    role="menu"
                    className="absolute left-full top-0 z-50 ml-2 w-48 rounded-lg border border-border bg-background p-1 shadow-lg"
                  >
                    <button
                      role="menuitem"
                      onClick={() => {
                        handleNewStandaloneChat();
                        setCollapsedMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-foreground hover:bg-muted transition"
                    >
                      <MessageSquare className="h-4 w-4 shrink-0 text-current" />
                      <span>{tSidebar("newChat")}</span>
                    </button>
                    <button
                      role="menuitem"
                      onClick={() => {
                        setShowNewProjectModal(true);
                        setCollapsedMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-foreground hover:bg-muted transition"
                    >
                      <FolderPlus className="h-4 w-4 shrink-0 text-current" />
                      <span>{tSidebar("newProjectChat")}</span>
                    </button>
                  </div>
                )}
              </>
            ) : (
              <button
                onClick={() => setProjectsExpanded(!projectsExpanded)}
                className={cn(
                  "flex items-center gap-3 w-full rounded-xl px-3 h-11 transition-colors",
                  isChatRoute
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                )}
              >
                <MessageCirclePlus className="h-5 w-5 shrink-0 text-current" />
                <span className="flex-1 truncate text-left text-sm">{t("chat")}</span>
                {projectsExpanded ? (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                )}
              </button>
            )}

            {!collapsed && projectsExpanded && (
              <div className="mt-1 ml-3 space-y-1 border-l border-border pl-3">
                {/* New Chat Button */}
                <button
                  onClick={handleNewStandaloneChat}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm transition",
                    isNewStandaloneChat
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Plus className="h-3.5 w-3.5 shrink-0 text-current" />
                  <span>{tSidebar("newChat")}</span>
                </button>

                {/* Recent Chats Section */}
                {chatSessions && chatSessions.length > 0 && (
                  <>
                    <div className="px-2 py-1 text-xs font-medium text-muted-foreground">
                      {tSidebar("recentChats")}
                    </div>
                    {(showAllChats ? chatSessions : chatSessions.slice(0, MAX_VISIBLE_CHATS)).map((session) => (
                      <Link
                        key={session._id}
                        href={`/chat/${session._id}`}
                        className={cn(
                          "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm transition",
                          pathname === `/chat/${session._id}`
                            ? "bg-primary/10 text-primary"
                            : "text-muted-foreground hover:bg-muted hover:text-foreground"
                        )}
                      >
                        <MessageSquare className="h-3.5 w-3.5 shrink-0 text-current" />
                        <span className="flex-1 truncate text-left">
                          {session.title || "Untitled chat"}
                        </span>
                      </Link>
                    ))}
                    {chatSessions.length > MAX_VISIBLE_CHATS && (
                      <button
                        onClick={() => setShowAllChats(!showAllChats)}
                        className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-foreground transition"
                      >
                        <span>{showAllChats ? tSidebar("showLess") : tSidebar("showMore")}</span>
                      </button>
                    )}
                  </>
                )}

                {/* Projects Section */}
                <div className="px-2 py-1 mt-2 text-xs font-medium text-muted-foreground">
                  {tSidebar("projects")}
                </div>
                {projects.map((project) => (
                  <div key={project.id} className="group relative">
                    <button
                      onClick={() => handleProjectClick(project.id)}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm transition",
                        currentProjectId === project.id && isChatRoute
                          ? "bg-primary/10 text-primary"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      )}
                    >
                      <span
                        className="shrink-0"
                        style={project.color ? { color: project.color } : undefined}
                      >
                        {project.icon || "📁"}
                      </span>
                      <span className="flex-1 truncate text-left">{project.name}</span>
                    </button>

                    {/* Context Menu Button */}
                    {!project.isDefault && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingProject(project);
                        }}
                        className="absolute right-1 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-muted"
                        title={tSidebar("projectSettings")}
                      >
                        <MoreHorizontal className="h-3.5 w-3.5 text-muted-foreground" />
                      </button>
                    )}
                  </div>
                ))}

                {/* New Project Button */}
                <button
                  onClick={() => setShowNewProjectModal(true)}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground transition"
                >
                  <Plus className="h-3.5 w-3.5 shrink-0 text-current" />
                  <span>{tSidebar("newProject")}</span>
                </button>
              </div>
            )}
          </li>

          {/* Other Tools */}
          {mainTools.map((link) => renderLink(link))}
        </ul>

      </nav>

      {/* Modals */}
      <AnimatePresence>
        {showNewProjectModal && (
          <NewProjectModal
            onClose={() => setShowNewProjectModal(false)}
            onCreated={handleProjectCreated}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {editingProject && (
          <ProjectSettingsModal
            project={editingProject}
            onClose={() => setEditingProject(null)}
            onSaved={handleProjectSaved}
            onDeleted={handleProjectDeleted}
          />
        )}
      </AnimatePresence>
    </>
  );
}
