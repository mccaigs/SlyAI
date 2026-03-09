import { MarketingLogo } from "@/components/marketing/marketing-logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { LocaleSwitcher } from "@/components/locale/locale-switcher";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { getLocale } from "next-intl/server";
import { getTranslations } from "next-intl/server";

import { MobileNav } from "@/components/marketing/mobile-nav";

export const dynamic = "force-dynamic";

export default async function PublicLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    // i18n flag is now set in (locale)/layout.tsx
    let session = null;
    try {
        session = await auth();
    } catch {
        // Handle JWT errors gracefully (e.g., invalid/expired tokens)
        // Treat as no session rather than redirecting
        session = null;
    }
    const locale = await getLocale();
    const t = await getTranslations("nav");

    // NextIntlClientProvider is inherited from (locale)/layout.tsx
    return (
        <div className="flex min-h-screen w-full min-w-0 flex-col overflow-x-hidden bg-background">
                {/* Top nav */}
                <header className="flex shrink-0 items-center justify-between px-4 py-3 sm:px-6 sm:py-4">
                    <div className="flex items-center gap-2 text-base font-semibold text-foreground sm:text-lg">
                        <MarketingLogo />
                    </div>
                    
                    {/* Desktop Navigation */}
                    <div className="hidden items-center gap-4 sm:gap-6 md:flex">
                        <nav className="flex items-center gap-4 text-sm font-medium sm:gap-6">
                            <Link
                                href="/pricing"
                                className="text-muted-foreground transition-colors hover:text-foreground"
                            >
                                {t("pricing")}
                            </Link>
                            <Link
                                href="/docs"
                                className="text-muted-foreground transition-colors hover:text-foreground"
                            >
                                Docs
                            </Link>
                            <LocaleSwitcher currentLocale={locale} />
                            {session?.userId && (
                                <Link
                                    href="/chat"
                                    className="rounded-lg bg-gradient-to-br from-orange-500 to-orange-600 px-3 py-1.5 text-xs font-semibold text-white shadow-[0_0_15px_rgba(249,115,22,0.3)] transition-all hover:scale-[1.02] hover:shadow-[0_0_20px_rgba(249,115,22,0.4)] active:scale-[0.98] sm:px-4 sm:py-2 sm:text-sm"
                                >
                                    {t("openApp")}
                                </Link>
                            )}
                            {session?.userId ? (
                                <form action="/api/logout" method="POST">
                                    <button
                                        type="submit"
                                        className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground transition-all hover:bg-muted hover:text-foreground sm:px-4 sm:py-2 sm:text-sm"
                                    >
                                        {t("logout")}
                                    </button>
                                </form>
                            ) : (
                                <Link
                                    href="/login"
                                    className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground transition-all hover:bg-muted hover:text-foreground sm:px-4 sm:py-2 sm:text-sm"
                                >
                                    {t("login")}
                                </Link>
                            )}
                        </nav>
                        <ThemeToggle />
                    </div>

                    {/* Mobile Navigation */}
                    <MobileNav currentLocale={locale} isLoggedIn={!!session?.userId} />
                </header>

                <main className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
                    {children}
                </main>

                {/* Footer */}
                <footer className="border-t border-border bg-card/50 px-4 py-6 sm:px-6">
                    <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 sm:flex-row sm:justify-between">
                        <p className="text-xs text-muted-foreground">
                            &copy; {new Date().getFullYear()} StudentlyAI. All rights reserved.
                        </p>
                        <nav className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                            <Link href="/pricing" className="transition-colors hover:text-foreground">
                                Pricing
                            </Link>
                            <Link href="/docs" className="transition-colors hover:text-foreground">
                                Docs
                            </Link>
                            <Link href="/changelog" className="transition-colors hover:text-foreground">
                                Changelog
                            </Link>
                            <Link href="/privacy" className="transition-colors hover:text-foreground">
                                Privacy
                            </Link>
                            <Link href="/terms" className="transition-colors hover:text-foreground">
                                Terms
                            </Link>
                            <Link href="/contact" className="transition-colors hover:text-foreground">
                                Contact
                            </Link>
                        </nav>
                    </div>
                </footer>
            </div>
    );
}
