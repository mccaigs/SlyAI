import { redirect } from "next/navigation";

export default function AnalyticsPage() {
    // Redirect to profitability dashboard as default
    redirect("/admin/analytics/profitability");
}
