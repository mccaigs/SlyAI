import Link from "next/link";
import { auth } from "@/lib/convex-auth-server";
import { StudentlyLogo } from "@/components/icons/studently-logo";

export const dynamic = "force-dynamic";

export default async function NotFound() {
    let session = null;
    try {
        session = await auth();
    } catch (error) {
        console.error("[Not Found] Auth error:", error);
        session = null;
    }
    const isLoggedIn = !!session?.user;

    return (
        <div className="flex min-h-screen w-full flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-white to-orange-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-800 px-4">
            {/* Decorative background elements */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
                <div className="absolute -left-1/4 -top-1/4 h-[600px] w-[600px] rounded-full bg-gradient-to-br from-orange-200/30 to-amber-100/20 blur-3xl dark:from-orange-900/20 dark:to-amber-900/10" />
                <div className="absolute -bottom-1/4 -right-1/4 h-[500px] w-[500px] rounded-full bg-gradient-to-tl from-blue-200/20 to-purple-100/20 blur-3xl dark:from-blue-900/10 dark:to-purple-900/10" />
            </div>

            {/* Content */}
            <div className="relative z-10 flex flex-col items-center text-center">
                {/* Logo */}
                <Link href="/" className="mb-8 flex items-center gap-3 transition-transform hover:scale-105">
                    <StudentlyLogo className="h-10 w-14" />
                    <span className="text-2xl font-bold text-foreground">StudentlyAI</span>
                </Link>

                {/* 404 illustration */}
                <div className="mb-6 flex items-center gap-2 text-8xl font-bold tracking-tight text-muted-foreground/20 sm:text-9xl">
                    <span className="animate-bounce" style={{ animationDelay: "0ms" }}>4</span>
                    <span className="animate-bounce" style={{ animationDelay: "100ms" }}>0</span>
                    <span className="animate-bounce" style={{ animationDelay: "200ms" }}>4</span>
                </div>

                {/* Friendly headline */}
                <h1 className="mb-3 text-2xl font-bold text-foreground sm:text-3xl">
                    Oops! This page went to study and never came back.
                </h1>

                {/* Subtext */}
                <p className="mb-8 max-w-md text-muted-foreground">
                    Looks like the page you&apos;re looking for has gone missing. Maybe it&apos;s cramming for exams?
                    Let&apos;s get you back on track.
                </p>

                {/* Action buttons */}
                <div className="flex flex-col items-center gap-3 sm:flex-row sm:gap-4">
                    {isLoggedIn && (
                        <Link
                            href="/dashboard"
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-orange-500/25 transition-all hover:scale-[1.02] hover:shadow-orange-500/40 active:scale-[0.98]"
                        >
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                            </svg>
                            Open Dashboard
                        </Link>
                    )}
                    <Link
                        href="/"
                        className={`inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-6 py-3 text-sm font-medium text-foreground shadow-sm transition-all hover:bg-muted active:scale-[0.98] ${!isLoggedIn ? "bg-gradient-to-br from-orange-500 to-orange-600 text-white border-transparent shadow-lg shadow-orange-500/25 hover:bg-orange-600 hover:shadow-orange-500/40" : ""
                            }`}
                    >
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                        </svg>
                        {isLoggedIn ? "Back to Home" : "Go Home"}
                    </Link>
                </div>

                {/* Fun footer note */}
                <p className="mt-12 text-xs text-muted-foreground/60">
                    Error 404 • Page not found • But hey, at least your WiFi is working! 📶
                </p>
            </div>
        </div>
    );
}
