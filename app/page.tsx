import { LogOut, User } from "lucide-react";
import { StudentlyLogo } from "@/components/icons/studently-logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import Link from "next/link";
import { auth, signOut } from "@/lib/auth";
import { Hero } from "@/components/home/hero";

export default async function HomePage() {
  const session = await auth();

  return (
    <div className="flex min-h-screen w-full min-w-0 flex-col overflow-x-hidden bg-background">
      {/* Top nav */}
      <header className="flex shrink-0 items-center justify-between px-4 py-3 sm:px-6 sm:py-4">
        <div className="flex items-center gap-2 text-base font-semibold text-foreground sm:text-lg">
          <StudentlyLogo className="h-6 w-8 sm:h-7 sm:w-10" />
          <span className="hidden xs:inline">StudentlyAI</span>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <ThemeToggle />
          {session?.user ? (
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="hidden items-center gap-2 text-sm text-foreground sm:flex">
                <User className="h-4 w-4" />
                <span className="hidden md:inline">{session.user.email}</span>
              </div>
              <Link
                href="/chat"
                className="rounded-lg bg-accent px-2.5 py-1.5 text-xs font-medium text-accent-foreground hover:bg-accent/90 sm:px-3 sm:py-2 sm:text-sm"
              >
                Open App
              </Link>
              <form
                action={async () => {
                  "use server";
                  await signOut({ redirectTo: "/" });
                }}
              >
                <button
                  type="submit"
                  className="flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground sm:px-3 sm:py-2 sm:text-sm"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </form>
            </div>
          ) : (
            <Link href="/login" className="btn-signin text-xs sm:text-sm">
              Sign in
            </Link>
          )}
        </div>
      </header>

      {/* Hero */}
      <main className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
        <Hero />
      </main>
    </div>
  );
}
