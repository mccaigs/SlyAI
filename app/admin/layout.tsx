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

    let session = null;
    try {
        session = await auth();
    } catch (error) {
        console.error("[Admin Layout] Auth error:", error);
        redirect("/login?callbackUrl=/admin");
    }

    // Authentication check - redirect to login if not authenticated
    if (!session?.user?.email) {
        redirect("/login?callbackUrl=/admin");
    }

    // Authorization check - redirect to dashboard if authenticated but not admin
    const userRole = session.user.role?.toUpperCase();
    if (!userRole || (userRole !== "ADMIN" && userRole !== "SUPERADMIN")) {
        redirect("/dashboard");
    }

    // Fetch additional user details for sidebar display
    const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { name: true, email: true, role: true },
    });

    // Edge case: user should exist since session is valid, but handle gracefully
    if (!user) {
        redirect("/login?callbackUrl=/admin");
    }

    return (
        <div className="flex min-h-screen bg-background">
            {/* Sidebar - natural height */}
            <AdminSidebar user={{ name: user.name, email: user.email, role: user.role }} />

            {/* Main content - follows document scroll */}
            <main className="flex-1">
                {children}
            </main>
        </div>
    );
}
