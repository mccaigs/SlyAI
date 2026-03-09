"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { SlidersHorizontal, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/stores/chat-store";
import { CHAT_TOOLS } from "@/components/chat/chat-tools";

interface ToolsMenuProps {
  disabled?: boolean;
}

export function ToolsMenu({ disabled }: ToolsMenuProps) {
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

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  const handleSelect = (toolId: string) => {
    setSelectedTool(toolId === selectedTool ? null : toolId);
    setIsOpen(false);
  };

  const getActiveTool = () => {
    return CHAT_TOOLS.find((t) => t.id === selectedTool);
  };

  const activeTool = getActiveTool();

  const dropdownContent = isOpen && mounted && (
    <div
      ref={dropdownRef}
      className={cn(
        "fixed z-50 min-w-[280px]",
        "rounded-xl border border-border bg-card/95 backdrop-blur-sm",
        "shadow-xl",
        "animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-2"
      )}
      style={{
        top: `${dropdownPosition.top}px`,
        left: `${dropdownPosition.left}px`,
        transform: 'translateY(-100%)',
      }}
      role="menu"
    >
      <div className="p-1.5 max-h-[400px] overflow-y-auto">
        {CHAT_TOOLS.map((tool) => (
          <button
            key={tool.id}
            type="button"
            onClick={() => handleSelect(tool.id)}
            className={cn(
              "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm",
              "hover:bg-muted/80 focus:bg-muted/80 focus:outline-none transition-colors",
              selectedTool === tool.id && "bg-primary/10"
            )}
            role="menuitem"
          >
            <div className={cn(
              "flex h-9 w-9 items-center justify-center rounded-lg",
              selectedTool === tool.id ? "bg-primary/20" : "bg-muted"
            )}>
              <tool.icon className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-medium truncate">{tool.name}</div>
              <div className="text-xs text-muted-foreground truncate">
                {tool.description}
              </div>
            </div>
            {selectedTool === tool.id && (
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
          "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
          "border border-border/60 bg-background hover:bg-muted/50",
          "focus:outline-none focus:ring-2 focus:ring-primary/30",
          disabled && "opacity-50 cursor-not-allowed",
          activeTool && "border-primary/40 bg-primary/5"
        )}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        title="Select tool"
      >
        <SlidersHorizontal className="h-4 w-4" />
        <span className="hidden sm:inline">
          {activeTool ? activeTool.name : "Tools"}
        </span>
      </button>
      {mounted && createPortal(dropdownContent, document.body)}
    </>
  );
}
