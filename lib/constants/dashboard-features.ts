/**
 * Dashboard Feature Registry
 * 
 * Canonical list of all dashboard tools/features that can be toggled per-plan.
 * These map to feature flags (featureSlug) and control UI visibility + backend access.
 */

export interface DashboardFeature {
    slug: string;
    name: string;
    description: string;
    category: "ai" | "productivity" | "academic" | "collaboration" | "premium";
    icon: string; // Lucide icon name
}

export const DASHBOARD_FEATURES: DashboardFeature[] = [
    // AI Tools
    {
        slug: "chat",
        name: "Chat",
        description: "Standard AI chat conversations",
        category: "ai",
        icon: "MessageSquare",
    },
    {
        slug: "deep_search",
        name: "DeepSearch",
        description: "Advanced web search with citations",
        category: "ai",
        icon: "Search",
    },
    {
        slug: "think",
        name: "Think",
        description: "Extended reasoning mode",
        category: "ai",
        icon: "Brain",
    },
    {
        slug: "study_mode",
        name: "Study Mode",
        description: "Interactive learning assistant",
        category: "academic",
        icon: "GraduationCap",
    },
    {
        slug: "research",
        name: "Research",
        description: "Academic research tools",
        category: "academic",
        icon: "BookOpen",
    },
    {
        slug: "brainstorm",
        name: "Brainstorm",
        description: "Creative ideation assistant",
        category: "ai",
        icon: "Lightbulb",
    },
    {
        slug: "analyse_data",
        name: "Analyse Data",
        description: "Data analysis and visualization",
        category: "premium",
        icon: "BarChart3",
    },
    {
        slug: "code",
        name: "Code",
        description: "Programming assistant",
        category: "ai",
        icon: "Code",
    },
    {
        slug: "create_images",
        name: "Create Images",
        description: "AI image generation",
        category: "premium",
        icon: "Image",
    },
    {
        slug: "agents",
        name: "Agents",
        description: "Custom AI agents",
        category: "premium",
        icon: "Bot",
    },

    // Productivity Tools
    {
        slug: "notes",
        name: "Notes",
        description: "Note-taking system",
        category: "productivity",
        icon: "FileText",
    },
    {
        slug: "files",
        name: "Files",
        description: "File upload and management",
        category: "productivity",
        icon: "FolderOpen",
    },
    {
        slug: "study_groups",
        name: "Study Groups",
        description: "Collaborative study groups",
        category: "collaboration",
        icon: "Users",
    },
    {
        slug: "workspaces",
        name: "Workspaces",
        description: "Project organization",
        category: "productivity",
        icon: "LayoutGrid",
    },

    // Academic Tools
    {
        slug: "academic_tools",
        name: "Academic Tools",
        description: "Citation, referencing, etc.",
        category: "academic",
        icon: "GraduationCap",
    },
    {
        slug: "plagiarism_check",
        name: "Plagiarism Check",
        description: "Originality verification",
        category: "academic",
        icon: "Shield",
    },

    // Premium Features
    {
        slug: "agent_store",
        name: "Agent Store",
        description: "Access to pre-built agents",
        category: "premium",
        icon: "Store",
    },
    {
        slug: "indexing",
        name: "Indexing",
        description: "Document indexing for RAG",
        category: "premium",
        icon: "Database",
    },
];

/**
 * Get features grouped by category
 */
export function getFeaturesByCategory() {
    const grouped: Record<string, DashboardFeature[]> = {};

    DASHBOARD_FEATURES.forEach((feature) => {
        if (!grouped[feature.category]) {
            grouped[feature.category] = [];
        }
        grouped[feature.category].push(feature);
    });

    return grouped;
}

/**
 * Category display names
 */
export const CATEGORY_LABELS: Record<string, string> = {
    ai: "AI Tools",
    productivity: "Productivity",
    academic: "Academic Tools",
    collaboration: "Collaboration",
    premium: "Premium Features",
};
