export const dynamic = "force-dynamic";

import Link from "next/link";
import { OpenRouterBalanceCard } from "@/components/admin/OpenRouterBalanceCard";
import { Brain, Users, BarChart3, Activity, CreditCard, Server, FileText, Shield } from "lucide-react";

export default function AdminPage() {
  return (
    <div className="flex min-h-screen flex-col gap-6 bg-background px-6 py-10">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold text-foreground">Admin Console</h1>
        <p className="text-muted-foreground">
          Restricted tools and operational controls for StudentlyAI.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        {/* OpenRouter Balance */}
        <OpenRouterBalanceCard />

        {/* AI Models Management */}
        <Link
          href="/admin/models"
          className="rounded-xl border border-border bg-card p-6 transition-all hover:border-primary/50 hover:shadow-sm"
        >
          <div className="flex items-center gap-2">
            <Brain className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold text-foreground">AI Models</h2>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Manage AI models, provider configurations, and plan associations.
          </p>
        </Link>

        {/* Plans Management */}
        <Link
          href="/admin/plans"
          className="rounded-xl border border-border bg-card p-6 transition-all hover:border-primary/50 hover:shadow-sm"
        >
          <div className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold text-foreground">Plans</h2>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            View subscription plans, pricing, and configurations.
          </p>
        </Link>

        {/* Providers Management */}
        <Link
          href="/admin/providers"
          className="rounded-xl border border-border bg-card p-6 transition-all hover:border-primary/50 hover:shadow-sm"
        >
          <div className="flex items-center gap-2">
            <Server className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold text-foreground">Providers</h2>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            View AI provider configurations and balances.
          </p>
        </Link>

        {/* User Management */}
        <Link
          href="/admin/users"
          className="rounded-xl border border-border bg-card p-6 transition-all hover:border-primary/50 hover:shadow-sm"
        >
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold text-foreground">Users</h2>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            View user accounts, roles, and subscription status.
          </p>
        </Link>

        {/* Audit Log */}
        <Link
          href="/admin/audit-log"
          className="rounded-xl border border-border bg-card p-6 transition-all hover:border-primary/50 hover:shadow-sm"
        >
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold text-foreground">Audit Log</h2>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            View chronological history of admin actions and changes.
          </p>
        </Link>

        {/* Referral Anti-Cheat */}
        <Link
          href="/admin/referrals"
          className="rounded-xl border border-border bg-card p-6 transition-all hover:border-primary/50 hover:shadow-sm"
        >
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold text-foreground">Referral Anti-Cheat</h2>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Monitor flagged referrals, manage IP whitelist, disposable email blocklist, and programme health.
          </p>
        </Link>

        {/* Placeholder: Usage Analytics */}
        <section className="rounded-xl border border-border bg-card p-6">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-muted-foreground" />
            <h2 className="text-lg font-semibold text-foreground">Usage Analytics</h2>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Platform usage statistics are not available.
          </p>
        </section>

        {/* Placeholder: System Status */}
        <section className="rounded-xl border border-border bg-card p-6">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-muted-foreground" />
            <h2 className="text-lg font-semibold text-foreground">System Status</h2>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            System health and status monitoring are not available.
          </p>
        </section>
      </div>
    </div>
  );
}
