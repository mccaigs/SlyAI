"use client";

import { cn } from "@/lib/utils";
import { AGENT_CATEGORIES } from "@/lib/agents/types";

type FilterType = "all" | "prebuilt" | "my";

interface AgentFiltersProps {
  activeFilter: FilterType;
  onFilterChange: (filter: FilterType) => void;
  activeCategory: string | null;
  onCategoryChange: (category: string | null) => void;
}

export function AgentFilters({
  activeFilter,
  onFilterChange,
  activeCategory,
  onCategoryChange,
}: AgentFiltersProps) {
  const filters: { id: FilterType; label: string }[] = [
    { id: "all", label: "All Agents" },
    { id: "prebuilt", label: "Official" },
    { id: "my", label: "My Agents" },
  ];

  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
      {/* Type filters */}
      <div className="flex items-center gap-1.5">
        {filters.map((filter) => (
          <button
            key={filter.id}
            onClick={() => onFilterChange(filter.id)}
            className={cn(
              "whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition",
              activeFilter === filter.id
                ? "bg-primary text-primary-foreground"
                : "bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            {filter.label}
          </button>
        ))}
      </div>

      <div className="mx-2 h-4 w-px shrink-0 bg-border/60" />

      {/* Category filters */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => onCategoryChange(null)}
          className={cn(
            "whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium transition",
            activeCategory === null
              ? "border-primary bg-primary/10 text-primary"
              : "border-border/50 text-muted-foreground hover:border-border hover:text-foreground"
          )}
        >
          All
        </button>
        {AGENT_CATEGORIES.map((category) => (
          <button
            key={category.id}
            onClick={() => onCategoryChange(category.id)}
            className={cn(
              "flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium transition",
              activeCategory === category.id
                ? "border-primary bg-primary/10 text-primary"
                : "border-border/50 text-muted-foreground hover:border-border hover:text-foreground"
            )}
          >
            <span className="text-base leading-none">{category.icon}</span>
            <span>{category.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
