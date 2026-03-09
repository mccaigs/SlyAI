"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { PanelLeftClose } from "lucide-react";

interface SidebarLogoProps {
  collapsed?: boolean;
  onToggle?: () => void;
}

export function SidebarLogo({ collapsed = false, onToggle }: SidebarLogoProps) {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);

    const getTheme = () => {
      return document.documentElement.classList.contains("light") ? "light" : "dark";
    };

    setTheme(getTheme());

    const observer = new MutationObserver(() => {
      setTheme(getTheme());
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => observer.disconnect();
  }, []);

  const fullLogoSrc =
    theme === "dark"
      ? "/full-studentlyai-logo-dark.svg"
      : "/full-studentlyai-logo-light.svg";

  /* ── Collapsed state: centred cap icon that re-expands the sidebar ── */
  if (collapsed) {
    return (
      <div className="h-14 w-full">
        <button
          type="button"
          onClick={onToggle}
          aria-label="Expand sidebar"
          className="flex items-center justify-center h-11 w-11 mx-auto rounded-xl transition-colors text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <Image
            src="/cap-icon.svg"
            alt=""
            width={20}
            height={20}
            priority
            className="h-5 w-5"
          />
        </button>
      </div>
    );
  }

  /* ── Expanded state: full logo left + collapse button right ── */
  return (
    <div className="flex h-14 w-full items-center justify-between px-3">
      {/* Full logo — not a button, just branding */}
      <div className="flex min-w-0 items-center">
        {mounted ? (
          <Image
            src={fullLogoSrc}
            alt="StudentlyAI"
            width={140}
            height={32}
            priority
            className="h-7 w-auto"
          />
        ) : (
          <span className="text-sm font-semibold text-foreground">
            StudentlyAI
          </span>
        )}
      </div>

      {/* Collapse button — subtle, like ChatGPT's sidebar toggle */}
      <button
        type="button"
        onClick={onToggle}
        aria-label="Collapse sidebar"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground"
      >
        <PanelLeftClose className="h-[18px] w-[18px]" />
      </button>
    </div>
  );
}
