import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { AdminHeader } from "@/components/admin/AdminHeader";

export const dynamic = "force-dynamic";

/**
 * Admin Layout - Server-side protection for all admin routes
 * 
 * This layout enforces:
 * 1. Authentication required - redirects to /login if not signed in
 * 2. Admin-only access - checks Convex user role (ADMIN or SUPERADMIN)
 */
 export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  const userId = session.userId;
  const getToken = session.getToken;

  // Require authentication
  if (!userId) {
    redirect("/login");
  }

  try {
    // Get the JWT token for Convex authentication
    const token = await getToken({ template: "convex" });
    
    if (!token) {
      redirect("/chat");
    }

    // Fetch user role from Convex
    const userData = await fetchQuery(
      api.users.getMe,
      {},
      { token }
    );

    // Check if user has admin role
    const isAdmin = userData?.role === "ADMIN" || userData?.role === "SUPERADMIN";

    if (!isAdmin) {
      redirect("/chat");
    }

    return (
      <div className="flex h-screen overflow-hidden">
        <AdminSidebar />
        <div className="flex flex-1 flex-col overflow-hidden">
          <AdminHeader />
          <main className="flex-1 overflow-auto">{children}</main>
        </div>
      </div>
    );
  } catch {
    redirect("/chat");
  }
}
