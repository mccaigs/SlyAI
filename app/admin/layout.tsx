import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { AdminSidebar } from "./components/admin-sidebar";

// Force Node.js runtime for reliable session/role access (Edge runtime has stale JWT claims)
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    // ❌ DEV-TIME GUARD: Fail loudly if localization leaks into admin
    if (process.env.NODE_ENV !== "production") {
        const intlState = globalThis as typeof globalThis & { __NEXT_INTL_ACTIVE__?: boolean };
        if (intlState.__NEXT_INTL_ACTIVE__) {
            throw new Error("❌ Localization must never be used in /admin");
        }
    }

    // ==========================================================================
    // ROLE-BASED ACCESS CONTROL (Node runtime - reliable JWT claims)
    // ==========================================================================
    // Middleware only checks authentication (token exists).
    // This layout enforces authorization (role = ADMIN or SUPERADMIN).
    const session = await auth();

    // No session = unauthenticated (fallback, middleware should have caught this)
    if (!session?.user) {
        redirect("/login?callbackUrl=/admin");
    }

    // Fetch user from database for authoritative role check
    const user = await prisma.user.findUnique({
        where: { email: session.user.email! },
        select: { name: true, email: true, role: true },
    });

    // User not found in database
    if (!user) {
        redirect("/login?callbackUrl=/admin");
    }

    // Role check: must be ADMIN or SUPERADMIN
    const userRole = user.role?.toUpperCase();
    if (userRole !== "ADMIN" && userRole !== "SUPERADMIN") {
        redirect("/403");
    }

    // User is authenticated AND authorized - render admin UI
    const displayUser = {
        name: user.name || session.user.email?.split("@")[0] || "Admin",
        email: user.email,
        role: user.role,
    };

    return (
        <div className="flex min-h-screen bg-background">
            {/* Sidebar - natural height */}
            <AdminSidebar user={{ name: displayUser.name, email: displayUser.email, role: displayUser.role }} />

            {/* Main content - follows document scroll */}
            <main className="flex-1">
                {children}
            </main>
        </div>
    );
}
