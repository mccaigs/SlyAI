"use client";

import { useState, useRef, useEffect, useCallback, type ReactNode } from "react";
import { createPortal } from "react-dom";

interface SidebarTooltipProps {
  label: string;
  enabled: boolean;
  children: ReactNode;
}

/**
 * Lightweight tooltip for collapsed sidebar items.
 * Uses a portal so the tooltip escapes overflow-hidden containers.
 * Shows a label to the right of the icon on hover with a small delay.
 * Only active when `enabled` is true (i.e. sidebar is collapsed).
 */
export function SidebarTooltip({ label, enabled, children }: SidebarTooltipProps) {
  const [visible, setVisible] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const updatePosition = useCallback(() => {
    if (!wrapperRef.current) return;
    const rect = wrapperRef.current.getBoundingClientRect();
    setCoords({
      top: rect.top + rect.height / 2,
      left: rect.right + 8,
    });
  }, []);

  const showTooltip = () => {
    if (!enabled) return;
    timeoutRef.current = setTimeout(() => {
      updatePosition();
      setVisible(true);
    }, 200);
  };

  const hideTooltip = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    setVisible(false);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  // Hide if tooltip gets disabled while visible
  useEffect(() => {
    if (!enabled) {
      setVisible(false);
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    }
  }, [enabled]);

  return (
    <div
      ref={wrapperRef}
      onMouseEnter={showTooltip}
      onMouseLeave={hideTooltip}
      onFocus={showTooltip}
      onBlur={hideTooltip}
    >
      {children}
      {enabled && visible && coords && createPortal(
        <div
          role="tooltip"
          className="fixed z-[9999] whitespace-nowrap rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground shadow-md pointer-events-none"
          style={{
            top: coords.top,
            left: coords.left,
            transform: "translateY(-50%)",
          }}
        >
          {label}
        </div>,
        document.body
      )}
    </div>
  );
}
