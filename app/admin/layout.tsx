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
        redirect("/login");
    }

    if (!session?.user?.email) {
        redirect("/login");
    }

    // Check if user is admin
    const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { role: true, name: true, email: true },
    });

    if (!user || (user.role.toUpperCase() !== "ADMIN" && user.role.toUpperCase() !== "SUPERADMIN")) {
        redirect("/chat");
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
