"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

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

  const fullLogoSrc = theme === "dark" 
    ? "/full-studentlyai-logo-dark.svg" 
    : "/full-studentlyai-logo-light.svg";

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      className={`
        relative flex items-center justify-center rounded-xl
        transition-colors duration-150 ease-out
        hover:bg-muted
        motion-reduce:transition-none
        ${collapsed ? "h-11 w-11" : "h-11 px-2"}
      `}
    >
      {/* Cap icon - visible when collapsed */}
      <div
        className={`
          absolute inset-0 flex items-center justify-center
          transition-[opacity,transform] duration-150 ease-out
          motion-reduce:transition-none
          ${collapsed ? "opacity-100 scale-100" : "opacity-0 scale-90 pointer-events-none"}
        `}
      >
        <Image
          src="/cap-icon.svg"
          alt=""
          width={24}
          height={24}
          priority
          className="h-6 w-6"
        />
      </div>

      {/* Full logo - visible when expanded */}
      <div
        className={`
          flex items-center
          transition-[opacity,transform] duration-150 ease-out
          motion-reduce:transition-none
          ${collapsed ? "opacity-0 scale-95 pointer-events-none" : "opacity-100 scale-100"}
        `}
      >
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
          <span className="text-sm font-semibold text-foreground">StudentlyAI</span>
        )}
      </div>
    </button>
  );
}
