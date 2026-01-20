"use client";

import { cn } from "@/lib/utils";
import React from "react";

interface MobileMenuItemProps {
  icon: React.ElementType;
  label: string;
  active: boolean;
  onClick: () => void;
}

export const MobileMenuItem = ({ icon: Icon, label, active, onClick }: MobileMenuItemProps) => (
  <button
    type="button"
    onClick={onClick}
    className={cn(
      "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
      active
        ? "bg-primary/10 text-primary"
        : "text-muted-foreground hover:bg-muted hover:text-foreground"
    )}
  >
    <Icon className={cn("h-4 w-4", active && "text-primary")} />
    {label}
    {active && <div className="ml-auto h-1.5 w-1.5 rounded-full bg-primary" />}
  </button>
);
