import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminSidebar } from "./components/admin-sidebar";

// Force Node.js runtime for consistent session handling (avoids Edge/Node mismatch with middleware)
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

    // NOTE: Authentication and authorization are handled by middleware.
    // Middleware uses getToken() to verify JWT and redirects:
    //   - Unauthenticated → /login?callbackUrl=/admin
    //   - Authenticated but not ADMIN/SUPERADMIN → /403
    // If we reach this point, the user is already verified as ADMIN/SUPERADMIN.
    // We only fetch session here to get user details for the sidebar.
    const session = await auth();

    // Fetch user details for sidebar display
    // Session should exist since middleware verified auth, but handle gracefully
    const user = session?.user?.email
        ? await prisma.user.findUnique({
              where: { email: session.user.email },
              select: { name: true, email: true, role: true },
          })
        : null;

    // Fallback user info if session or database lookup fails
    const displayUser = user || {
        name: session?.user?.email?.split("@")[0] || "Admin",
        email: session?.user?.email || "",
        role: session?.user?.role || "ADMIN",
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
