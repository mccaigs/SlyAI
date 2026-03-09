"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Sparkles, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/stores/chat-store";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";

interface ModelSelectorProps {
    disabled?: boolean;
    className?: string;
}

/** Map multiplier -> tier display metadata */
const TIER_DISPLAY: Record<number, { label: string; description: string }> = {
    1:  { label: "\u26A1 Quick",     description: "Fast answers for simple tasks" },
    2:  { label: "\uD83D\uDFE2 Smart",    description: "Balanced quality and speed" },
    4:  { label: "\uD83D\uDD35 Deep",     description: "Complex essays and analysis" },
    8:  { label: "\uD83D\uDFE3 Research", description: "In-depth research and long documents" },
    15: { label: "\uD83D\uDD34 Max",      description: "Maximum intelligence for hard problems" },
};

function getTierDisplay(multiplier: number) {
    return TIER_DISPLAY[multiplier] ?? {
        label: `${multiplier}x`,
        description: `${multiplier}x credit cost`,
    };
}

interface TierGroup {
    multiplier: number;
    label: string;
    description: string;
    primaryModelId: string;
    allModelIds: string[];
    badges: string[];
}

export function ModelSelector({ disabled, className }: ModelSelectorProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [mounted, setMounted] = useState(false);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0 });

    const { selectedModelId, selectedMultiplier, setSelectedTier } = useChatStore();

    // Fetch models from Convex
    const modelsData = useQuery(api.adminModels.getMyAvailableModels, {});
    const allowedModels = modelsData?.allowedModels ?? [];
    const defaultAutoModelId = modelsData?.defaultAutoModelId ?? null;
    const userPlan = modelsData?.userPlan ?? "pro";
    const loading = modelsData === undefined;

    // Build tier groups from models grouped by multiplier
    const tierGroups: TierGroup[] = useMemo(() => {
        const groupMap = new Map<number, typeof allowedModels>();
        for (const model of allowedModels) {
            const mult = model.multiplier ?? 1;
            const existing = groupMap.get(mult) || [];
            existing.push(model);
            groupMap.set(mult, existing);
        }

        const groups: TierGroup[] = [];
        for (const [multiplier, models] of groupMap) {
            const tier = getTierDisplay(multiplier);
            // Sort by priority within tier
            models.sort((a, b) => a.priority - b.priority);
            groups.push({
                multiplier,
                label: tier.label,
                description: tier.description,
                primaryModelId: models[0].id,
                allModelIds: models.map((m) => m.id),
                badges: models.map((m) => m.badge).filter(Boolean) as string[],
            });
        }

        // Sort tiers by multiplier ascending
        groups.sort((a, b) => a.multiplier - b.multiplier);
        return groups;
    }, [allowedModels]);

    // Client-side only rendering for portal
    useEffect(() => {
        setMounted(true);
    }, []);

    // Calculate dropdown position when opened
    useEffect(() => {
        if (isOpen && triggerRef.current) {
            const updatePosition = () => {
                const rect = triggerRef.current!.getBoundingClientRect();
                setDropdownPosition({
                    top: rect.top - 8,
                    left: rect.left,
                });
            };
            updatePosition();
            window.addEventListener('scroll', updatePosition, true);
            window.addEventListener('resize', updatePosition);
            return () => {
                window.removeEventListener('scroll', updatePosition, true);
                window.removeEventListener('resize', updatePosition);
            };
        }
    }, [isOpen]);

    // Close dropdown when clicking outside
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            const target = event.target as Node;
            const clickedTrigger = triggerRef.current?.contains(target);
            const clickedDropdown = dropdownRef.current?.contains(target);
            if (!clickedTrigger && !clickedDropdown) {
                setIsOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // Keyboard navigation
    useEffect(() => {
        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setIsOpen(false);
            }
            if (isOpen && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
                event.preventDefault();
                const buttons = dropdownRef.current?.querySelectorAll('[role="option"]');
                if (buttons && buttons.length > 0) {
                    const focused = document.activeElement;
                    const currentIndex = Array.from(buttons).indexOf(focused as Element);
                    const nextIndex = event.key === "ArrowDown"
                        ? (currentIndex + 1) % buttons.length
                        : (currentIndex - 1 + buttons.length) % buttons.length;
                    (buttons[nextIndex] as HTMLElement).focus();
                }
            }
        }
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [isOpen]);

    const handleSelectAuto = () => {
        setSelectedTier(null, 1, defaultAutoModelId ? [defaultAutoModelId] : []);
        setIsOpen(false);
    };

    const handleSelectTier = (tier: TierGroup) => {
        setSelectedTier(tier.primaryModelId, tier.multiplier, tier.allModelIds);
        setIsOpen(false);
    };

    // Get display label for trigger button
    const getDisplayLabel = () => {
        if (selectedModelId === "auto") {
            return "Auto";
        }
        if (selectedModelId) {
            // Find the tier this model belongs to
            const tier = tierGroups.find((t) => t.allModelIds.includes(selectedModelId));
            if (tier) return tier.label;
        }
        // No explicit selection — resolve from the current multiplier (default 1x = Quick)
        const fallback = getTierDisplay(selectedMultiplier);
        return fallback.label;
    };

    // Show skeleton while loading
    if (loading) {
        return (
            <div className={cn("flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 border border-border/60 bg-background", className)}>
                <div className="h-3 w-3 rounded bg-muted animate-pulse" />
                <div className="h-3 w-12 rounded bg-muted animate-pulse" />
                <div className="h-3 w-3 rounded bg-muted animate-pulse" />
            </div>
        );
    }

    if (allowedModels.length === 0 && !defaultAutoModelId) {
        return null;
    }

    const isAutoSelected = selectedModelId === "auto";

    const dropdownContent = isOpen && mounted && (
        <div
            ref={dropdownRef}
            className={cn(
                "fixed z-50 min-w-[260px] max-w-[320px]",
                "rounded-xl border border-border bg-card",
                "shadow-xl",
                "animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-2"
            )}
            style={{
                top: `${dropdownPosition.top}px`,
                left: `${dropdownPosition.left}px`,
                transform: 'translateY(-100%)',
            }}
            role="listbox"
        >
            <div className="p-1 max-h-[360px] overflow-y-auto model-selector-dropdown">
                {/* Auto option */}
                {defaultAutoModelId && (
                    <button
                        type="button"
                        onClick={handleSelectAuto}
                        className={cn(
                            "flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm",
                            "hover:bg-muted/50 focus:bg-muted/50 focus:outline-none",
                            isAutoSelected && "bg-primary/10"
                        )}
                        role="option"
                        aria-selected={isAutoSelected}
                    >
                        <div className="flex h-5 w-5 items-center justify-center rounded bg-gradient-to-br from-amber-400 to-orange-500">
                            <Sparkles className="h-3 w-3 text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="font-medium">Auto</div>
                            <div className="text-xs text-muted-foreground truncate">
                                Uses your plan&apos;s default model
                            </div>
                        </div>
                        {isAutoSelected && (
                            <Check className="h-4 w-4 text-primary shrink-0" />
                        )}
                    </button>
                )}

                {/* Divider */}
                {defaultAutoModelId && tierGroups.length > 0 && (
                    <div className="my-1 border-t border-border/60" />
                )}

                {/* Tier options */}
                {tierGroups.map((tier) => {
                    const isSelected = !isAutoSelected && (
                        selectedModelId
                            ? tier.allModelIds.includes(selectedModelId)
                            : tier.multiplier === selectedMultiplier
                    );
                    return (
                        <button
                            key={tier.multiplier}
                            type="button"
                            onClick={() => handleSelectTier(tier)}
                            className={cn(
                                "flex w-full items-center gap-2 rounded-md px-2.5 py-2.5 text-left text-sm",
                                "hover:bg-muted/50 focus:bg-muted/50 focus:outline-none",
                                isSelected && "bg-primary/10"
                            )}
                            role="option"
                            aria-selected={isSelected}
                        >
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                    <span className="font-medium">{tier.label}</span>
                                    <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                                        {tier.multiplier}x credits
                                    </span>
                                    {tier.badges.map((badge, i) => (
                                        <span
                                            key={i}
                                            className="rounded-full bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400"
                                        >
                                            {badge}
                                        </span>
                                    ))}
                                </div>
                                <div className="text-xs text-muted-foreground mt-0.5">
                                    {tier.description}
                                </div>
                                {/* Show raw model strings only for Ultimate plan users */}
                                {userPlan === "ultimate" && (
                                    <div className="text-[10px] text-muted-foreground/60 mt-0.5 truncate">
                                        {tier.allModelIds.join(", ")}
                                    </div>
                                )}
                            </div>
                            {isSelected && (
                                <Check className="h-4 w-4 text-primary shrink-0" />
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );

    return (
        <>
            <button
                ref={triggerRef}
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                disabled={disabled}
                className={cn(
                    "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors",
                    "border border-border/60 bg-background hover:bg-muted/50",
                    "focus:outline-none focus:ring-2 focus:ring-primary/30",
                    disabled && "opacity-50 cursor-not-allowed",
                    className
                )}
                aria-haspopup="listbox"
                aria-expanded={isOpen}
            >
                <Sparkles className="h-3 w-3 text-muted-foreground" />
                <span className="max-w-[120px] truncate">{getDisplayLabel()}</span>
                <ChevronDown className={cn(
                    "h-3 w-3 text-muted-foreground transition-transform",
                    isOpen && "rotate-180"
                )} />
            </button>
            {mounted && createPortal(dropdownContent, document.body)}
        </>
    );
}
