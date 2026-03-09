"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/stores/chat-store";
import { CHAT_TOOLS } from "@/components/chat/chat-tools";

interface ToolSelectorProps {
  disabled?: boolean;
  className?: string;
}

export function ToolSelector({ disabled, className }: ToolSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0 });

  const { selectedTool, setSelectedTool } = useChatStore();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen || !triggerRef.current) return;

    const updatePosition = () => {
      const rect = triggerRef.current!.getBoundingClientRect();
      setDropdownPosition({
        top: rect.top - 8,
        left: rect.left,
      });
    };

    updatePosition();
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [isOpen]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      const clickedTrigger = triggerRef.current?.contains(target);
      const clickedDropdown = dropdownRef.current?.contains(target);
      if (!clickedTrigger && !clickedDropdown) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleSelect = (toolId: string) => {
    setSelectedTool(selectedTool === toolId ? null : toolId);
    setIsOpen(false);
  };

  const activeTool = CHAT_TOOLS.find((tool) => tool.id === selectedTool);

  const dropdownContent = isOpen && mounted && (
    <div
      ref={dropdownRef}
      className={cn(
        "fixed z-50 min-w-[260px] max-w-[300px]",
        "rounded-xl border border-border bg-card",
        "shadow-xl",
        "animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-2"
      )}
      style={{
        top: `${dropdownPosition.top}px`,
        left: `${dropdownPosition.left}px`,
        transform: "translateY(-100%)",
      }}
      role="listbox"
    >
      <div className="max-h-[320px] overflow-y-auto p-1">
        {CHAT_TOOLS.map((tool) => (
          <button
            key={tool.id}
            type="button"
            onClick={() => handleSelect(tool.id)}
            className={cn(
              "flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm",
              "hover:bg-muted/50 focus:bg-muted/50 focus:outline-none",
              selectedTool === tool.id && "bg-primary/10"
            )}
            role="option"
            aria-selected={selectedTool === tool.id}
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted">
              <tool.icon className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{tool.name}</div>
              <div className="truncate text-xs text-muted-foreground">
                {tool.description}
              </div>
            </div>
            {selectedTool === tool.id && (
              <Check className="h-4 w-4 shrink-0 text-primary" />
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
          "flex items-center gap-2 rounded-lg border border-border/60 bg-background px-3 py-2 text-xs font-medium transition-colors",
          "hover:bg-muted/50 focus:outline-none focus:ring-2 focus:ring-primary/30",
          disabled && "cursor-not-allowed opacity-50",
          className
        )}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        {activeTool ? (
          <activeTool.icon className="h-3.5 w-3.5" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        )}
        <span className="max-w-[120px] truncate">
          {activeTool ? activeTool.name : "Tools"}
        </span>
        <ChevronDown
          className={cn(
            "h-3 w-3 text-muted-foreground transition-transform",
            isOpen && "rotate-180"
          )}
        />
      </button>
      {mounted && createPortal(dropdownContent, document.body)}
    </>
  );
}
