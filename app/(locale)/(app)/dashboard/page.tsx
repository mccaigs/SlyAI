import { redirect } from "next/navigation";

/**
 * Dashboard route - canonical entry point for the authenticated app.
 * Redirects to the main chat interface.
 */
export default function DashboardPage() {
    redirect("/chat");
}
