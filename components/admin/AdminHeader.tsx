"use client";

import { useEffect, useState } from "react";
import { Moon, Sun, LogOut } from "lucide-react";

type Theme = "dark" | "light";

export function AdminHeader() {
  const [theme, setTheme] = useState<Theme>("dark");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const stored = localStorage.getItem("theme") as Theme | null;
    const initial = stored ?? "dark";
    setTheme(initial);
    document.documentElement.classList.remove("light", "dark");
    document.documentElement.classList.add(initial);
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    localStorage.setItem("theme", next);
    document.documentElement.classList.remove("light", "dark");
    document.documentElement.classList.add(next);
  };

  return (
    <header className="flex h-14 shrink-0 items-center justify-end gap-2 border-b border-border bg-card px-4">
      {mounted && (
        <button
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background text-foreground transition-all duration-200 hover:bg-muted hover:scale-105 active:scale-95"
        >
          <span className="transition-transform duration-200">
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </span>
        </button>
      )}
      <form action="/api/logout" method="POST">
        <button
          type="submit"
          className="flex h-9 items-center gap-2 rounded-full border border-border bg-background px-3 text-sm font-medium text-muted-foreground transition-all duration-200 hover:bg-muted hover:text-foreground hover:scale-105 active:scale-95"
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </form>
    </header>
  );
}
