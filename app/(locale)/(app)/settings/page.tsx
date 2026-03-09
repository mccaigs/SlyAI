"use client";

import { useState } from "react";
import { Cog, Globe } from "lucide-react";
import { useLocale } from "next-intl";
import { useRouter, usePathname } from "next/navigation";
import { SUPPORTED_LOCALES, localeNames, type Locale } from "@/i18n";
import { ProfileSection } from "@/components/settings/profile-section";
import { AccountSection } from "@/components/settings/account-section";
import { AIPreferencesSection } from "@/components/settings/ai-preferences";
import { WritingStyleSection } from "@/components/settings/writing-style-section";
import { AcademicIntegritySection } from "@/components/settings/academic-integrity";

export default function SettingsPage() {
  const currentLocale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [isLoading, setIsLoading] = useState(false);

  const handleLocaleChange = (locale: string) => {
    setIsLoading(true);
    // URL-based locale switching only — no server persistence
    const newPath = pathname.replace(`/${currentLocale}`, `/${locale}`);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    router.push(newPath as any);
    router.refresh();
    setIsLoading(false);
  };

  return (
    <div className="flex flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto w-full max-w-screen-xl space-y-6">
        <div>
          <h1 className="text-xl font-semibold text-foreground sm:text-2xl flex items-center gap-2">
            <Cog className="h-6 w-6" />
            Settings
          </h1>
          <p className="mt-1 text-sm text-muted-foreground sm:text-base">
            Manage your preferences and account settings.
          </p>
        </div>

        {/* Profile */}
        <ProfileSection />

        {/* Account & Subscription */}
        <AccountSection />

        {/* Language */}
        <section className="rounded-xl border border-border bg-card p-6">
          <div className="flex items-center gap-2 mb-4">
            <Globe className="h-5 w-5 text-muted-foreground" />
            <h2 className="text-lg font-medium text-foreground">Language</h2>
          </div>
          <p className="text-sm text-muted-foreground mb-4">
            Select your preferred language for the interface.
          </p>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {SUPPORTED_LOCALES.filter((l) => l !== "en").map((locale) => (
              <button
                key={locale}
                onClick={() => handleLocaleChange(locale)}
                disabled={isLoading || locale === currentLocale}
                className={`flex items-center justify-between rounded-lg border px-4 py-3 text-left transition-colors ${
                  locale === currentLocale
                    ? "border-primary bg-primary/5"
                    : "border-border hover:bg-muted"
                }`}
              >
                <span className="text-sm font-medium">
                  {localeNames[locale as Locale]}
                </span>
                {locale === currentLocale && (
                  <span className="text-xs text-primary">Active</span>
                )}
              </button>
            ))}
          </div>
        </section>

        {/* AI Preferences */}
        <AIPreferencesSection />

        {/* Writing Style (Phase 12) */}
        <WritingStyleSection />

        {/* Academic Integrity & Privacy */}
        <AcademicIntegritySection />
      </div>
    </div>
  );
}
