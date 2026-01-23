import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { AdminSidebar } from "./components/admin-sidebar";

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

    const session = await auth();

    // 1. Not authenticated → redirect to login
    if (!session?.user) {
        redirect("/login?callbackUrl=/admin");
    }

    // 2. Fetch user from database to get authoritative role
    const user = await prisma.user.findUnique({
        where: { email: session.user.email! },
        select: { name: true, email: true, role: true },
    });

    // 3. Authenticated but not ADMIN or SUPERADMIN → redirect to 403
    const role = user?.role || session.user.role;
    if (role !== "ADMIN" && role !== "SUPERADMIN") {
        redirect("/403");
    }

    // 4. User is ADMIN or SUPERADMIN → render admin UI
    const displayUser = user || {
        name: session.user.email?.split("@")[0] || "Admin",
        email: session.user.email || "",
        role: role,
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
