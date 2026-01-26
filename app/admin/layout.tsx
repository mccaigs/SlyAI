import { redirect } from "next/navigation";
import { fetchQuery } from "convex/nextjs";
import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { api } from "@/convex/_generated/api";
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

    // ==========================================================================
    // SERVER-SIDE AUTH CHECK (Convex Auth)
    // ==========================================================================
    const token = await convexAuthNextjsToken();

    if (!token) {
        redirect("/login?callbackUrl=/admin");
    }

    const currentUser = await fetchQuery(
        api.users.getCurrentUser,
        {},
        { token }
    );

    if (!currentUser) {
        redirect("/login?callbackUrl=/admin");
    }

    const role = currentUser.role?.toUpperCase();
    if (role !== "ADMIN" && role !== "SUPERADMIN") {
        redirect("/403");
    }

    const displayUser = {
        name: currentUser.email.split("@")[0],
        email: currentUser.email,
        role: currentUser.role || "ADMIN",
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
