"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X, ChevronUp, LogOut, CreditCard, HelpCircle, User, UserCog } from "lucide-react";
import Link from "next/link";
import { PrimarySidebar } from "@/components/sidebar/primary-sidebar";
import { SidebarLogo } from "@/components/sidebar/sidebar-logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { LocaleSwitcher } from "@/components/locale/locale-switcher";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { AppFooter } from "@/components/footer/app-footer";
import { OnboardingBanner } from "@/components/onboarding/onboarding-banner";
import { useTranslations } from "next-intl";

interface AppShellProps {
  children: React.ReactNode;
  user?: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
    planName?: string | null;
  };
  locale?: string;
  onboardingCompleted?: boolean;
}

export function AppShell({ children, user, locale = "en-GB", onboardingCompleted = true }: AppShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const t = useTranslations("nav");

  const initials = user?.name
    ? user.name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
    : user?.email?.slice(0, 2).toUpperCase() ?? "U";

  const displayName = user?.name || user?.email?.split("@")[0] || "User";

  const AccountBlock = ({ collapsed }: { collapsed?: boolean }) => {
    if (!user) return null;

    const planName = user.planName || "Free";

    if (collapsed) {
      return (
        <button
          type="button"
          onClick={() => setAccountOpen((v) => !v)}
          className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-xs font-medium text-foreground">
            {user.image ? (
              <img
                src={user.image}
                alt={displayName}
                className="h-8 w-8 rounded-full object-cover"
              />
            ) : (
              initials
            )}
          </div>
        </button>
      );
    }

    return (
      <div className="relative">
        <button
          type="button"
          onClick={() => setAccountOpen((v) => !v)}
          className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-muted"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-foreground">
            {user.image ? (
              <img
                src={user.image}
                alt={displayName}
                className="h-8 w-8 rounded-full object-cover"
              />
            ) : (
              initials
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">
              {displayName}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {planName}
            </p>
          </div>
          <ChevronUp
            className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${accountOpen ? "" : "rotate-180"
              }`}
          />
        </button>

        <AnimatePresence>
          {accountOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setAccountOpen(false)}
              />
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.15 }}
                className="absolute bottom-full left-0 right-0 z-50 mb-2 rounded-xl border border-border bg-background p-1 shadow-lg"
              >
                <Link
                  href={"/settings/profile" as any}
                  className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-foreground transition hover:bg-muted"
                  onClick={() => setAccountOpen(false)}
                >
                  <UserCog className="h-4 w-4 text-muted-foreground" />
                  Profile
                </Link>
                <Link
                  href="/settings"
                  className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-foreground transition hover:bg-muted"
                  onClick={() => setAccountOpen(false)}
                >
                  <User className="h-4 w-4 text-muted-foreground" />
                  {t("settings")}
                </Link>
                <Link
                  href="/pricing"
                  className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-foreground transition hover:bg-muted"
                  onClick={() => setAccountOpen(false)}
                >
                  <CreditCard className="h-4 w-4 text-muted-foreground" />
                  {t("pricing")}
                </Link>
                <Link
                  href="/help"
                  className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-foreground transition hover:bg-muted"
                  onClick={() => setAccountOpen(false)}
                >
                  <HelpCircle className="h-4 w-4 text-muted-foreground" />
                  {t("help")}
                </Link>
                <div className="my-1 border-t border-border" />
                <form action="/api/logout" method="POST">
                  <button
                    type="submit"
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-foreground transition hover:bg-muted"
                  >
                    <LogOut className="h-4 w-4 text-muted-foreground" />
                    {t("logout")}
                  </button>
                </form>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    );
  };

  return (
    <div className="flex h-screen w-full min-w-0 overflow-hidden bg-background text-foreground">
      {/* Desktop sidebar */}
      <motion.aside
        className="hidden shrink-0 md:flex md:flex-col bg-background"
        animate={{ width: sidebarOpen ? 260 : 72 }}
        initial={false}
        transition={{ type: "spring", stiffness: 260, damping: 30 }}
        style={{ minWidth: sidebarOpen ? 260 : 72 }}
      >
        <div className="shrink-0 px-2">
          <SidebarLogo collapsed={!sidebarOpen} onToggle={() => setSidebarOpen((v) => !v)} />
        </div>
        <div className="flex-1 overflow-y-auto overflow-x-hidden px-2 themable-scroll">
          <PrimarySidebar collapsed={!sidebarOpen} />
        </div>
        <div className="shrink-0 px-2 pb-3 pt-2">
          <AccountBlock collapsed={!sidebarOpen} />
        </div>
      </motion.aside>

      {/* Mobile sidebar overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black/50 md:hidden"
              onClick={() => setMobileOpen(false)}
            />
            {/* Sidebar */}
            <motion.aside
              className="fixed inset-y-0 left-0 z-50 flex w-[280px] max-w-[85vw] flex-col bg-background md:hidden"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
            >
              <div className="flex shrink-0 items-center">
                <SidebarLogo collapsed={false} onToggle={() => setMobileOpen(false)} />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="mr-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                  <X className="h-5 w-5 text-current" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto overflow-x-hidden px-2 themable-scroll">
                <PrimarySidebar />
              </div>
              <div className="shrink-0 px-2 pb-3 pt-2">
                <AccountBlock />
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main content */}
      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top bar with toggle on mobile */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 px-4 md:hidden">
          <div className="flex items-center gap-3">
            <SidebarLogo collapsed={false} onToggle={() => setMobileOpen(true)} />
          </div>
          <div className="flex items-center gap-2">
            <LocaleSwitcher currentLocale={locale} />
            <ThemeToggle />
          </div>
        </header>

        {/* Desktop header with theme toggle and locale switcher */}
        <header className="hidden h-14 shrink-0 items-center justify-end gap-3 px-4 md:flex">
          <LocaleSwitcher currentLocale={locale} />
          <ThemeToggle />
        </header>

        <OnboardingBanner onboardingCompleted={onboardingCompleted} />
        <main className="flex-1 overflow-y-auto overflow-x-hidden themable-scroll">{children}</main>
      </div>
    </div>
  );
}
