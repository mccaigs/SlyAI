import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { AdminSidebar } from "./components/admin-sidebar";

export default async function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const session = await auth();

    if (!session?.user?.email) {
        redirect("/login");
    }

    // Check if user is admin
    const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { role: true, name: true, email: true },
    });

    if (!user || (user.role !== "admin" && user.role !== "superadmin")) {
        redirect("/chat");
    }

    return (
        <div className="flex h-screen bg-background">
            <AdminSidebar user={{ name: user.name, email: user.email, role: user.role }} />
            <main className="flex-1 overflow-auto">
                {children}
            </main>
        </div>
    );
}
