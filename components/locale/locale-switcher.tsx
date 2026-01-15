"use client";

import { useState, useTransition } from "react";
import { Globe, Check, ChevronDown } from "lucide-react";
import { SUPPORTED_LOCALES, localeNames, localeFlags, type Locale } from "@/i18n";
import { useTranslations } from "next-intl";

// Filter out base "en" - users should select a specific variant like en-GB, en-US
const SELECTABLE_LOCALES = SUPPORTED_LOCALES.filter(l => l !== "en");

interface LocaleSwitcherProps {
  currentLocale: string;
}

export function LocaleSwitcher({ currentLocale }: LocaleSwitcherProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [selectedLocale, setSelectedLocale] = useState<Locale>(
    currentLocale as Locale
  );
  const t = useTranslations("locale");

  const handleLocaleChange = async (locale: Locale) => {
    setSelectedLocale(locale);
    setIsOpen(false);

    startTransition(async () => {
      // Set cookie
      document.cookie = `NEXT_LOCALE=${locale};path=/;max-age=${60 * 60 * 24 * 365};samesite=lax`;

      // Save to database if logged in
      try {
        await fetch("/api/settings/locale", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ locale }),
        });
      } catch (error) {
        // Silently fail for non-authenticated users
        console.debug("Locale not saved to DB (user may not be authenticated)");
      }

      // Reload to apply new locale
      window.location.reload();
    });
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        disabled={isPending}
        className="flex h-9 items-center gap-2 rounded-lg px-3 text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50"
        aria-label={t("changeLanguage")}
      >
        <Globe className="h-4 w-4" />
        <span className="hidden sm:inline">
          {localeFlags[selectedLocale]} {localeNames[selectedLocale]}
        </span>
        <span className="sm:hidden">{localeFlags[selectedLocale]}</span>
        <ChevronDown className="h-3 w-3" />
      </button>

      {isOpen && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />

          {/* Dropdown */}
          <div className="absolute right-0 top-full z-50 mt-2 w-56 rounded-xl border border-border bg-card p-1 shadow-lg">
            <div className="max-h-80 overflow-y-auto themable-scroll">
              {SELECTABLE_LOCALES.map((locale) => (
                <button
                  key={locale}
                  type="button"
                  onClick={() => handleLocaleChange(locale)}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition ${selectedLocale === locale
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                >
                  <span className="flex items-center gap-2">
                    <span className="text-base">{localeFlags[locale]}</span>
                    <span>{localeNames[locale]}</span>
                  </span>
                  {selectedLocale === locale && (
                    <Check className="h-4 w-4 text-primary" />
                  )}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
