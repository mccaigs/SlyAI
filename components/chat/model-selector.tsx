"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Sparkles, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/stores/chat-store";

interface AllowedModel {
    id: string;
    name: string;
    description?: string | null;
    capabilities?: {
        reasoning?: boolean;
        vision?: boolean;
        tools?: boolean;
    };
}

interface ModelSelectorProps {
    disabled?: boolean;
    className?: string;
}

export function ModelSelector({ disabled, className }: ModelSelectorProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [allowedModels, setAllowedModels] = useState<AllowedModel[]>([]);
    const [defaultAutoModelId, setDefaultAutoModelId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [mounted, setMounted] = useState(false);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0 });
    
    const { selectedModelId, setSelectedModelId } = useChatStore();

    // Client-side only rendering for portal
    useEffect(() => {
        setMounted(true);
    }, []);

    // Fetch allowed models on mount
    useEffect(() => {
        async function fetchModels() {
            try {
                const response = await fetch("/api/user/models");
                if (response.ok) {
                    const data = await response.json();
                    setAllowedModels(data.allowedModels || []);
                    setDefaultAutoModelId(data.defaultAutoModelId);
                }
            } catch (err) {
                console.error("Failed to fetch models:", err);
            } finally {
                setLoading(false);
            }
        }
        fetchModels();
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

    // Keyboard navigation for dropdown
    useEffect(() => {
        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setIsOpen(false);
            }
            // Arrow keys only when open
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

    const handleSelect = (modelId: string | null) => {
        setSelectedModelId(modelId);
        setIsOpen(false);
    };

    // Get display name for current selection
    const getDisplayName = () => {
        if (!selectedModelId || selectedModelId === "auto") {
            return "Auto";
        }
        const model = allowedModels.find(m => m.id === selectedModelId);
        return model?.name || "Auto";
    };

    // Show skeleton while loading - no text flash
    if (loading) {
        return (
            <div className={cn("flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 border border-border/60 bg-background", className)}>
                <div className="h-3 w-3 rounded bg-muted animate-pulse" />
                <div className="h-3 w-12 rounded bg-muted animate-pulse" />
                <div className="h-3 w-3 rounded bg-muted animate-pulse" />
            </div>
        );
    }

    // If no models and no default, show nothing (plan has no models configured)
    if (allowedModels.length === 0 && !defaultAutoModelId) {
        return null;
    }

    const dropdownContent = isOpen && mounted && (
        <div
            ref={dropdownRef}
            className={cn(
                "fixed z-50 min-w-[180px] max-w-[240px]",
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
                    <div className="p-1 max-h-[280px] overflow-y-auto">
                        {/* Auto option - always first */}
                        {defaultAutoModelId && (
                            <button
                                type="button"
                                onClick={() => handleSelect(null)}
                                className={cn(
                                    "flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm",
                                    "hover:bg-muted/50 focus:bg-muted/50 focus:outline-none",
                                    (!selectedModelId || selectedModelId === "auto") && "bg-primary/10"
                                )}
                                role="option"
                                aria-selected={!selectedModelId || selectedModelId === "auto"}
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
                                {(!selectedModelId || selectedModelId === "auto") && (
                                    <Check className="h-4 w-4 text-primary shrink-0" />
                                )}
                            </button>
                        )}

                        {/* Divider if we have both Auto and models */}
                        {defaultAutoModelId && allowedModels.length > 0 && (
                            <div className="my-1 border-t border-border/60" />
                        )}

                        {/* Model options */}
                        {allowedModels.map(model => (
                            <button
                                key={model.id}
                                type="button"
                                onClick={() => handleSelect(model.id)}
                                className={cn(
                                    "flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm",
                                    "hover:bg-muted/50 focus:bg-muted/50 focus:outline-none",
                                    selectedModelId === model.id && "bg-primary/10"
                                )}
                                role="option"
                                aria-selected={selectedModelId === model.id}
                            >
                                <div className="flex-1 min-w-0">
                                    <div className="font-medium truncate">{model.name}</div>
                                    {model.capabilities && (
                                        <div className="flex gap-1 mt-0.5">
                                            {model.capabilities.reasoning && (
                                                <span className="text-[10px] px-1 rounded bg-purple-500/10 text-purple-600">
                                                    Think
                                                </span>
                                            )}
                                            {model.capabilities.vision && (
                                                <span className="text-[10px] px-1 rounded bg-emerald-500/10 text-emerald-600">
                                                    Vision
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </div>
                                {selectedModelId === model.id && (
                                    <Check className="h-4 w-4 text-primary shrink-0" />
                                )}
                            </button>
                        ))}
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
                <span className="max-w-[100px] truncate">{getDisplayName()}</span>
                <ChevronDown className={cn(
                    "h-3 w-3 text-muted-foreground transition-transform",
                    isOpen && "rotate-180"
                )} />
            </button>
            {mounted && createPortal(dropdownContent, document.body)}
        </>
    );
}
